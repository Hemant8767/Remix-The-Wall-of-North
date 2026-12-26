import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Layers,
  List,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_MAP_FILTERS,
  MAP_STAMP_DEFS,
  MAP_STAMP_MAP,
  type MapLayerFilters,
  type MapStampKind,
} from '../game/mapMarkerRules';
import {
  clampAtlasScale,
  clampToViewportEdge,
  computeBoundsFitViewport,
  getChunkWorldBounds,
  getVisibleWorldSpanMeters,
  mapToWorld,
  renderCachedTerrainCanvas,
  worldToMap,
} from '../game/mapUtils';
import type { DungeonRank, HudSnapshot } from '../game/types';
import { SEA_LANES, WORLD_COUNTRIES } from '../game/worldAtlasRules';
import {
  CHUNK_SIZE,
  DUNGEON_META,
  ROAD_SEGMENTS,
  getBridgeCrossingsForSeed,
  getLandmarksForSeed,
  riverCenterX,
} from '../game/worldData';

interface WorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (x: number, z: number, name: string) => void;
  onFastTravelWaystone?: (nodeId: string) => void;
  onSetWaypoint?: (x: number, z: number, label?: string) => void;
  onClearWaypoint?: () => void;
  onAddStamp?: (kind: MapStampKind, x: number, z: number, label?: string) => void;
  onRemoveStamp?: (id: string) => void;
}

const ATLAS_SIZE = 560;
const DEFAULT_ATLAS_ZOOM = 0.72;
const CACHE_SNAP_METERS = 256;
const MIN_CACHE_WORLD_SPAN = 1640;
const CACHE_CANVAS_PX = 512;

type MapToolMode = 'waypoint' | MapStampKind;

