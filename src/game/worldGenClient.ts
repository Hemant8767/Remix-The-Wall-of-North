import {
  computeChunkPlacementPayload,
  computeChunkTerrainPayload,
  computeExposedVoxelPayload,
  type ChunkPlacementPayload,
  type ChunkPlacementRequest,
  type ChunkTerrainPayload,
  type ExposedVoxelPayload,
  type VoxelExposureRequest,
} from './worldGenMath';
import type { WorldGenWorkerRequest, WorldGenWorkerResponse } from './worldGenWorker';

export interface WorldGenResult<T> {
  generationId: number;
  chunkKey: string;
  payload: T;
  fromWorker: boolean;
}

interface PendingJob {
  generationId: number;
  resolve: (res: WorldGenResult<unknown> | null) => void;
}

/**
 * Safe Web Worker client with automatic synchronous main-thread fallback if Worker creation
 * or execution fails (e.g., restricted preview iframe, CSP, or Node test environment).
 * Every job is tagged with `generationId` and `chunkKey` so stale results are dropped on fast travel / reset.
 */
export class WorldGenClient {
  private worker: Worker | null = null;
  private useFallback = false;
  private nextId = 1;
  private generationId = 1;
  private pending = new Map<number, PendingJob>();
  private disposed = false;

  constructor() {
    this.initWorker();
  }

  private initWorker(): void {
    if (typeof Worker === 'undefined') {
      this.useFallback = true;
      return;
    }
    try {
      const worker = new Worker(new URL('./worldGenWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorldGenWorkerResponse>) => {
        const msg = event.data;
        if (!msg) return;
        const job = this.pending.get(msg.id);
        if (!job) return;
        this.pending.delete(msg.id);
        // Drop stale results from previous generation (fast travel, world reset, dispose)
        if (this.disposed || msg.generationId !== this.generationId || job.generationId !== this.generationId) {
          job.resolve(null);
          return;
        }
        if (msg.error || msg.payload === undefined) {
          job.resolve(null);
          return;
        }
        job.resolve({
          generationId: msg.generationId,
          chunkKey: msg.chunkKey,
          payload: msg.payload,
          fromWorker: true,
        });
      };
      worker.onerror = () => {
        // Gracefully downgrade to synchronous main-thread fallback on any Worker runtime error
        this.failOverToFallback();
      };
      this.worker = worker;
    } catch {
      this.useFallback = true;
      this.worker = null;
    }
  }

  private failOverToFallback(): void {
    this.useFallback = true;
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore terminate failure
      }
      this.worker = null;
    }
    for (const job of this.pending.values()) {
      job.resolve(null);
    }
    this.pending.clear();
  }

  public isUsingWorker(): boolean {
    return !this.useFallback && this.worker !== null && !this.disposed;
  }

  public getGenerationId(): number {
    return this.generationId;
  }

  public getPendingCount(): number {
    return this.pending.size;
  }

  /**
   * Increments generationId and immediately drops all in-flight jobs from older generations.
   */
  public bumpGeneration(): number {
    this.generationId += 1;
    for (const job of this.pending.values()) {
      job.resolve(null);
    }
    this.pending.clear();
    return this.generationId;
  }

  public requestTerrain(cx: number, cz: number, worldSeed: number): Promise<WorldGenResult<ChunkTerrainPayload> | null> {
    const chunkKey = `${cx},${cz}`;
    const genId = this.generationId;
    if (this.disposed) return Promise.resolve(null);

    if (!this.isUsingWorker() || !this.worker) {
      const payload = computeChunkTerrainPayload(cx, cz, worldSeed);
      return Promise.resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
    }

    const id = this.nextId++;
    const msg: WorldGenWorkerRequest = {
      id,
      generationId: genId,
      chunkKey,
      type: 'terrain',
      cx,
      cz,
      worldSeed,
    };
    return new Promise((resolve) => {
      this.pending.set(id, {
        generationId: genId,
        resolve: resolve as (res: WorldGenResult<unknown> | null) => void,
      });
      try {
        this.worker!.postMessage(msg);
      } catch {
        this.pending.delete(id);
        this.failOverToFallback();
        const payload = computeChunkTerrainPayload(cx, cz, worldSeed);
        resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
      }
    });
  }

  public requestPlacement(
    chunkKey: string,
    request: ChunkPlacementRequest,
  ): Promise<WorldGenResult<ChunkPlacementPayload> | null> {
    const genId = this.generationId;
    if (this.disposed) return Promise.resolve(null);

    if (!this.isUsingWorker() || !this.worker) {
      const payload = computeChunkPlacementPayload(request);
      return Promise.resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
    }

    const id = this.nextId++;
    const msg: WorldGenWorkerRequest = {
      id,
      generationId: genId,
      chunkKey,
      type: 'placement',
      request,
    };
    return new Promise((resolve) => {
      this.pending.set(id, {
        generationId: genId,
        resolve: resolve as (res: WorldGenResult<unknown> | null) => void,
      });
      try {
        this.worker!.postMessage(msg);
      } catch {
        this.pending.delete(id);
        this.failOverToFallback();
        const payload = computeChunkPlacementPayload(request);
        resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
      }
    });
  }

  public requestVoxels(
    chunkKey: string,
    request: VoxelExposureRequest,
  ): Promise<WorldGenResult<ExposedVoxelPayload> | null> {
    const genId = this.generationId;
    if (this.disposed) return Promise.resolve(null);

    if (!this.isUsingWorker() || !this.worker) {
      const payload = computeExposedVoxelPayload(request);
      return Promise.resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
    }

    const id = this.nextId++;
    const msg: WorldGenWorkerRequest = {
      id,
      generationId: genId,
      chunkKey,
      type: 'voxels',
      request,
    };
    return new Promise((resolve) => {
      this.pending.set(id, {
        generationId: genId,
        resolve: resolve as (res: WorldGenResult<unknown> | null) => void,
      });
      try {
        this.worker!.postMessage(msg);
      } catch {
        this.pending.delete(id);
        this.failOverToFallback();
        const payload = computeExposedVoxelPayload(request);
        resolve({ generationId: genId, chunkKey, payload, fromWorker: false });
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.bumpGeneration();
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore terminate failure
      }
      this.worker = null;
    }
  }
}

/**
 * Pure helper to determine whether a completed Worker result is still fresh and needed.
 */
export function isWorkerResultValid(
  resultGenerationId: number,
  activeGenerationId: number,
  chunkKey: string,
  neededKeys: ReadonlySet<string>,
): boolean {
  return resultGenerationId === activeGenerationId && neededKeys.has(chunkKey);
}
