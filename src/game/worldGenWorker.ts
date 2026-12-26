/// <reference lib="webworker" />
import {
  computeChunkPlacementPayload,
  computeChunkTerrainPayload,
  computeExposedVoxelPayload,
  getTerrainPayloadTransferables,
  getVoxelPayloadTransferables,
  type ChunkPlacementRequest,
  type VoxelExposureRequest,
} from './worldGenMath';

export type WorldGenWorkerRequest =
  | {
      id: number;
      generationId: number;
      chunkKey: string;
      type: 'terrain';
      cx: number;
      cz: number;
      worldSeed: number;
    }
  | {
      id: number;
      generationId: number;
      chunkKey: string;
      type: 'placement';
      request: ChunkPlacementRequest;
    }
  | {
      id: number;
      generationId: number;
      chunkKey: string;
      type: 'voxels';
      request: VoxelExposureRequest;
    };

export type WorldGenWorkerResponse = {
  id: number;
  generationId: number;
  chunkKey: string;
  type: 'terrain' | 'placement' | 'voxels';
  payload?: unknown;
  error?: string;
};

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<WorldGenWorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;
  try {
    if (msg.type === 'terrain') {
      const payload = computeChunkTerrainPayload(msg.cx, msg.cz, msg.worldSeed);
      const transfer = getTerrainPayloadTransferables(payload);
      const resp: WorldGenWorkerResponse = {
        id: msg.id,
        generationId: msg.generationId,
        chunkKey: msg.chunkKey,
        type: 'terrain',
        payload,
      };
      ctx.postMessage(resp, transfer);
      return;
    }
    if (msg.type === 'placement') {
      const payload = computeChunkPlacementPayload(msg.request);
      const resp: WorldGenWorkerResponse = {
        id: msg.id,
        generationId: msg.generationId,
        chunkKey: msg.chunkKey,
        type: 'placement',
        payload,
      };
      ctx.postMessage(resp);
      return;
    }
    if (msg.type === 'voxels') {
      const payload = computeExposedVoxelPayload(msg.request);
      const transfer = getVoxelPayloadTransferables(payload);
      const resp: WorldGenWorkerResponse = {
        id: msg.id,
        generationId: msg.generationId,
        chunkKey: msg.chunkKey,
        type: 'voxels',
        payload,
      };
      ctx.postMessage(resp, transfer);
    }
  } catch (err) {
    const resp: WorldGenWorkerResponse = {
      id: msg.id,
      generationId: msg.generationId,
      chunkKey: msg.chunkKey,
      type: msg.type,
      error: err instanceof Error ? err.message : String(err),
    };
    ctx.postMessage(resp);
  }
};
