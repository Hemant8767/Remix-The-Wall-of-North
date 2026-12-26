export type MapStampKind = 'danger' | 'mine' | 'village' | 'port' | 'shrine' | 'star';

export interface MapStampDef {
  kind: MapStampKind;
  label: string;
  color: string;
  glyph: string;
}

export const MAP_STAMP_DEFS: ReadonlyArray<MapStampDef> = [
  { kind: 'danger', label: 'Danger', color: '#f43f5e', glyph: '!' },
  { kind: 'mine', label: 'Mine', color: '#fb923c', glyph: '◆' },
  { kind: 'village', label: 'Village', color: '#34d399', glyph: '⌂' },
  { kind: 'port', label: 'Port', color: '#38bdf8', glyph: '⚓' },
  { kind: 'shrine', label: 'Shrine', color: '#2dd4bf', glyph: '◇' },
  { kind: 'star', label: 'Star', color: '#fde047', glyph: '★' },
];

export const MAP_STAMP_MAP: Record<MapStampKind, MapStampDef> = Object.fromEntries(
  MAP_STAMP_DEFS.map((d) => [d.kind, d]),
) as Record<MapStampKind, MapStampDef>;

export interface MapStampRecord {
  id: string;
  kind: MapStampKind;
  x: number;
  z: number;
  label?: string;
  createdAt: number;
}

export interface MapWaypoint {
  x: number;
  z: number;
  label?: string;
}

export interface MapLayerFilters {
  roads: boolean;
  landmarks: boolean;
  shrines: boolean;
  ports: boolean;
  caves: boolean;
  gates: boolean;
  builds: boolean;
  stamps: boolean;
}

export const DEFAULT_MAP_FILTERS: MapLayerFilters = {
  roads: true,
  landmarks: true,
  shrines: true,
  ports: true,
  caves: true,
  gates: true,
  builds: true,
  stamps: true,
};

export const WAYPOINT_ARRIVAL_RADIUS = 13.5;
export const MAX_CUSTOM_STAMPS = 48;

export function hasArrivedAtWaypoint(
  playerX: number,
  playerZ: number,
  waypoint: MapWaypoint | null,
  radius = WAYPOINT_ARRIVAL_RADIUS,
): boolean {
  if (!waypoint) return false;
  return Math.hypot(playerX - waypoint.x, playerZ - waypoint.z) <= radius;
}

/**
 * Returns compass bearing in degrees where 0=North (-Z), 90=East (+X), 180=South (+Z), 270=West (-X).
 */
export function computeCompassBearing(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { deg: number; cardinal: string; distance: number } {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distance = Math.hypot(dx, dz);
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  return { deg, cardinal: bearingToCardinal(deg), distance };
}

export function bearingToCardinal(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(norm / 45) % 8];
}

/**
 * Converts engine playerYaw (forward = [sin(yaw), cos(yaw)]) to North-up compass heading (0..360).
 */
export function computeHeadingDegrees(playerYaw: number): number {
  const fx = Math.sin(playerYaw);
  const fz = Math.cos(playerYaw);
  return ((Math.atan2(fx, -fz) * 180) / Math.PI + 360) % 360;
}

/**
 * Returns signed angular delta (-180..180] from headingDeg to targetBearingDeg.
 */
export function normalizeRelativeAngle(targetBearingDeg: number, headingDeg: number): number {
  let diff = ((targetBearingDeg - headingDeg) % 360 + 540) % 360 - 180;
  if (diff <= -180) diff += 360;
  return diff;
}

export function sanitizeMapWaypoint(raw: unknown): MapWaypoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.x !== 'number' || typeof obj.z !== 'number') return null;
  if (!Number.isFinite(obj.x) || !Number.isFinite(obj.z)) return null;
  return {
    x: Math.round(obj.x * 10) / 10,
    z: Math.round(obj.z * 10) / 10,
    label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim().slice(0, 48) : undefined,
  };
}

const VALID_STAMP_KINDS = new Set<string>(['danger', 'mine', 'village', 'port', 'shrine', 'star']);

export function sanitizeMapStamps(raw: unknown): MapStampRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: MapStampRecord[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_CUSTOM_STAMPS; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || !obj.id.trim()) continue;
    if (typeof obj.kind !== 'string' || !VALID_STAMP_KINDS.has(obj.kind)) continue;
    if (typeof obj.x !== 'number' || typeof obj.z !== 'number') continue;
    if (!Number.isFinite(obj.x) || !Number.isFinite(obj.z)) continue;
    out.push({
      id: obj.id.slice(0, 40),
      kind: obj.kind as MapStampKind,
      x: Math.round(obj.x * 10) / 10,
      z: Math.round(obj.z * 10) / 10,
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim().slice(0, 32) : undefined,
      createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : Date.now(),
    });
  }
  return out;
}
