import type { BiomeId, SeasonId, WeatherKind, WeatherStateHud } from './types';
import { FROSTPEAK_POS, PASTURE_POS } from './worldData';
import { mixSeed32 } from './worldNoise';

export const GAME_DAY_SECONDS = 1200; // 20 real-time minutes = 1 Minecraft day
export const DAYS_PER_WEEK = 7;
export const DAYS_PER_SEASON = 8; // 8 in-game days per season (32-day year cycle)
export const WEATHER_TRANSITION_RATE = 0.135; // ~20-24s smooth exponential settle (15-30s range)

export const SEASONS_ORDER: ReadonlyArray<SeasonId> = ['spring', 'summer', 'autumn', 'winter'];

export interface GameCalendar {
  dayNumber: number;
  weekNumber: number;
  dayOfWeek: number;
  timeWithinDaySec: number;
  dayProgress: number;
  season: SeasonId;
  seasonLabel: string;
  dayOfSeason: number;
  daysPerSeason: number;
}

export interface SeasonVisualTint {
  groundHex: number;
  foliageHex: number;
  sunTintHex: number;
  hemiGroundHex: number;
}

export interface WeatherResolvedState extends WeatherStateHud {
  mobAggroRange: number;
  targetLockRange: number;
  meleeReachScale: number;
  fogTintHex: number;
  skyTintHex: number;
  skyBlend: number;
  sunScale: number;
  windSpeed: number;
}

export interface WeatherResolveParams {
  x: number;
  z: number;
  biome: BiomeId;
  elapsedSec: number;
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  atmoFogNear: number;
  atmoFogFar: number;
  atmoIndex: number;
  worldSeed?: number;
  elevationY?: number;
}

export function getSeasonLabel(season: SeasonId): string {
  switch (season) {
    case 'spring':
      return 'Spring';
    case 'summer':
      return 'Summer';
    case 'autumn':
      return 'Autumn';
    case 'winter':
      return 'Winter';
  }
}

export function getSeasonVisualTint(season: SeasonId): SeasonVisualTint {
  switch (season) {
    case 'spring':
      return {
        groundHex: 0xf7fff4,
        foliageHex: 0xf4fff2,
        sunTintHex: 0xfff8eb,
        hemiGroundHex: 0x456b17,
      };
    case 'summer':
      return {
        groundHex: 0xfffdf0,
        foliageHex: 0xfffce8,
        sunTintHex: 0xfff2cf,
        hemiGroundHex: 0x4a6b15,
      };
    case 'autumn':
      return {
        groundHex: 0xf9e5c2,
        foliageHex: 0xf6cf92,
        sunTintHex: 0xffdeb3,
        hemiGroundHex: 0x5c4a18,
      };
    case 'winter':
      return {
        groundHex: 0xe6f0fa,
        foliageHex: 0xdbeafe,
        sunTintHex: 0xeaf4ff,
        hemiGroundHex: 0x3b4d5e,
      };
  }
}

export function getGameCalendar(worldTimeSec: number): GameCalendar {
  const safeTime = Math.max(0, Number.isFinite(worldTimeSec) ? worldTimeSec : 0);
  const zeroBasedDay = Math.floor(safeTime / GAME_DAY_SECONDS);
  const timeWithinDaySec = safeTime - zeroBasedDay * GAME_DAY_SECONDS;
  const dayNumber = zeroBasedDay + 1;
  const weekNumber = Math.floor(zeroBasedDay / DAYS_PER_WEEK) + 1;
  const dayOfWeek = (zeroBasedDay % DAYS_PER_WEEK) + 1;
  const seasonIndex = Math.floor(zeroBasedDay / DAYS_PER_SEASON) % SEASONS_ORDER.length;
  const season = SEASONS_ORDER[seasonIndex];
  const dayOfSeason = (zeroBasedDay % DAYS_PER_SEASON) + 1;
  return {
    dayNumber,
    weekNumber,
    dayOfWeek,
    timeWithinDaySec,
    dayProgress: timeWithinDaySec / GAME_DAY_SECONDS,
    season,
    seasonLabel: getSeasonLabel(season),
    dayOfSeason,
    daysPerSeason: DAYS_PER_SEASON,
  };
}

