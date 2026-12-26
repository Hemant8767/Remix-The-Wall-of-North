import { MAP_STAMP_MAP, type MapStampRecord, type MapWaypoint } from './mapMarkerRules';
import { clampToViewportEdge, getCartographicCellColor, getChunkWorldBounds, mapToWorld, worldToMap } from './mapUtils';
import type { DungeonRank, PlacedBuildRecord } from './types';
import {
  CHUNK_SIZE,
  DUNGEON_META,
  ROAD_SEGMENTS,
  getBridgeCrossingsForSeed,
  getLandmarksForSeed,
  riverCenterX,
} from './worldData';

export interface MinimapRenderParams {
  canvas: HTMLCanvasElement | null;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  worldSeed: number;
  minimapScale: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  activeDungeon: {
    monsters: ReadonlyArray<{ x: number; z: number; alive: boolean; isBoss: boolean }>;
  } | null;
  activeCave: {
    ores: ReadonlyArray<{ x: number; z: number; cooldown: number; kind: string }>;
    gates: ReadonlyArray<{ x: number; z: number; rank: DungeonRank }>;
    beasts: ReadonlyArray<{ x: number; z: number; alive: boolean }>;
    visual: { exitPos: { x: number; z: number } };
  } | null;
  caveEntrances: ReadonlyArray<{ x: number; z: number }>;
  dungeonGates: ReadonlyArray<{ x: number; z: number; rank: DungeonRank }>;
  placedBuilds: ReadonlyArray<PlacedBuildRecord>;
  bandits: ReadonlyArray<{ x: number; z: number; alive: boolean }>;
  npcs: ReadonlyArray<{ x: number; z: number }>;
  horse: { x: number; z: number; mounted: boolean; isGama: boolean };
  activeWaypoint?: MapWaypoint | null;
  mapStamps?: ReadonlyArray<MapStampRecord>;
  vessels?: ReadonlyArray<{ x: number; z: number; kind: 'rowboat' | 'ship' }>;
  waystones?: ReadonlyArray<{ x: number; z: number; unlocked: boolean; isPort: boolean }>;
}

export class MinimapRenderer {
  private bgCanvas: HTMLCanvasElement | null = null;
  private cachedX = Number.NaN;
  private cachedZ = Number.NaN;
  private cachedScale = 0;
  private cachedSeed = 0;
  private cachedW = 0;
  private cachedH = 0;

  private ensureTerrainBackdrop(w: number, h: number, scale: number, playerX: number, playerZ: number, worldSeed: number): HTMLCanvasElement {
    if (!this.bgCanvas) {
      this.bgCanvas = document.createElement('canvas');
    }
    const needResize = this.cachedW !== w || this.cachedH !== h;
    if (needResize) {
      this.bgCanvas.width = w;
      this.bgCanvas.height = h;
    }
    const distMoved = Math.hypot(playerX - this.cachedX, playerZ - this.cachedZ);
    const needRedraw =
      needResize ||
      this.cachedScale !== scale ||
      this.cachedSeed !== worldSeed ||
      !Number.isFinite(distMoved) ||
      distMoved >= Math.max(2.5, 4 / Math.max(0.15, scale));

    if (needRedraw) {
      const bctx = this.bgCanvas.getContext('2d');
      if (bctx) {
        const view = { centerX: playerX, centerZ: playerZ, scale, width: w, height: h };
        const cellStep = 4;
        for (let py = 0; py < h; py += cellStep) {
          for (let px = 0; px < w; px += cellStep) {
            const { wx, wz } = mapToWorld(px + 2, py + 2, view);
            bctx.fillStyle = getCartographicCellColor(wx, wz, worldSeed);
            bctx.fillRect(px, py, cellStep, cellStep);
          }
        }
        bctx.fillStyle = 'rgba(7, 11, 19, 0.24)';
        bctx.fillRect(0, 0, w, h);
      }
      this.cachedX = playerX;
      this.cachedZ = playerZ;
      this.cachedScale = scale;
      this.cachedSeed = worldSeed;
      this.cachedW = w;
      this.cachedH = h;
    }
    return this.bgCanvas;
  }

  public invalidate(): void {
    this.cachedX = Number.NaN;
  }