const FILTER_ITEMS: ReadonlyArray<{ key: keyof MapLayerFilters; label: string; color: string }> = [
  { key: 'roads', label: 'Roads', color: '#ebd6ae' },
  { key: 'landmarks', label: 'Villages', color: '#34d399' },
  { key: 'shrines', label: 'Shrines', color: '#2dd4bf' },
  { key: 'ports', label: 'Ports/Boats', color: '#38bdf8' },
  { key: 'caves', label: 'Caves', color: '#fb923c' },
  { key: 'gates', label: 'Gates', color: '#c084fc' },
  { key: 'builds', label: 'Builds', color: '#fde047' },
  { key: 'stamps', label: 'Stamps', color: '#f43f5e' },
];

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  onClose,
  onFastTravel,
  onFastTravelWaystone,
  onSetWaypoint,
  onClearWaypoint,
  onAddStamp,
  onRemoveStamp,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const terrainCacheRef = useRef<HTMLCanvasElement | null>(null);
  const terrainCacheMetaRef = useRef<{
    sig: string;
    minX: number;
    minZ: number;
    span: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterZ: number;
    pinchStartDist: number;
    pinchStartScale: number;
  } | null>(null);

  const [followPlayer, setFollowPlayer] = useState(true);
  const [panCenter, setPanCenter] = useState<{ x: number; z: number }>({
    x: hud.playerX,
    z: hud.playerZ,
  });
  const [scale, setScale] = useState(DEFAULT_ATLAS_ZOOM);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverCoords, setHoverCoords] = useState<{ wx: number; wz: number } | null>(null);
  const [viewMode, setViewMode] = useState<'surface' | 'caves'>('surface');
  const [toolMode, setToolMode] = useState<MapToolMode>('waypoint');
  const [filters, setFilters] = useState<MapLayerFilters>(DEFAULT_MAP_FILTERS);
  const [showSidebar, setShowSidebar] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true),
  );

  const viewCenterX = followPlayer ? hud.playerX : panCenter.x;
  const viewCenterZ = followPlayer ? hud.playerZ : panCenter.z;

  const viewport = useMemo(
    () => ({
      centerX: viewCenterX,
      centerZ: viewCenterZ,
      scale,
      width: ATLAS_SIZE,
      height: ATLAS_SIZE,
    }),
    [viewCenterX, viewCenterZ, scale],
  );

  const spanMeters = getVisibleWorldSpanMeters(ATLAS_SIZE, scale);
  const landmarks = useMemo(() => getLandmarksForSeed(hud.worldSeed), [hud.worldSeed]);
  const discoveredSet = useMemo(() => new Set(hud.discoveredChunks), [hud.discoveredChunks]);

  const toggleFilter = (key: keyof MapLayerFilters) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = viewMode === 'caves' ? '#070a12' : '#090d16';
    ctx.fillRect(0, 0, w, h);

    // 1. Dynamic Viewport-Centered Offscreen Terrain Raster (works at any world coordinate)
    const topLeft = mapToWorld(0, 0, viewport);
    const botRight = mapToWorld(w, h, viewport);
    const baseSig = `${hud.worldSeed}:${viewMode}`;
    if (!terrainCacheRef.current) {
      terrainCacheRef.current = document.createElement('canvas');
    }
    const desiredSpan = Math.max(
      MIN_CACHE_WORLD_SPAN,
      Math.ceil((spanMeters * 1.6) / CACHE_SNAP_METERS) * CACHE_SNAP_METERS,
    );
    const meta = terrainCacheMetaRef.current;
    const fitsCurrentCache =
      meta !== null &&
      meta.sig === baseSig &&
      meta.span >= desiredSpan * 0.85 &&
      meta.span <= desiredSpan * 1.75 &&
      topLeft.wx >= meta.minX &&
      botRight.wx <= meta.minX + meta.span &&
      topLeft.wz >= meta.minZ &&
      botRight.wz <= meta.minZ + meta.span;

    let cacheMinX: number;
    let cacheMinZ: number;
    let cacheSpan: number;
    if (fitsCurrentCache && meta) {
      cacheMinX = meta.minX;
      cacheMinZ = meta.minZ;
      cacheSpan = meta.span;
    } else {
      cacheSpan = desiredSpan;
      cacheMinX =
        Math.floor((viewCenterX - cacheSpan * 0.5) / CACHE_SNAP_METERS) * CACHE_SNAP_METERS;
      cacheMinZ =
        Math.floor((viewCenterZ - cacheSpan * 0.5) / CACHE_SNAP_METERS) * CACHE_SNAP_METERS;
      renderCachedTerrainCanvas(terrainCacheRef.current, {
        worldMinX: cacheMinX,
        worldMinZ: cacheMinZ,
        worldSpan: cacheSpan,
        sizePx: CACHE_CANVAS_PX,
        seed: hud.worldSeed || 0,
        mode: viewMode,
      });
      terrainCacheMetaRef.current = {
        sig: baseSig,
        minX: cacheMinX,
        minZ: cacheMinZ,
        span: cacheSpan,
      };
    }

    const metersPerCachePx = cacheSpan / CACHE_CANVAS_PX;
    const srcX = (topLeft.wx - cacheMinX) / metersPerCachePx;
    const srcY = (topLeft.wz - cacheMinZ) / metersPerCachePx;
    const srcW = (botRight.wx - topLeft.wx) / metersPerCachePx;
    const srcH = (botRight.wz - topLeft.wz) / metersPerCachePx;
    ctx.drawImage(terrainCacheRef.current, srcX, srcY, srcW, srcH, 0, 0, w, h);

    // Subtle dark cartographic vignette for crisp icon contrast
    ctx.fillStyle = viewMode === 'caves' ? 'rgba(4, 7, 14, 0.35)' : 'rgba(7, 11, 19, 0.22)';
    ctx.fillRect(0, 0, w, h);

    // 2. Fog-of-War over undiscovered chunks (unlocked shrines reveal their own chunk softly)
    const minCx = Math.floor((topLeft.wx + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxCx = Math.floor((botRight.wx + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const minCz = Math.floor((topLeft.wz + CHUNK_SIZE / 2) / CHUNK_SIZE);
    const maxCz = Math.floor((botRight.wz + CHUNK_SIZE / 2) / CHUNK_SIZE);

    const unlockedChunkKeys = new Set<string>();
    for (const ws of hud.waystoneNodes) {
      if (ws.unlocked) {
        const wcx = Math.floor((ws.x + CHUNK_SIZE / 2) / CHUNK_SIZE);
        const wcz = Math.floor((ws.z + CHUNK_SIZE / 2) / CHUNK_SIZE);
        unlockedChunkKeys.add(`${wcx},${wcz}`);
      }
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bounds = getChunkWorldBounds(cx, cz);
        const tl = worldToMap(bounds.minX, bounds.minZ, viewport);
        const br = worldToMap(bounds.minX + bounds.size, bounds.minZ + bounds.size, viewport);
        const key = `${cx},${cz}`;
        const revealed = discoveredSet.has(key) || unlockedChunkKeys.has(key);
        if (!revealed) {
          ctx.fillStyle = viewMode === 'caves' ? 'rgba(3, 5, 11, 0.66)' : 'rgba(6, 9, 16, 0.5)';
          ctx.fillRect(tl.mx, tl.mz, br.mx - tl.mx, br.mz - tl.mz);
        } else {
          ctx.strokeStyle =
            viewMode === 'caves' ? 'rgba(251, 146, 60, 0.14)' : 'rgba(52, 211, 153, 0.18)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tl.mx, tl.mz, br.mx - tl.mx, br.mz - tl.mz);
        }
      }
    }

    // 3. Silverflow River (surface mode emphasizes waterways)
    ctx.strokeStyle = viewMode === 'caves' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = Math.max(2.2, 6.5 * scale);
    ctx.beginPath();
    const riverStartZ = Math.floor((topLeft.wz - 24) / 8) * 8;
    const riverEndZ = Math.ceil((botRight.wz + 24) / 8) * 8;
    for (let rz = riverStartZ; rz <= riverEndZ; rz += 8) {
      const rp = worldToMap(riverCenterX(rz), rz, viewport);
      if (rz === riverStartZ) ctx.moveTo(rp.mx, rp.mz);
      else ctx.lineTo(rp.mx, rp.mz);
    }
    ctx.stroke();

    // 4. RDR2-inspired Dual-Stroke Roads & Bridges
    if (filters.roads && viewMode === 'surface') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(18, 14, 10, 0.78)';
      ctx.lineWidth = Math.max(3.6, 5.4 * scale);
      for (const seg of ROAD_SEGMENTS) {
        const a = worldToMap(seg.x1, seg.z1, viewport);
        const b = worldToMap(seg.x2, seg.z2, viewport);
        ctx.beginPath();
        ctx.moveTo(a.mx, a.mz);
        ctx.lineTo(b.mx, b.mz);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(235, 214, 174, 0.88)';
      ctx.lineWidth = Math.max(1.7, 2.8 * scale);
      for (const seg of ROAD_SEGMENTS) {
        const a = worldToMap(seg.x1, seg.z1, viewport);
        const b = worldToMap(seg.x2, seg.z2, viewport);
        ctx.beginPath();
        ctx.moveTo(a.mx, a.mz);
        ctx.lineTo(b.mx, b.mz);
        ctx.stroke();
      }
      ctx.restore();

      for (const br of getBridgeCrossingsForSeed(hud.worldSeed || undefined)) {
        const bp = worldToMap(br.x, br.z, viewport);
        if (bp.mx < -24 || bp.mx > w + 24 || bp.mz < -24 || bp.mz > h + 24) continue;
        const bw = Math.max(7, br.spanLength * scale);
        const bh = Math.max(3.5, br.deckWidth * scale);
        ctx.save();
        ctx.translate(bp.mx, bp.mz);
        ctx.rotate(-br.yaw);
        ctx.fillStyle = '#292524';
        ctx.fillRect(-bw * 0.5 - 1.2, -bh * 0.5 - 1.2, bw + 2.4, bh + 2.4);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
        ctx.restore();
      }
    }

    // 4b. Sea Lanes & Active Boats/Ships
    if (filters.ports && viewMode === 'surface') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = Math.max(1.5, 2.4 * scale);
      ctx.setLineDash([5, 5]);
      for (const lane of SEA_LANES) {
        ctx.beginPath();
        lane.waypoints.forEach((wp, idx) => {
          const mp = worldToMap(wp.x, wp.z, viewport);
          if (idx === 0) ctx.moveTo(mp.mx, mp.mz);
          else ctx.lineTo(mp.mx, mp.mz);
        });
        ctx.stroke();
      }
      ctx.restore();

      for (const v of hud.mapVessels) {
        const vp = worldToMap(v.x, v.z, viewport);
        if (vp.mx < -12 || vp.mx > w + 12 || vp.mz < -12 || vp.mz > h + 12) continue;
        ctx.save();
        ctx.translate(vp.mx, vp.mz);
        ctx.fillStyle = v.kind === 'ship' ? '#7dd3fc' : '#e0f2fe';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (v.kind === 'ship') {
          ctx.moveTo(0, -6);
          ctx.lineTo(5, 3);
          ctx.lineTo(-5, 3);
        } else {
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Harsania Capital walls (surface view)
    if (viewMode === 'surface') {
      const cap = worldToMap(0, 0, viewport);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cap.mx, cap.mz, 48 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 6. Caves, Dungeon Gates, and Placed Builds
    if (filters.caves) {
      hud.mapCaves.forEach((c) => {
        const p = worldToMap(c.x, c.z, viewport);
        if (p.mx < -16 || p.mx > w + 16 || p.mz < -16 || p.mz > h + 16) return;
        const r = viewMode === 'caves' ? 7.5 : 5;
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#0b0d14';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.mx, p.mz - r);
        ctx.lineTo(p.mx + r, p.mz);
        ctx.lineTo(p.mx, p.mz + r);
        ctx.lineTo(p.mx - r, p.mz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (viewMode === 'caves') {
          ctx.font = '600 10px sans-serif';
          ctx.fillStyle = '#fed7aa';
          ctx.fillText(c.title.split(' ')[0], p.mx + 10, p.mz + 3);
        }
      });
    }

    if (filters.gates) {
      hud.mapGates.forEach((g) => {
        const p = worldToMap(g.x, g.z, viewport);
        if (p.mx < -12 || p.mx > w + 12 || p.mz < -12 || p.mz > h + 12) return;
        ctx.fillStyle =
          g.rank === 'god'
            ? '#fef08a'
            : g.rank === 'legendary'
              ? '#f59e0b'
              : g.rank === 'epic'
                ? '#a855f7'
                : g.rank === 'rare'
                  ? '#3b82f6'
                  : '#38bdf8';
        ctx.fillRect(p.mx - 3.5, p.mz - 3.5, 7, 7);
      });
    }

    if (filters.builds && viewMode === 'surface') {
      hud.mapBuilds.forEach((b) => {
        const p = worldToMap(b.x, b.z, viewport);
        if (p.mx < -12 || p.mx > w + 12 || p.mz < -12 || p.mz > h + 12) return;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(p.mx - 3, p.mz - 3, 6, 6);
      });
    }

    // 7. Landmarks & Villages (filtered for Surface vs Caves)
    ctx.font = '600 10px sans-serif';
    const placedLabelBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];
    const overlapsBox = (a: { x: number; y: number; w: number; h: number }) =>
      placedLabelBoxes.some(
        (b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
      );

    landmarks.forEach((lm) => {
      const isCave =
        lm.id === 'highland_cave' || lm.id === 'embervein_cave' || lm.id === 'sunscorch_cave';
      if (isCave && !filters.caves) return;
      if (!isCave && (!filters.landmarks || viewMode === 'caves')) return;

      const p = worldToMap(lm.x, lm.z, viewport);
      const edge = clampToViewportEdge(p.mx, p.mz, w, h, 14);
      const markerColor = lm.id === 'sovyong' ? '#f87171' : isCave ? '#f97316' : '#34d399';

      if (edge.clamped) {
        ctx.save();
        ctx.translate(edge.x, edge.y);
        ctx.rotate(edge.angle);
        ctx.fillStyle = markerColor;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      if (isCave) {
        ctx.fillStyle = markerColor;
        ctx.beginPath();
        ctx.moveTo(p.mx, p.mz - 7);
        ctx.lineTo(p.mx + 7, p.mz);
        ctx.lineTo(p.mx, p.mz + 7);
        ctx.lineTo(p.mx - 7, p.mz);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = markerColor;
        ctx.beginPath();
        ctx.arc(p.mx, p.mz, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      const label =
        lm.id === 'sunscorch_cave'
          ? 'Gold Mine'
          : lm.id === 'embervein_cave'
            ? 'Embervein'
            : lm.id === 'highland_cave'
              ? 'Deephollow'
              : lm.id === 'jungle_realm'
                ? 'Jungle'
                : lm.name.split(' ')[0];
      const textW = ctx.measureText(label).width;
      const boxW = textW + 6;
      const boxH = 13;
      const candidates = [
        { x: p.mx + 8, y: p.mz - 7 },
        { x: p.mx - boxW - 8, y: p.mz - 7 },
        { x: p.mx - boxW / 2, y: p.mz - 20 },
        { x: p.mx - boxW / 2, y: p.mz + 9 },
      ];
      let chosen = {
        x: Math.min(w - boxW - 4, Math.max(4, candidates[0].x)),
        y: Math.max(4, Math.min(h - boxH - 4, candidates[0].y)),
        w: boxW,
        h: boxH,
      };
      for (const c of candidates) {
        const clampedBox = {
          x: Math.min(w - boxW - 4, Math.max(4, c.x)),
          y: Math.max(4, Math.min(h - boxH - 4, c.y)),
          w: boxW,
          h: boxH,
        };
        if (!overlapsBox(clampedBox)) {
          chosen = clampedBox;
          break;
        }
      }
      placedLabelBoxes.push(chosen);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.82)';
      ctx.fillRect(chosen.x, chosen.y, chosen.w, chosen.h);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(label, chosen.x + 3, chosen.y + 10);
    });

    // 7b. Country/Realm Watermarks (surface mode)
    if (viewMode === 'surface') {
      ctx.save();
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      for (const ctry of WORLD_COUNTRIES) {
        const cp = worldToMap(ctry.centerX, ctry.centerZ, viewport);
        if (cp.mx < 24 || cp.mx > w - 24 || cp.mz < 18 || cp.mz > h - 18) continue;
        ctx.fillStyle = hud.discoveredRegions.includes(ctry.id)
          ? 'rgba(255, 255, 255, 0.36)'
          : 'rgba(148, 163, 184, 0.2)';
        ctx.fillText(ctry.name.toUpperCase(), cp.mx, cp.mz);
      }
      ctx.restore();
    }

    // 7c. Waystone Shrine Diamonds
    if (filters.shrines) {
      hud.waystoneNodes.forEach((ws) => {
        if (viewMode === 'caves' && !ws.unlocked) return;
        const p = worldToMap(ws.x, ws.z, viewport);
        const edge = clampToViewportEdge(p.mx, p.mz, w, h, 14);
        const color = ws.unlocked ? (ws.isPort ? '#38bdf8' : '#2dd4bf') : '#64748b';
        if (edge.clamped) {
          if (!ws.unlocked) return;
          ctx.save();
          ctx.translate(edge.x, edge.y);
          ctx.rotate(edge.angle);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(5.5, 0);
          ctx.lineTo(-3.5, -3.5);
          ctx.lineTo(-3.5, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          return;
        }
        ctx.save();
        ctx.translate(p.mx, p.mz);
        ctx.fillStyle = color;
        ctx.strokeStyle = ws.unlocked ? '#ecfeff' : '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -5.8);
        ctx.lineTo(4.8, 0);
        ctx.lineTo(0, 5.8);
        ctx.lineTo(-4.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    // 7d. Zelda BotW-style Persistent Custom Stamps
    if (filters.stamps) {
      hud.mapStamps.forEach((st) => {
        const p = worldToMap(st.x, st.z, viewport);
        const edge = clampToViewportEdge(p.mx, p.mz, w, h, 14);
        const meta = MAP_STAMP_MAP[st.kind];
        if (edge.clamped) {
          ctx.save();
          ctx.translate(edge.x, edge.y);
          ctx.rotate(edge.angle);
          ctx.fillStyle = meta.color;
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(6.2, 0);
          ctx.lineTo(-4, -4);
          ctx.lineTo(-4, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          return;
        }
        ctx.save();
        ctx.translate(p.mx, p.mz);
        ctx.fillStyle = meta.color;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.font = '700 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.glyph, 0, 0.5);
        ctx.restore();
      });
    }

    // 8. PUBG-style Active Waypoint Pin + Dashed Line from Player
    const pp = worldToMap(hud.playerX, hud.playerZ, viewport);
    if (hud.activeWaypoint) {
      const wp = worldToMap(hud.activeWaypoint.x, hud.activeWaypoint.z, viewport);
      const dist = Math.round(
        Math.hypot(hud.activeWaypoint.x - hud.playerX, hud.activeWaypoint.z - hud.playerZ),
      );
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pp.mx, pp.mz);
      ctx.lineTo(wp.mx, wp.mz);
      ctx.stroke();
      ctx.restore();

      const wEdge = clampToViewportEdge(wp.mx, wp.mz, w, h, 16);
      if (wEdge.clamped) {
        ctx.save();
        ctx.translate(wEdge.x, wEdge.y);
        ctx.rotate(wEdge.angle);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(wp.mx, wp.mz);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
        const distTxt = `${dist}m`;
        ctx.font = '700 10px monospace';
        const tw = ctx.measureText(distTxt).width;
        ctx.fillRect(-tw / 2 - 4, -24, tw + 8, 14);
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'center';
        ctx.fillText(distTxt, 0, -13);
        ctx.restore();
      }
    }

    // 9. Player Marker + Heading Chevron
    const pEdge = clampToViewportEdge(pp.mx, pp.mz, w, h, 14);
    ctx.save();
    ctx.translate(pEdge.x, pEdge.y);
    if (!pEdge.clamped) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(pEdge.clamped ? pEdge.angle - Math.PI / 2 : -hud.playerYaw);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.lineTo(-6, -6);
    ctx.lineTo(0, -3.2);
    ctx.lineTo(6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 10. North Badge & Scale Bar
    ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
    ctx.fillRect(w / 2 - 12, 8, 24, 17);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', w / 2, 20);
    ctx.textAlign = 'left';

    const scaleMeters = spanMeters >= 1200 ? 250 : spanMeters >= 500 ? 100 : 50;
    const barPx = scaleMeters * scale;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
    ctx.fillRect(10, h - 28, Math.max(46, barPx + 14), 20);
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, h - 14);
    ctx.lineTo(16 + barPx, h - 14);
    ctx.stroke();
    ctx.fillStyle = '#e7e5e4';
    ctx.font = '600 9px monospace';
    ctx.fillText(`${scaleMeters}m`, 16, h - 18);
  }, [
    hud.playerX,
    hud.playerZ,
    hud.playerYaw,
    hud.mapCaves,
    hud.mapGates,
    hud.mapBuilds,
    hud.mapVessels,
    hud.waystoneNodes,
    hud.discoveredRegions,
    hud.activeWaypoint,
    hud.mapStamps,
    hud.worldSeed,
    discoveredSet,
    landmarks,
    viewport,
    scale,
    spanMeters,
    viewMode,
    filters,
  ]);

  const handleCanvasTap = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((clientX - rect.left) / Math.max(1, rect.width)) * ATLAS_SIZE;
    const mz = ((clientY - rect.top) / Math.max(1, rect.height)) * ATLAS_SIZE;
    const { wx, wz } = mapToWorld(mx, mz, viewport);
    const hitTolWorld = 16 / Math.max(0.15, scale);

    if (toolMode === 'waypoint') {
      // Tap existing waypoint pin to remove it
      if (
        hud.activeWaypoint &&
        Math.hypot(hud.activeWaypoint.x - wx, hud.activeWaypoint.z - wz) <= hitTolWorld
      ) {
        onClearWaypoint?.();
        return;
      }
      onSetWaypoint?.(wx, wz);
    } else {
      // Tap existing stamp to remove it
      const existing = hud.mapStamps.find(
        (st) => Math.hypot(st.x - wx, st.z - wz) <= hitTolWorld,
      );
      if (existing) {
        onRemoveStamp?.(existing.id);
        return;
      }
      onAddStamp?.(toolMode, wx, wz);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragRef.current = {
        active: true,
        moved: true,
        startX: (pts[0].x + pts[1].x) / 2,
        startY: (pts[0].y + pts[1].y) / 2,
        startCenterX: viewCenterX,
        startCenterZ: viewCenterZ,
        pinchStartDist: Math.max(1, dist),
        pinchStartScale: scale,
      };
      setIsDragging(true);
      return;
    }

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startCenterX: viewCenterX,
      startCenterZ: viewCenterZ,
      pinchStartDist: 0,
      pinchStartScale: scale,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * ATLAS_SIZE;
      const mz = ((e.clientY - rect.top) / Math.max(1, rect.height)) * ATLAS_SIZE;
      setHoverCoords(mapToWorld(mx, mz, viewport));
    }

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const drag = dragRef.current;
    if (!drag || !drag.active || !canvas) return;

    if (pointersRef.current.size === 2 && drag.pinchStartDist > 0) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      setScale(clampAtlasScale(drag.pinchStartScale * (dist / drag.pinchStartDist)));
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const cssToCanvas = ATLAS_SIZE / Math.max(1, rect.width);
    const dxPx = (e.clientX - drag.startX) * cssToCanvas;
    const dyPx = (e.clientY - drag.startY) * cssToCanvas;
    if (Math.hypot(dxPx, dyPx) > 6) {
      drag.moved = true;
      setFollowPlayer(false);
    }
    if (drag.moved) {
      setPanCenter({
        x: drag.startCenterX - dxPx / scale,
        z: drag.startCenterZ - dyPx / scale,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasTap = Boolean(dragRef.current?.active && !dragRef.current.moved && pointersRef.current.size <= 1);
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0 && dragRef.current) {
      dragRef.current.active = false;
      setIsDragging(false);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasTap) {
      handleCanvasTap(e.clientX, e.clientY);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setScale((prev) => clampAtlasScale(prev * factor));
  };

  const handleFitRealm = () => {
    const points = [
      ...landmarks.map((lm) => ({ x: lm.x, z: lm.z })),
      { x: hud.playerX, z: hud.playerZ },
    ];
    const fit = computeBoundsFitViewport(points, ATLAS_SIZE, ATLAS_SIZE, 55);
    setFollowPlayer(false);
    setPanCenter({ x: fit.centerX, z: fit.centerZ });
    setScale(fit.scale);
  };

  const handleFollowHero = () => {
    setFollowPlayer(true);
    setPanCenter({ x: hud.playerX, z: hud.playerZ });
  };

  const activeWpDist = hud.activeWaypoint
    ? Math.round(
        Math.hypot(hud.activeWaypoint.x - hud.playerX, hud.activeWaypoint.z - hud.playerZ),
      )
    : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2 sm:p-4"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-modal-title"
    >
      <div className="hud-panel rounded-2xl w-full h-full max-w-6xl max-h-[96vh] p-3 sm:p-4 text-stone-100 flex flex-col border-emerald-400/35 overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2.5 mb-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 id="map-modal-title" className="font-display text-sm sm:text-lg font-bold text-emerald-300 truncate">
                Cartographer’s Atlas of the North
              </h2>
              <p className="text-[10px] sm:text-[11px] text-stone-400 font-numeric truncate">
                ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)}) · {hud.currentCountry.name} ·{' '}
                {hud.discoveredRegions.length}/{WORLD_COUNTRIES.length} Realms · {hud.unlockedWaystones.length}/{hud.waystoneNodes.length} Shrines
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSidebar((s) => !s)}
              aria-label="Toggle travel directory"
              className="lg:hidden px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
              <span>{showSidebar ? 'Map' : 'Travel'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close atlas"
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
          {/* Interactive Full-Viewport Map Column */}
          <div
            className={`${
              showSidebar ? 'hidden lg:flex' : 'flex'
            } lg:col-span-7 flex-col min-h-0 items-center justify-between gap-2`}
          >
            {/* Top Controls: Follow / Surface-Caves Toggle / Zoom */}
            <div className="w-full flex items-center justify-between gap-1.5 flex-wrap shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleFollowHero}
                  aria-pressed={followPlayer}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                    followPlayer
                      ? 'bg-emerald-600/35 border-emerald-400/60 text-emerald-100'
                      : 'bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{followPlayer ? 'Following' : 'Center'}</span>
                </button>

                <button
                  type="button"
                  data-testid="map-view-toggle"
                  onClick={() => setViewMode((m) => (m === 'surface' ? 'caves' : 'surface'))}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                    viewMode === 'caves'
                      ? 'bg-orange-600/35 border-orange-400/65 text-orange-100'
                      : 'bg-stone-900 border-stone-700 text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{viewMode === 'surface' ? 'Surface' : 'Caves'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setScale((s) => clampAtlasScale(s / 1.35))}
                  aria-label="Zoom out map"
                  className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span
                  data-testid="atlas-span"
                  className="px-2 py-1 rounded-lg bg-stone-950 border border-stone-800 text-[10px] font-numeric text-stone-300 min-w-[54px] text-center"
                >
                  {spanMeters}m
                </span>
                <button
                  type="button"
                  onClick={() => setScale((s) => clampAtlasScale(s * 1.35))}
                  aria-label="Zoom in map"
                  className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleFitRealm}
                  aria-label="Fit all landmarks"
                  className="px-2 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-[11px] text-stone-200 flex items-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Fit All</span>
                </button>
              </div>
            </div>

            {/* Canvas Container */}
            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={ATLAS_SIZE}
                height={ATLAS_SIZE}
                data-testid="world-atlas-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() => {
                  setHoverCoords(null);
                  if (pointersRef.current.size === 0 && dragRef.current?.active) {
                    dragRef.current.active = false;
                    setIsDragging(false);
                  }
                }}
                onWheel={handleWheel}
                className={`h-full max-h-full aspect-square rounded-2xl border border-stone-700 bg-stone-950 shadow-inner touch-none ${
                  isDragging ? 'cursor-grabbing' : 'cursor-crosshair'
                }`}
              />
              {hud.activeWaypoint && activeWpDist !== null && onClearWaypoint && (
                <button
                  type="button"
                  data-testid="clear-waypoint-btn"
                  onClick={onClearWaypoint}
                  className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-sky-950/90 hover:bg-sky-900 border border-sky-400/55 text-sky-100 text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer font-numeric"
                >
                  <Navigation className="w-3 h-3 text-sky-300" />
                  <span>Waypoint {activeWpDist}m</span>
                  <Trash2 className="w-3 h-3 text-sky-300/80" />
                </button>
              )}
            </div>

            {/* Tool Mode Bar: PUBG Waypoint + Zelda Stamp Palette */}
            <div className="w-full flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="flex items-center gap-1 flex-wrap" data-testid="map-stamp-toolbar">
                  <button
                    type="button"
                    data-testid="map-tool-waypoint"
                    onClick={() => setToolMode('waypoint')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                      toolMode === 'waypoint'
                        ? 'bg-sky-700/45 border-sky-400/70 text-sky-100'
                        : 'bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Pin</span>
                  </button>
                  {MAP_STAMP_DEFS.map((st) => (
                    <button
                      key={st.kind}
                      type="button"
                      data-testid={`map-tool-stamp-${st.kind}`}
                      onClick={() => setToolMode(st.kind)}
                      title={`Stamp: ${st.label} (tap map to place, tap stamp to remove)`}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                        toolMode === st.kind
                          ? 'bg-stone-800 border-amber-300 text-white ring-1 ring-amber-300/40'
                          : 'bg-stone-900/90 border-stone-700 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <span style={{ color: st.color }}>{st.glyph}</span>
                      <span className="hidden sm:inline">{st.label}</span>
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-stone-400 font-numeric">
                  {hoverCoords
                    ? `(${Math.round(hoverCoords.wx)}, ${Math.round(hoverCoords.wz)})`
                    : `${hud.mapStamps.length} stamps`}
                </span>
              </div>

              {/* Compact Category Filter Strip */}
              <div className="flex items-center gap-1 flex-wrap" data-testid="map-layer-filters">
                {FILTER_ITEMS.map((item) => {
                  const active = filters[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-testid={`map-filter-${item.key}`}
                      aria-pressed={active}
                      onClick={() => toggleFilter(item.key)}
                      className={`px-1.5 py-0.5 rounded text-[10px] border flex items-center gap-1 cursor-pointer transition-opacity ${
                        active
                          ? 'bg-stone-900 border-stone-600 text-stone-200'
                          : 'bg-stone-950/60 border-stone-800 text-stone-500 opacity-60'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Unlocked Waystones Fast Travel & Landmark Directory */}
          <div
            className={`${
              showSidebar ? 'flex' : 'hidden lg:flex'
            } lg:col-span-5 flex-col gap-2 min-h-0 overflow-y-auto pr-1`}
          >
            {onFastTravelWaystone && (
              <div
                data-testid="waystone-fast-travel-panel"
                className="p-2.5 rounded-xl bg-teal-950/35 border border-teal-500/35 space-y-1.5 shrink-0"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-teal-200">
                    Fast Travel · Unlocked Waystones &amp; Ports (
                    {hud.waystoneNodes.filter((n) => n.unlocked).length}/{hud.waystoneNodes.length})
                  </span>
                  {hud.fastTravelCooldownSec > 0 ? (
                    <span className="font-numeric text-amber-300">
                      Cooldown {Math.ceil(hud.fastTravelCooldownSec)}s
                    </span>
                  ) : (
                    <span className="font-numeric text-teal-300/80">Ready</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hud.waystoneNodes
                    .filter((n) => n.unlocked)
                    .map((ws) => {
                      const canAfford = ws.fastTravelCost <= 0 || hud.coins >= ws.fastTravelCost;
                      const disabled = hud.fastTravelCooldownSec > 0 || !canAfford;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          data-testid={`waystone-travel-${ws.id}`}
                          disabled={disabled}
                          onClick={() => onFastTravelWaystone(ws.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition-colors ${
                            disabled
                              ? 'bg-stone-900/70 border-stone-700 text-stone-500 cursor-not-allowed'
                              : ws.isPort
                                ? 'bg-sky-900/45 hover:bg-sky-800/60 border-sky-400/50 text-sky-100 cursor-pointer'
                                : 'bg-teal-900/45 hover:bg-teal-800/60 border-teal-400/50 text-teal-100 cursor-pointer'
                          }`}
                        >
                          <span>{ws.regionName}</span>
                          <span className="text-[10px] opacity-80 font-numeric">
                            {ws.fastTravelCost > 0 ? `${ws.fastTravelCost}c` : 'Free'}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-stone-900/85 border border-stone-800 text-[10px] grid grid-cols-3 sm:grid-cols-5 gap-1 font-numeric shrink-0">
              {(['common', 'rare', 'epic', 'legendary', 'god'] as DungeonRank[]).map((rank) => {
                const meta = DUNGEON_META[rank];
                const colorClass =
                  rank === 'god'
                    ? 'text-yellow-200 border-yellow-400/35 bg-yellow-950/30'
                    : rank === 'legendary'
                      ? 'text-amber-300 border-amber-500/30 bg-amber-950/25'
                      : rank === 'epic'
                        ? 'text-purple-300 border-purple-500/30 bg-purple-950/25'
                        : rank === 'rare'
                          ? 'text-sky-300 border-sky-500/30 bg-sky-950/25'
                          : 'text-cyan-200 border-cyan-500/25 bg-cyan-950/20';
                return (
                  <div key={rank} className={`px-1.5 py-1 rounded-lg border ${colorClass}`}>
                    <div className="font-semibold truncate">{meta.rarityLabel.split(' ')[0]}</div>
                    <div className="text-stone-300">{meta.findRateLabel}</div>
                  </div>
                );
              })}
            </div>

            {landmarks.map((lm) => {
              const dist = Math.round(Math.hypot(lm.x - hud.playerX, lm.z - hud.playerZ));
              return (
                <div
                  key={lm.id}
                  className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-emerald-500/40 flex items-center justify-between gap-2.5 transition-colors shrink-0"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-xs sm:text-sm text-emerald-200 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{lm.name}</span>
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-amber-200/80 mt-0.5 font-numeric">
                      {lm.biome} · {dist}m away
                    </div>
                    <p className="text-[11px] text-stone-300 mt-0.5 leading-snug line-clamp-2">{lm.desc}</p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`travel-${lm.id}`}
                      aria-label={`Travel to ${lm.name}`}
                      onClick={() => onFastTravel(lm.x, lm.z, lm.name)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-700/40 hover:bg-emerald-600/55 border border-emerald-400/45 text-emerald-100 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Travel
                    </button>
                    {onSetWaypoint && (
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(lm.x, lm.z, lm.name)}
                        className="px-2 py-0.5 rounded-lg bg-stone-800/90 hover:bg-sky-900/60 border border-stone-700 hover:border-sky-400/50 text-sky-200 text-[10px] cursor-pointer whitespace-nowrap"
                      >
                        Pin
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