export function getWeatherLabel(kind: WeatherKind, intensity: number, season: SeasonId = 'spring'): string {
  switch (kind) {
    case 'snowstorm':
      return intensity >= 0.78 || season === 'winter' ? 'Winter Blizzard' : 'Heavy Snowstorm';
    case 'snowfall':
      return season === 'winter' ? 'Light Snow & Flurries' : 'Highland Snowfall';
    case 'sandstorm':
      return 'Desert Sandstorm';
    case 'thunderstorm':
      return 'Passing Thunderstorm';
    case 'rain':
      return intensity >= 0.72 ? 'Passing Rainstorm' : 'Light Rain';
    case 'overcast':
      return season === 'autumn' ? 'Autumn Overcast' : 'Overcast Clouds';
    case 'breeze':
      return season === 'autumn' ? 'Crisp Breeze' : 'Light Breeze';
    case 'clear':
    default:
      if (season === 'winter') return 'Clear & Cold';
      if (season === 'autumn') return 'Clear & Crisp';
      return 'Clear & Sunny';
  }
}

export interface WeatherParticleProfileInput {
  kind: WeatherKind;
  intensity: number;
  atmoIndex: number;
  visibilityRange: number;
  visibilityPct?: number;
}

export interface WeatherParticleProfile {
  horizontalSpan: number;
  verticalSpan: number;
  densityScale: number;
  particleAlpha: number;
  hazeOpacity: number;
  splashRateScale: number;
  streakLengthScale: number;
  primaryColorHex: number;
  secondaryColorHex: number;
  hazeColorHex: number;
  splashColorHex: number;
  visibilityTightness: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function computeWeatherParticleProfile(
  input: WeatherParticleProfileInput,
): WeatherParticleProfile {
  const intensity = clamp01(input.intensity);
  const atmo = ((Math.round(input.atmoIndex) % 3) + 3) % 3;
  const isDusk = atmo === 1;
  const isNight = atmo === 2;

  const safeVis = Math.max(4.5, Math.min(20, Number.isFinite(input.visibilityRange) ? input.visibilityRange : 20));
  const tightness = clamp01((20 - safeVis) / 15);

  const horizontalSpan = Number((38 - tightness * 15).toFixed(2));
  const verticalSpan = Number((17 - tightness * 4.5).toFixed(2));

  const densityScale = Number(
    clamp01(0.32 + intensity * 0.46 + tightness * 0.28).toFixed(3),
  );

  if (input.kind === 'snowstorm' || input.kind === 'snowfall') {
    const isBlizzard = input.kind === 'snowstorm';
    const baseAlpha = isBlizzard ? 0.72 + intensity * 0.22 : 0.56 + intensity * 0.24;
    const atmoAlphaBoost = isNight ? 0.08 : isDusk ? 0.06 : 0;
    const particleAlpha = Number(clamp01(baseAlpha + tightness * 0.08 + atmoAlphaBoost).toFixed(3));

    const baseHaze = isBlizzard ? 0.2 + intensity * 0.24 : 0.06 + intensity * 0.1;
    const hazeOpacity = Number(
      clamp01((baseHaze + tightness * 0.16) * (isNight ? 0.84 : isDusk ? 0.94 : 1.0)).toFixed(3),
    );

    const primaryColorHex = isNight ? 0xe0f2fe : isDusk ? 0xffd7ba : 0xf8fbff;
    const secondaryColorHex = isNight ? 0x6096d6 : isDusk ? 0xf59e7a : 0xcce3f8;
    const hazeColorHex = isNight ? 0x1d2e4c : isDusk ? 0xae7872 : 0xe4effa;

    return {
      horizontalSpan,
      verticalSpan,
      densityScale,
      particleAlpha,
      hazeOpacity,
      splashRateScale: 0,
      streakLengthScale: Number((1.0 + (isBlizzard ? 0.35 : 0.08) + tightness * 0.25).toFixed(3)),
      primaryColorHex,
      secondaryColorHex,
      hazeColorHex,
      splashColorHex: primaryColorHex,
      visibilityTightness: Number(tightness.toFixed(3)),
    };
  }

  if (input.kind === 'rain' || input.kind === 'thunderstorm') {
    const isThunder = input.kind === 'thunderstorm';
    const baseAlpha = (isThunder ? 0.66 : 0.54) + intensity * 0.28;
    const atmoAlphaBoost = isNight ? 0.14 : isDusk ? 0.12 : 0;
    const particleAlpha = Number(clamp01(baseAlpha + tightness * 0.1 + atmoAlphaBoost).toFixed(3));
    const hazeOpacity = Number(
      clamp01(((isThunder ? 0.16 : 0.08) + intensity * 0.15 + tightness * 0.14) * (isNight ? 0.85 : isDusk ? 0.94 : 1.0)).toFixed(3),
    );
    const splashRateScale = Number(clamp01((isThunder ? 0.62 : 0.42) + intensity * 0.42 + tightness * 0.18).toFixed(3));
    const streakLengthScale = Number((1.0 + intensity * (isThunder ? 0.62 : 0.44) + tightness * 0.24).toFixed(3));

    const primaryColorHex = isNight ? 0xc4defc : isDusk ? 0xffc091 : 0xd8ecff;
    const secondaryColorHex = isNight ? 0x628ec9 : isDusk ? 0xd98672 : 0x7cb5eb;
    const hazeColorHex = isNight ? 0x16243b : isDusk ? 0x9c6e6a : isThunder ? 0x71859b : 0xa5bacb;
    const splashColorHex = isNight ? 0xa5cdf8 : isDusk ? 0xffb98a : 0xd8efff;

    return {
      horizontalSpan,
      verticalSpan,
      densityScale,
      particleAlpha,
      hazeOpacity,
      splashRateScale,
      streakLengthScale,
      primaryColorHex,
      secondaryColorHex,
      hazeColorHex,
      splashColorHex,
      visibilityTightness: Number(tightness.toFixed(3)),
    };
  }

  if (input.kind === 'sandstorm') {
    const particleAlpha = Number(clamp01(0.48 + intensity * 0.3 + tightness * 0.1).toFixed(3));
    const hazeOpacity = Number(
      clamp01((0.16 + intensity * 0.22 + tightness * 0.16) * (isNight ? 0.78 : 1.0)).toFixed(3),
    );
    return {
      horizontalSpan,
      verticalSpan,
      densityScale,
      particleAlpha,
      hazeOpacity,
      splashRateScale: 0,
      streakLengthScale: Number((0.95 + intensity * 0.35).toFixed(3)),
      primaryColorHex: isNight ? 0x8f6b47 : isDusk ? 0xf2a663 : 0xf4c97e,
      secondaryColorHex: isNight ? 0x5c422a : isDusk ? 0xc76f3c : 0xd99b4e,
      hazeColorHex: isNight ? 0x3b2a1a : isDusk ? 0xc27c44 : 0xd9a76a,
      splashColorHex: 0xf4c97e,
      visibilityTightness: Number(tightness.toFixed(3)),
    };
  }

  if (input.kind === 'breeze') {
    return {
      horizontalSpan: 34,
      verticalSpan: 14,
      densityScale: Number((0.2 + intensity * 0.24).toFixed(3)),
      particleAlpha: Number((0.36 + intensity * 0.2).toFixed(3)),
      hazeOpacity: 0,
      splashRateScale: 0,
      streakLengthScale: 1,
      primaryColorHex: isNight ? 0xcbe3ff : isDusk ? 0xfde68a : 0xd9f99d,
      secondaryColorHex: isNight ? 0x94a3b8 : isDusk ? 0xfdba74 : 0xa7f3d0,
      hazeColorHex: 0xe6f1fa,
      splashColorHex: 0xe0f2fe,
      visibilityTightness: 0,
    };
  }

  return {
    horizontalSpan: 36,
    verticalSpan: 16,
    densityScale: 0,
    particleAlpha: 0,
    hazeOpacity: 0,
    splashRateScale: 0,
    streakLengthScale: 1,
    primaryColorHex: 0xffffff,
    secondaryColorHex: 0xdbeafe,
    hazeColorHex: 0xe6f1fa,
    splashColorHex: 0xe0f2fe,
    visibilityTightness: Number(tightness.toFixed(3)),
  };
}

export function computeWeatherEffects(
  kind: WeatherKind,
  intensity: number,
  atmoFogNear: number,
  atmoFogFar: number,
  atmoIndex: number,
): Omit<
  WeatherResolvedState,
  'kind' | 'label' | 'intensity' | 'dayNumber' | 'weekNumber' | 'dayOfWeek' | 'season' | 'seasonLabel' | 'dayOfSeason' | 'daysPerSeason'
> {
  const clamped = Math.max(0, Math.min(1, intensity));
  const normalizedAtmo = ((Math.round(atmoIndex) % 3) + 3) % 3;
  const isNight = normalizedAtmo === 2;
  const isDusk = normalizedAtmo === 1;
  const stormVisScale = isNight ? 0.72 : isDusk ? 0.86 : 1.0;
  const stormFogScale = isNight ? 0.72 : isDusk ? 0.86 : 1.0;

  if (kind === 'snowstorm') {
    const speedMultiplier = Number((0.78 - clamped * 0.1).toFixed(3));
    const visibilityRange = Number(Math.max(4.6, (9.5 - clamped * 3.0) * stormVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(3.2, (9.0 - clamped * 4.2) * stormFogScale);
    const fogFar = Math.max(18, (44 - clamped * 16) * stormFogScale);
    const mobAggroRange = Math.max(6.2, visibilityRange + 2.6);
    const targetLockRange = Math.min(8.5, Math.max(4.8, visibilityRange));
    const meleeReachScale = 0.88 - clamped * 0.06;
    const fogTintHex = isNight ? 0x162235 : isDusk ? 0x8f7c86 : 0xd6e6f2;
    const skyTintHex = isNight ? 0x10192b : isDusk ? 0x7c6a78 : 0xc2d7e8;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange,
      targetLockRange,
      meleeReachScale,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex,
      skyBlend: Math.min(0.95, 0.65 + clamped * 0.25 + (isNight ? 0.06 : 0)),
      sunScale: (0.45 - clamped * 0.15) * (isNight ? 0.82 : isDusk ? 0.9 : 1),
      windSpeed: 10 + clamped * 9,
      ambientHint: `-${Math.round((1 - speedMultiplier) * 100)}% Speed · ${visibilityPct}% Combat Vis`,
    };
  }

  if (kind === 'snowfall') {
    const speedMultiplier = Number((0.93 - clamped * 0.05).toFixed(3));
    const visibilityRange = Number(Math.max(7.2, (15.0 - clamped * 3.0) * stormVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(14, atmoFogNear * (0.56 - clamped * 0.14) * stormFogScale);
    const fogFar = Math.max(52, atmoFogFar * (0.58 - clamped * 0.12) * stormFogScale);
    const fogTintHex = isNight ? 0x17243a : isDusk ? 0x998aa0 : 0xdbeafe;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange: Math.min(16, visibilityRange + 3.0),
      targetLockRange: Math.min(8.5, visibilityRange),
      meleeReachScale: 0.95,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex: fogTintHex,
      skyBlend: 0.3 + clamped * 0.18,
      sunScale: 0.76 * (isNight ? 0.85 : isDusk ? 0.92 : 1),
      windSpeed: 3.5 + clamped * 3.0,
      ambientHint: `${visibilityPct}% Visibility`,
    };
  }

  if (kind === 'sandstorm') {
    const speedMultiplier = Number((0.86 - clamped * 0.08).toFixed(3));
    const visibilityRange = Number(Math.max(5.5, (11.0 - clamped * 3.0) * stormVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(4, (11 - clamped * 4) * stormFogScale);
    const fogFar = Math.max(22, (54 - clamped * 18) * stormFogScale);
    const fogTintHex = isNight ? 0x3b2a1a : isDusk ? 0xc27c44 : 0xd9a76a;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange: Math.max(7.2, visibilityRange + 2.5),
      targetLockRange: Math.min(8.5, visibilityRange),
      meleeReachScale: 0.9,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex: fogTintHex,
      skyBlend: 0.55 + clamped * 0.25,
      sunScale: 0.62,
      windSpeed: 9 + clamped * 7,
      ambientHint: `-${Math.round((1 - speedMultiplier) * 100)}% Speed · ${visibilityPct}% Combat Vis`,
    };
  }

  if (kind === 'thunderstorm') {
    const speedMultiplier = Number((0.9 - clamped * 0.06).toFixed(3));
    const visibilityRange = Number(Math.max(6.2, (12.0 - clamped * 3.0) * stormVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(8, atmoFogNear * 0.36 * stormFogScale);
    const fogFar = Math.max(32, atmoFogFar * 0.42 * stormFogScale);
    const fogTintHex = isNight ? 0x0b1220 : isDusk ? 0x5c4f5a : 0x62748a;
    const skyTintHex = isNight ? 0x080e1a : isDusk ? 0x4b404c : 0x4b5e73;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange: Math.min(15, visibilityRange + 2.5),
      targetLockRange: Math.min(8.5, visibilityRange),
      meleeReachScale: 0.92,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex,
      skyBlend: Math.min(0.92, 0.58 + clamped * 0.24 + (isNight ? 0.08 : 0)),
      sunScale: 0.46 * (isNight ? 0.8 : isDusk ? 0.88 : 1),
      windSpeed: 8 + clamped * 6,
      ambientHint: `-${Math.round((1 - speedMultiplier) * 100)}% Speed · ${visibilityPct}% Combat Vis`,
    };
  }

  if (kind === 'rain') {
    const speedMultiplier = Number((0.95 - clamped * 0.04).toFixed(3));
    const visibilityRange = Number(Math.max(7.4, (15.5 - clamped * 2.5) * stormVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(16, atmoFogNear * 0.62 * stormFogScale);
    const fogFar = Math.max(58, atmoFogFar * 0.66 * stormFogScale);
    const fogTintHex = isNight ? 0x0f1a2c : isDusk ? 0x7c6f78 : 0x8ea3b5;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange: Math.min(16, visibilityRange + 2.5),
      targetLockRange: Math.min(8.5, visibilityRange),
      meleeReachScale: 0.96,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex: fogTintHex,
      skyBlend: Math.min(0.75, 0.32 + clamped * 0.2 + (isNight ? 0.08 : 0)),
      sunScale: 0.72 * (isNight ? 0.82 : isDusk ? 0.88 : 1),
      windSpeed: 4.5 + clamped * 3.5,
      ambientHint: `${visibilityPct}% Visibility`,
    };
  }

  if (kind === 'overcast') {
    const speedMultiplier = 1.0;
    const overcastVisScale = isNight ? 0.86 : isDusk ? 0.94 : 1.0;
    const visibilityRange = Number(((18.0 - clamped * 1.8) * overcastVisScale).toFixed(2));
    const visibilityPct = Math.round((visibilityRange / 20) * 100);
    const fogNear = Math.max(24, atmoFogNear * 0.74 * (isNight ? 0.84 : 1));
    const fogFar = Math.max(92, atmoFogFar * 0.78 * (isNight ? 0.84 : 1));
    const fogTintHex = isNight ? 0x192438 : isDusk ? 0x9c887d : 0xb8cad8;
    return {
      speedMultiplier,
      visibilityRange,
      visibilityPct,
      mobAggroRange: 15.5,
      targetLockRange: 8.5,
      meleeReachScale: 1.0,
      fogNear,
      fogFar,
      fogTintHex,
      skyTintHex: fogTintHex,
      skyBlend: 0.2 + clamped * 0.14,
      sunScale: 0.85,
      windSpeed: 2.5 + clamped * 2,
      ambientHint: `${visibilityPct}% Visibility`,
    };
  }

  if (kind === 'breeze') {
    const fogTintHex = isNight ? 0x192438 : isDusk ? 0xd99e75 : 0xc6e6f7;
    return {
      speedMultiplier: 1.0,
      visibilityRange: 20,
      visibilityPct: 100,
      mobAggroRange: 16,
      targetLockRange: 8.5,
      meleeReachScale: 1.0,
      fogNear: atmoFogNear * 0.94,
      fogFar: atmoFogFar * 0.95,
      fogTintHex,
      skyTintHex: isNight ? 0x10192b : isDusk ? 0xd68552 : 0x9bd6f0,
      skyBlend: 0.08 + clamped * 0.08,
      sunScale: 0.95,
      windSpeed: 3.6 + clamped * 2.2,
      ambientHint: 'Light Wind · Full Vis',
    };
  }

  return {
    speedMultiplier: 1.0,
    visibilityRange: 20,
    visibilityPct: 100,
    mobAggroRange: 16,
    targetLockRange: 8.5,
    meleeReachScale: 1.0,
    fogNear: atmoFogNear,
    fogFar: atmoFogFar,
    fogTintHex: 0xbde3f7,
    skyTintHex: 0x87ceeb,
    skyBlend: 0,
    sunScale: 1.0,
    windSpeed: 1.0,
    ambientHint: 'Full Visibility',
  };
}

type ClimateZone = 'coldAlpine' | 'highlandPasture' | 'aridDesert' | 'tropicalJungle' | 'temperate';

function rollDayWeather(
  zone: ClimateZone,
  season: SeasonId,
  dayNumber: number,
  dayProgress: number,
  worldSeed: number,
): { kind: WeatherKind; intensity: number } {
  const zoneSalt =
    zone === 'coldAlpine'
      ? 0x11a3
      : zone === 'highlandPasture'
        ? 0x22b5
        : zone === 'aridDesert'
          ? 0x33c7
          : zone === 'tropicalJungle'
            ? 0x44d9
            : 0x55eb;

  // Deterministic Minecraft-scale day rhythm (~75-82% Clear/Pleasant overall)
  const hash = mixSeed32(((worldSeed >>> 0) ^ (dayNumber * 0x9e3779b1) ^ zoneSalt) >>> 0);
  const roll = (hash >>> 0) / 4294967296;

  // 1. Arid Desert NEVER gets rain or snow in any season
  if (zone === 'aridDesert') {
    if (dayNumber <= 2) return { kind: 'clear', intensity: 0 };
    if (roll < 0.08) return { kind: 'sandstorm', intensity: 0.72 + (roll / 0.08) * 0.14 };
    if (roll < 0.16) return { kind: 'breeze', intensity: 0.35 };
    return { kind: 'clear', intensity: 0 };
  }

  // 2. Cold Tundra & High Peaks: Clear Cold mostly, Light Snow/Flurries, rare Blizzard (never rain)
  if (zone === 'coldAlpine') {
    if (dayNumber === 1) return { kind: 'clear', intensity: 0 };
    if (season === 'winter') {
      if (roll < 0.1) return { kind: 'snowstorm', intensity: 0.8 + (roll / 0.1) * 0.15 };
      if (roll < 0.36) return { kind: 'snowfall', intensity: 0.52 };
      return { kind: 'clear', intensity: 0 };
    }
    if (roll < 0.06) return { kind: 'snowstorm', intensity: 0.78 };
    if (roll < 0.22) return { kind: 'snowfall', intensity: 0.5 };
    if (roll < 0.3) return { kind: 'breeze', intensity: 0.3 };
    return { kind: 'clear', intensity: 0 };
  }

  // 3. Winter overworld (outside Jungle & Desert): snow replaces rain (~74% Clear Cold, ~18% Light Snow, ~4% Blizzard)
  if (season === 'winter' && zone !== 'tropicalJungle') {
    if (roll < 0.045) return { kind: 'snowstorm', intensity: 0.78 };
    if (roll < 0.2) return { kind: 'snowfall', intensity: 0.5 };
    if (roll < 0.28) return { kind: 'breeze', intensity: 0.28 };
    return { kind: 'clear', intensity: 0 };
  }

  // 4. Autumn overworld: mostly Clear Crisp / Light Breeze / Overcast, occasional light rain (or highland flurries)
  if (season === 'autumn') {
    if (zone === 'highlandPasture') {
      if (roll < 0.14) return { kind: 'snowfall', intensity: 0.48 };
      if (roll < 0.24) return { kind: 'overcast', intensity: 0.35 };
      if (roll < 0.36) return { kind: 'breeze', intensity: 0.34 };
      return { kind: 'clear', intensity: 0 };
    }
    if (roll < 0.14) return { kind: 'rain', intensity: 0.52 };
    if (roll < 0.22) return { kind: 'overcast', intensity: 0.34 };
    if (roll < 0.34) return { kind: 'breeze', intensity: 0.32 };
    return { kind: 'clear', intensity: 0 };
  }

  // 5. Tropical Jungle (Spring / Summer / Winter): mostly warm clear, occasional passing tropical shower or breeze
  if (zone === 'tropicalJungle') {
    if (dayNumber === 1) return { kind: 'clear', intensity: 0 };
    if (roll < 0.04) {
      // Brief passing afternoon tropical thunderstorm
      if (dayProgress >= 0.35 && dayProgress <= 0.65) {
        return { kind: 'thunderstorm', intensity: 0.78 };
      }
      return { kind: 'overcast', intensity: 0.42 };
    }
    if (roll < 0.18) return { kind: 'rain', intensity: 0.62 };
    if (roll < 0.28) return { kind: 'breeze', intensity: 0.32 };
    return { kind: 'clear', intensity: 0 };
  }

  // 6. Spring & Summer Temperate (Plains, Forest, Cherry Blossom, Savanna, Highland Pasture):
  // ~78% Clear/Sunny, occasional light breeze/clouds or brief passing rain/thunderstorm
  if (dayNumber <= 2) return { kind: 'clear', intensity: 0 };

  if (roll < 0.03) {
    // Brief passing thunderstorm window within the day
    if (dayProgress >= 0.38 && dayProgress <= 0.62) {
      return { kind: 'thunderstorm', intensity: 0.76 };
    }
    if (dayProgress >= 0.28 && dayProgress <= 0.72) {
      return { kind: 'overcast', intensity: 0.4 };
    }
    return { kind: 'breeze', intensity: 0.3 };
  }
  if (roll < 0.1) {
    // Passing afternoon shower
    if (dayProgress >= 0.3 && dayProgress <= 0.75) {
      return { kind: 'rain', intensity: 0.58 };
    }
    return { kind: 'breeze', intensity: 0.3 };
  }
  if (roll < 0.15) return { kind: 'overcast', intensity: 0.32 };
  if (roll < 0.25) return { kind: 'breeze', intensity: 0.28 };
  return { kind: 'clear', intensity: 0 };
}

export function resolveRegionalWeather(params: WeatherResolveParams): WeatherResolvedState {
  const calendar = getGameCalendar(params.elapsedSec);

  if (params.locationMode !== 'world') {
    const effects = computeWeatherEffects('clear', 0, params.atmoFogNear, params.atmoFogFar, params.atmoIndex);
    return {
      kind: 'clear',
      label: params.locationMode === 'interior' ? 'Sheltered Indoors' : 'Underground',
      intensity: 0,
      dayNumber: calendar.dayNumber,
      weekNumber: calendar.weekNumber,
      dayOfWeek: calendar.dayOfWeek,
      season: calendar.season,
      seasonLabel: calendar.seasonLabel,
      dayOfSeason: calendar.dayOfSeason,
      daysPerSeason: calendar.daysPerSeason,
      ...effects,
    };
  }

  const distPasture = Math.hypot(params.x - PASTURE_POS.x, params.z - PASTURE_POS.z);
  const distFrostpeak = Math.hypot(params.x - FROSTPEAK_POS.x, params.z - FROSTPEAK_POS.z);
  const inNorthernHighlandPasture =
    distPasture < 68 || (params.z < -150 && Math.abs(params.x) < 75);
  const highAltitudeSnowLine = (params.elevationY ?? 0) >= 20;

  let zone: ClimateZone = 'temperate';
  if (params.biome === 'tundra' || distFrostpeak < 75 || (highAltitudeSnowLine && params.biome !== 'desert')) {
    zone = 'coldAlpine';
  } else if (params.biome === 'desert') {
    zone = 'aridDesert';
  } else if (inNorthernHighlandPasture || params.biome === 'highland') {
    zone = 'highlandPasture';
  } else if (params.biome === 'jungle') {
    zone = 'tropicalJungle';
  }

  const { kind, intensity: baseIntensity } = rollDayWeather(
    zone,
    calendar.season,
    calendar.dayNumber,
    calendar.dayProgress,
    params.worldSeed ?? 0x5f3759df,
  );
  // Slow gentle breeze breathing over ~90s within weather state
  const slowBreath = 0.5 + 0.5 * Math.sin(params.elapsedSec * 0.05);
  const intensity = kind === 'clear' ? 0 : Math.min(1, baseIntensity * 0.92 + slowBreath * 0.08);

  const effects = computeWeatherEffects(
    kind,
    intensity,
    params.atmoFogNear,
    params.atmoFogFar,
    params.atmoIndex,
  );
  return {
    kind,
    label: getWeatherLabel(kind, intensity, calendar.season),
    intensity: Number(intensity.toFixed(3)),
    dayNumber: calendar.dayNumber,
    weekNumber: calendar.weekNumber,
    dayOfWeek: calendar.dayOfWeek,
    season: calendar.season,
    seasonLabel: calendar.seasonLabel,
    dayOfSeason: calendar.dayOfSeason,
    daysPerSeason: calendar.daysPerSeason,
    ...effects,
  };
}