  public render(p: MinimapRenderParams): void {
    const { canvas } = p;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = p.locationMode === 'dungeon' ? '#0e0b1a' : p.locationMode === 'cave' ? '#0b0d14' : '#090d16';
    ctx.fillRect(0, 0, w, h);

    if (p.locationMode === 'dungeon' && p.activeDungeon) {
      ctx.strokeStyle = 'rgba(168,85,247,0.3)';
      ctx.strokeRect(w * 0.25, h * 0.08, w * 0.5, h * 0.84);
      const mapD = (wx: number, wz: number) => ({ mx: w / 2 + (wx / 32) * w, mz: h * 0.72 + (wz / 58) * h });
      for (const m of p.activeDungeon.monsters) {
        if (!m.alive) continue;
        const pt = mapD(m.x, m.z);
        ctx.fillStyle = m.isBoss ? '#f43f5e' : '#fb923c';
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, m.isBoss ? 4.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const exitP = mapD(0, 13.6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(exitP.mx - 4, exitP.mz - 2, 8, 4);
      const pp = mapD(p.playerX, p.playerZ);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(pp.mx, pp.mz, 3.6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (p.locationMode === 'cave' && p.activeCave) {
      const caveView = { centerX: p.playerX, centerZ: p.playerZ, scale: w / 72, width: w, height: h };
      const tl = worldToMap(-53, -53, caveView);
      const br = worldToMap(53, 53, caveView);
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tl.mx, tl.mz, br.mx - tl.mx, br.mz - tl.mz);
      for (const o of p.activeCave.ores) {
        if (o.cooldown > 0) continue;
        const pt = worldToMap(o.x, o.z, caveView);
        if (pt.mx < 0 || pt.mx > w || pt.mz < 0 || pt.mz > h) continue;
        ctx.fillStyle =
          o.kind === 'mythril' ? '#22d3ee' : o.kind === 'goldOre' ? '#fbbf24' : o.kind === 'crystal' ? '#60a5fa' : '#94a3b8';
        ctx.fillRect(pt.mx - 1.5, pt.mz - 1.5, 3, 3);
      }
      for (const g of p.activeCave.gates) {
        const edge = clampToViewportEdge(worldToMap(g.x, g.z, caveView).mx, worldToMap(g.x, g.z, caveView).mz, w, h, 6);
        ctx.fillStyle = g.rank === 'god' ? '#fef08a' : '#c084fc';
        ctx.fillRect(edge.x - 3, edge.y - 3, 6, 6);
      }
      for (const b of p.activeCave.beasts) {
        if (!b.alive) continue;
        const pt = worldToMap(b.x, b.z, caveView);
        if (pt.mx < 0 || pt.mx > w || pt.mz < 0 || pt.mz > h) continue;
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      const ep = worldToMap(p.activeCave.visual.exitPos.x, p.activeCave.visual.exitPos.z, caveView);
      const exitEdge = clampToViewportEdge(ep.mx, ep.mz, w, h, 7);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(exitEdge.x - 4, exitEdge.y - 2.5, 8, 5);
      this.drawPlayerArrow(ctx, w / 2, h / 2, p.playerYaw);
      return;
    }

    if (p.locationMode === 'interior') {
      ctx.strokeStyle = 'rgba(251,191,36,0.35)';
      ctx.strokeRect(w * 0.2, h * 0.2, w * 0.6, h * 0.6);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(w / 2 + (p.playerX / 18) * w * 0.6, h / 2 + (p.playerZ / 16) * h * 0.6, 4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const scale = p.minimapScale;
    const bg = this.ensureTerrainBackdrop(w, h, scale, p.playerX, p.playerZ, p.worldSeed);
    const offsetX = -(p.playerX - this.cachedX) * scale;
    const offsetZ = -(p.playerZ - this.cachedZ) * scale;
    ctx.drawImage(bg, offsetX, offsetZ);

    const view = { centerX: p.playerX, centerZ: p.playerZ, scale, width: w, height: h };
    const topLeft = mapToWorld(0, 0, view);
    const botRight = mapToWorld(w, h, view);

    // Chunk grid
    const minCx = Math.floor((topLeft.wx + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxCx = Math.floor((botRight.wx + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const minCz = Math.floor((topLeft.wz + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxCz = Math.floor((botRight.wz + CHUNK_SIZE / 2) / CHUNK_SIZE);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const b = getChunkWorldBounds(cx, cz);
        const tl = worldToMap(b.minX, b.minZ, view);
        const br = worldToMap(b.minX + b.size, b.minZ + b.size, view);
        ctx.strokeRect(tl.mx, tl.mz, br.mx - tl.mx, br.mz - tl.mz);
      }
    }

    // Highways (RDR2-inspired dual-stroke casing for crisp readability)
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20, 16, 12, 0.72)';
    ctx.lineWidth = Math.max(3.1, 4.4 * scale);
    for (const seg of ROAD_SEGMENTS) {
      const a = worldToMap(seg.x1, seg.z1, view);
      const b = worldToMap(seg.x2, seg.z2, view);
      ctx.beginPath();
      ctx.moveTo(a.mx, a.mz);
      ctx.lineTo(b.mx, b.mz);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(235, 214, 174, 0.85)';
    ctx.lineWidth = Math.max(1.4, 2.3 * scale);
    for (const seg of ROAD_SEGMENTS) {
      const a = worldToMap(seg.x1, seg.z1, view);
      const b = worldToMap(seg.x2, seg.z2, view);
      ctx.beginPath();
      ctx.moveTo(a.mx, a.mz);
      ctx.lineTo(b.mx, b.mz);
      ctx.stroke();
    }

    const capP = worldToMap(0, 0, view);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(capP.mx, capP.mz, 48 * scale, 0, Math.PI * 2);
    ctx.stroke();
    const farmTop = worldToMap(15, 13, view);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.28)';
    ctx.fillRect(farmTop.mx, farmTop.mz, 24 * scale, 22 * scale);

    // Silverflow River
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = Math.max(2.2, 5.5 * scale);
    ctx.beginPath();
    const rStartZ = Math.floor((topLeft.wz - 16) / 10) * 10;
    const rEndZ = Math.ceil((botRight.wz + 16) / 10) * 10;
    for (let rz = rStartZ; rz <= rEndZ; rz += 10) {
      const rp = worldToMap(riverCenterX(rz), rz, view);
      if (rz === rStartZ) ctx.moveTo(rp.mx, rp.mz);
      else ctx.lineTo(rp.mx, rp.mz);
    }
    ctx.stroke();

    // River-Road Bridges
    for (const br of getBridgeCrossingsForSeed(p.worldSeed)) {
      const bp = worldToMap(br.x, br.z, view);
      if (bp.mx < -12 || bp.mx > w + 12 || bp.mz < -12 || bp.mz > h + 12) continue;
      const bw = Math.max(5.5, br.spanLength * scale);
      const bh = Math.max(2.8, br.deckWidth * scale);
      ctx.save();
      ctx.translate(bp.mx, bp.mz);
      ctx.rotate(-br.yaw);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(-bw * 0.5 - 0.8, -bh * 0.5 - 0.8, bw + 1.6, bh + 1.6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      ctx.restore();
    }

    for (const c of p.caveEntrances) {
      const pt = worldToMap(c.x, c.z, view);
      if (pt.mx < -6 || pt.mx > w + 6 || pt.mz < -6 || pt.mz > h + 6) continue;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(pt.mx, pt.mz - 3.5);
      ctx.lineTo(pt.mx + 3.5, pt.mz);
      ctx.lineTo(pt.mx, pt.mz + 3.5);
      ctx.lineTo(pt.mx - 3.5, pt.mz);
      ctx.closePath();
      ctx.fill();
    }

    for (const g of p.dungeonGates) {
      const pt = worldToMap(g.x, g.z, view);
      const edge = clampToViewportEdge(pt.mx, pt.mz, w, h, 5);
      ctx.fillStyle = `#${DUNGEON_META[g.rank].colorHex.toString(16).padStart(6, '0')}`;
      ctx.fillRect(edge.x - 2.5, edge.y - 2.5, 5, 5);
    }

    ctx.fillStyle = '#facc15';
    for (const b of p.placedBuilds) {
      const pt = worldToMap(b.x, b.z, view);
      if (pt.mx < 0 || pt.mx > w || pt.mz < 0 || pt.mz > h) continue;
      ctx.fillRect(pt.mx - 1.5, pt.mz - 1.5, 3, 3);
    }

    ctx.fillStyle = '#f87171';
    for (const b of p.bandits) {
      if (!b.alive) continue;
      const pt = worldToMap(b.x, b.z, view);
      if (pt.mx < 0 || pt.mx > w || pt.mz < 0 || pt.mz > h) continue;
      ctx.beginPath();
      ctx.arc(pt.mx, pt.mz, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4ade80';
    for (const n of p.npcs) {
      const pt = worldToMap(n.x, n.z, view);
      if (pt.mx < 0 || pt.mx > w || pt.mz < 0 || pt.mz > h) continue;
      ctx.beginPath();
      ctx.arc(pt.mx, pt.mz, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!p.horse.mounted) {
      const hp = worldToMap(p.horse.x, p.horse.z, view);
      if (hp.mx >= 0 && hp.mx <= w && hp.mz >= 0 && hp.mz <= h) {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(hp.mx - 2, hp.mz - 2, 4, 4);
      }
    }

    for (const lm of getLandmarksForSeed(p.worldSeed)) {
      const pt = worldToMap(lm.x, lm.z, view);
      const edge = clampToViewportEdge(pt.mx, pt.mz, w, h, 7);
      const lmColor =
        lm.id === 'sovyong'
          ? '#ef4444'
          : lm.id === 'highland_cave' || lm.id === 'embervein_cave' || lm.id === 'sunscorch_cave'
            ? '#f97316'
            : '#10b981';
      if (edge.clamped) {
        ctx.save();
        ctx.translate(edge.x, edge.y);
        ctx.rotate(edge.angle);
        ctx.fillStyle = lmColor;
        ctx.beginPath();
        ctx.moveTo(3.5, 0);
        ctx.lineTo(-2.5, -2.5);
        ctx.lineTo(-2.5, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = lmColor;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Vessels (boats/ships)
    if (p.vessels) {
      for (const v of p.vessels) {
        const pt = worldToMap(v.x, v.z, view);
        if (pt.mx < -6 || pt.mx > w + 6 || pt.mz < -6 || pt.mz > h + 6) continue;
        ctx.fillStyle = v.kind === 'ship' ? '#7dd3fc' : '#bae6fd';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, v.kind === 'ship' ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Waystone Shrines
    if (p.waystones) {
      for (const ws of p.waystones) {
        const pt = worldToMap(ws.x, ws.z, view);
        if (pt.mx < -6 || pt.mx > w + 6 || pt.mz < -6 || pt.mz > h + 6) continue;
        ctx.fillStyle = ws.unlocked ? (ws.isPort ? '#38bdf8' : '#2dd4bf') : '#64748b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.mx, pt.mz - 3.6);
        ctx.lineTo(pt.mx + 3.1, pt.mz);
        ctx.lineTo(pt.mx, pt.mz + 3.6);
        ctx.lineTo(pt.mx - 3.1, pt.mz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Custom Zelda-style Stamps
    if (p.mapStamps) {
      for (const st of p.mapStamps) {
        const pt = worldToMap(st.x, st.z, view);
        if (pt.mx < -6 || pt.mx > w + 6 || pt.mz < -6 || pt.mz > h + 6) continue;
        const meta = MAP_STAMP_MAP[st.kind];
        ctx.fillStyle = meta.color;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // PUBG-style Active Waypoint Pin (projects to minimap edge when distant)
    if (p.activeWaypoint) {
      const pt = worldToMap(p.activeWaypoint.x, p.activeWaypoint.z, view);
      const edge = clampToViewportEdge(pt.mx, pt.mz, w, h, 8);
      if (edge.clamped) {
        ctx.save();
        ctx.translate(edge.x, edge.y);
        ctx.rotate(edge.angle);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-3.5, -3.5);
        ctx.lineTo(-1.8, 0);
        ctx.lineTo(-3.5, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(pt.mx, pt.mz, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
    ctx.fillRect(w / 2 - 7, 2, 14, 11);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', w / 2, 10);
    ctx.textAlign = 'left';

    this.drawPlayerArrow(ctx, w / 2, h / 2, p.playerYaw);
  }

  private drawPlayerArrow(ctx: CanvasRenderingContext2D, x: number, y: number, yaw: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 5.2);
    ctx.lineTo(-4, -4);
    ctx.lineTo(0, -1.8);
    ctx.lineTo(4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
