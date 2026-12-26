import type { BiomeId, WeatherKind } from './types';

export type MusicTrackId = 'overworld' | 'jungle' | 'cave' | 'combat' | 'interior';

export interface AudioStateInput {
  locationMode: 'world' | 'interior' | 'cave' | 'dungeon';
  biome: BiomeId;
  dungeonCleared: boolean;
  hasActiveThreat: boolean;
  combatHoldTimer: number;
}

export interface MusicTrackProfile {
  track: MusicTrackId;
  bpm: number;
  stepMs: number;
  droneFreq: number;
  droneHarmonicRatio: number;
  droneType: OscillatorType;
  droneGain: number;
  droneFilterHz: number;
  scaleFreqs: readonly number[];
  bassFreqs: readonly number[];
  noiseMode: 'breeze' | 'jungleAir' | 'cavernSub' | 'hearth';
  noiseFreqHz: number;
  noiseGain: number;
  hasBattlePercussion: boolean;
}

export const COMBAT_HOLD_SECONDS = 4.5;

export function resolveMusicTrack(input: AudioStateInput): MusicTrackId {
  const inActiveDungeonFight = input.locationMode === 'dungeon' && !input.dungeonCleared;
  if (inActiveDungeonFight || input.hasActiveThreat || input.combatHoldTimer > 0) {
    return 'combat';
  }
  if (input.locationMode === 'cave') {
    return 'cave';
  }
  if (input.locationMode === 'interior') {
    return 'interior';
  }
  if (input.locationMode === 'world' && input.biome === 'jungle') {
    return 'jungle';
  }
  return 'overworld';
}

export function getMusicTrackProfile(track: MusicTrackId, biome: BiomeId = 'meadow'): MusicTrackProfile {
  if (track === 'combat') {
    // Driving D Phrygian / minor battle score at 138 BPM (16th-note / 8th-note pulse)
    return {
      track: 'combat',
      bpm: 138,
      stepMs: 217,
      droneFreq: 73.42, // D2
      droneHarmonicRatio: 1.5, // A2 fifth
      droneType: 'sawtooth',
      droneGain: 0.022,
      droneFilterHz: 340,
      scaleFreqs: [293.66, 311.13, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33], // D4 Eb4 F4 G4 A4 Bb4 C5 D5
      bassFreqs: [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 77.78, 73.42],
      noiseMode: 'breeze',
      noiseFreqHz: 900,
      noiseGain: 0.004,
      hasBattlePercussion: true,
    };
  }

  if (track === 'cave') {
    // Subterranean resonant cavern drone + crystalline mineral/water echoes
    return {
      track: 'cave',
      bpm: 64,
      stepMs: 468,
      droneFreq: 55.0, // A1 deep subterranean hum
      droneHarmonicRatio: 1.498,
      droneType: 'sine',
      droneGain: 0.032,
      droneFilterHz: 210,
      scaleFreqs: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // A minor pentatonic
      bassFreqs: [55.0, 65.41, 73.42, 55.0],
      noiseMode: 'cavernSub',
      noiseFreqHz: 240,
      noiseGain: 0.009,
      hasBattlePercussion: false,
    };
  }

  if (track === 'jungle') {
    // Lush humid rainforest air + tropical marimba / bamboo flute pentatonic ostinato
    return {
      track: 'jungle',
      bpm: 92,
      stepMs: 326,
      droneFreq: 130.81, // C3 warm earthy drone
      droneHarmonicRatio: 1.5, // G3
      droneType: 'triangle',
      droneGain: 0.018,
      droneFilterHz: 360,
      scaleFreqs: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // C major pentatonic
      bassFreqs: [130.81, 164.81, 196.0, 146.83],
      noiseMode: 'jungleAir',
      noiseFreqHz: 780,
      noiseGain: 0.011,
      hasBattlePercussion: false,
    };
  }

  if (track === 'interior') {
    // Warm tavern / hearth acoustic ambience
    return {
      track: 'interior',
      bpm: 72,
      stepMs: 416,
      droneFreq: 98.0, // G2
      droneHarmonicRatio: 1.5,
      droneType: 'sine',
      droneGain: 0.015,
      droneFilterHz: 280,
      scaleFreqs: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
      bassFreqs: [98.0, 123.47, 146.83, 98.0],
      noiseMode: 'hearth',
      noiseFreqHz: 420,
      noiseGain: 0.008,
      hasBattlePercussion: false,
    };
  }

  // Overworld exploration ambience with subtle biome harmonic color
  const icyOrDark = biome === 'tundra' || biome === 'obsidian';
  const warmOrSun = biome === 'desert' || biome === 'autumn' || biome === 'savanna';
  return {
    track: 'overworld',
    bpm: 78,
    stepMs: 384,
    droneFreq: icyOrDark ? 82.41 : warmOrSun ? 110.0 : 98.0,
    droneHarmonicRatio: 1.5,
    droneType: 'triangle',
    droneGain: 0.014,
    droneFilterHz: icyOrDark ? 250 : 320,
    scaleFreqs: icyOrDark
      ? [246.94, 293.66, 329.63, 369.99, 440.0, 493.88]
      : warmOrSun
        ? [220.0, 246.94, 293.66, 329.63, 440.0, 523.25]
        : [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bassFreqs: icyOrDark ? [82.41, 98.0, 110.0, 82.41] : [98.0, 110.0, 130.81, 98.0],
    noiseMode: 'breeze',
    noiseFreqHz: icyOrDark ? 620 : 520,
    noiseGain: 0.006,
    hasBattlePercussion: false,
  };
}

export type WeatherAudioMode = 'clear' | 'wind' | 'rain' | 'thunderstorm' | 'blizzard';

export interface WeatherAudioProfile {
  mode: WeatherAudioMode;
  windGain: number;
  windFreqHz: number;
  windQ: number;
  windLfoHz: number;
  windLfoDepthHz: number;
  rainGain: number;
  rainFreqHz: number;
  rainQ: number;
  blizzardGain: number;
  blizzardFreqHz: number;
  blizzardQ: number;
  blizzardLfoHz: number;
  blizzardLfoDepthHz: number;
  thunderEnabled: boolean;
  thunderGainScale: number;
}

export interface WeatherAudioOptions {
  sheltered?: boolean;
  underwater?: boolean;
}

export function resolveWeatherAudioProfile(
  kind: WeatherKind,
  intensity = 0.6,
  opts?: WeatherAudioOptions,
): WeatherAudioProfile {
  const safeIntensity = Number.isFinite(intensity) ? Math.max(0.35, Math.min(1.3, intensity)) : 0.6;
  const intensityScale = 0.72 + safeIntensity * 0.42;

  if (opts?.underwater) {
    return {
      mode: 'clear',
      windGain: 0,
      windFreqHz: 260,
      windQ: 0.9,
      windLfoHz: 0.14,
      windLfoDepthHz: 0,
      rainGain: 0,
      rainFreqHz: 900,
      rainQ: 0.7,
      blizzardGain: 0,
      blizzardFreqHz: 420,
      blizzardQ: 2.5,
      blizzardLfoHz: 0.18,
      blizzardLfoDepthHz: 0,
      thunderEnabled: false,
      thunderGainScale: 0,
    };
  }

  let profile: WeatherAudioProfile;

  switch (kind) {
    case 'overcast':
      profile = {
        mode: 'wind',
        windGain: 0.014 * intensityScale,
        windFreqHz: 360,
        windQ: 0.85,
        windLfoHz: 0.12,
        windLfoDepthHz: 95,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0,
        blizzardFreqHz: 540,
        blizzardQ: 3.2,
        blizzardLfoHz: 0.18,
        blizzardLfoDepthHz: 0,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'breeze':
      profile = {
        mode: 'wind',
        windGain: 0.032 * intensityScale,
        windFreqHz: 460,
        windQ: 1.05,
        windLfoHz: 0.17,
        windLfoDepthHz: 185,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0,
        blizzardFreqHz: 560,
        blizzardQ: 3.2,
        blizzardLfoHz: 0.2,
        blizzardLfoDepthHz: 0,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'sandstorm':
      profile = {
        mode: 'wind',
        windGain: 0.068 * intensityScale,
        windFreqHz: 620,
        windQ: 1.35,
        windLfoHz: 0.24,
        windLfoDepthHz: 260,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0.012 * intensityScale,
        blizzardFreqHz: 440,
        blizzardQ: 2.8,
        blizzardLfoHz: 0.22,
        blizzardLfoDepthHz: 140,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'rain':
      profile = {
        mode: 'rain',
        windGain: 0.025 * intensityScale,
        windFreqHz: 420,
        windQ: 0.95,
        windLfoHz: 0.16,
        windLfoDepthHz: 140,
        rainGain: 0.056 * intensityScale,
        rainFreqHz: 1950,
        rainQ: 0.58,
        blizzardGain: 0,
        blizzardFreqHz: 560,
        blizzardQ: 3.0,
        blizzardLfoHz: 0.18,
        blizzardLfoDepthHz: 0,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'thunderstorm':
      profile = {
        mode: 'thunderstorm',
        windGain: 0.052 * intensityScale,
        windFreqHz: 500,
        windQ: 1.15,
        windLfoHz: 0.26,
        windLfoDepthHz: 240,
        rainGain: 0.095 * intensityScale,
        rainFreqHz: 2150,
        rainQ: 0.55,
        blizzardGain: 0,
        blizzardFreqHz: 600,
        blizzardQ: 3.0,
        blizzardLfoHz: 0.22,
        blizzardLfoDepthHz: 0,
        thunderEnabled: true,
        thunderGainScale: Math.min(1.25, 0.8 + safeIntensity * 0.35),
      };
      break;
    case 'snowfall':
      profile = {
        mode: 'wind',
        windGain: 0.03 * intensityScale,
        windFreqHz: 540,
        windQ: 1.1,
        windLfoHz: 0.18,
        windLfoDepthHz: 170,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0.016 * intensityScale,
        blizzardFreqHz: 680,
        blizzardQ: 3.8,
        blizzardLfoHz: 0.2,
        blizzardLfoDepthHz: 165,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'snowstorm':
      profile = {
        mode: 'blizzard',
        windGain: 0.075 * intensityScale,
        windFreqHz: 580,
        windQ: 1.25,
        windLfoHz: 0.28,
        windLfoDepthHz: 290,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0.062 * intensityScale,
        blizzardFreqHz: 760,
        blizzardQ: 4.8,
        blizzardLfoHz: 0.24,
        blizzardLfoDepthHz: 260,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
    case 'clear':
    default:
      profile = {
        mode: 'clear',
        windGain: 0,
        windFreqHz: 340,
        windQ: 0.9,
        windLfoHz: 0.12,
        windLfoDepthHz: 0,
        rainGain: 0,
        rainFreqHz: 1800,
        rainQ: 0.65,
        blizzardGain: 0,
        blizzardFreqHz: 560,
        blizzardQ: 3.0,
        blizzardLfoHz: 0.18,
        blizzardLfoDepthHz: 0,
        thunderEnabled: false,
        thunderGainScale: 0,
      };
      break;
  }

  const safeProfile: WeatherAudioProfile = opts?.sheltered
    ? {
        ...profile,
        windGain: profile.windGain * 0.16,
        windFreqHz: Math.max(200, profile.windFreqHz * 0.52),
        windLfoDepthHz: profile.windLfoDepthHz * 0.45,
        rainGain: profile.rainGain * 0.16,
        rainFreqHz: Math.max(480, profile.rainFreqHz * 0.36),
        blizzardGain: profile.blizzardGain * 0.16,
        blizzardFreqHz: Math.max(260, profile.blizzardFreqHz * 0.52),
        blizzardLfoDepthHz: profile.blizzardLfoDepthHz * 0.45,
        thunderGainScale: profile.thunderGainScale * 0.35,
      }
    : profile;

  // Keep LFO sweeps well above DC so bandpass filters never fold or choke
  return {
    ...safeProfile,
    windLfoDepthHz: Math.min(safeProfile.windLfoDepthHz, safeProfile.windFreqHz * 0.55),
    blizzardLfoDepthHz: Math.min(safeProfile.blizzardLfoDepthHz, safeProfile.blizzardFreqHz * 0.48),
  };
}

export function getWeatherLoopDuckMultiplier(track: MusicTrackId): number {
  if (track === 'combat') return 0.68;
  if (track === 'interior') return 0.55;
  return 1.0;
}

export const AUDIO_MIX_STORAGE_KEY = 'wall_of_north_audio_mix_v1';

export interface AudioMixSettings {
  music: number;
  weather: number;
  sfx: number;
  voice: number;
}

export const DEFAULT_AUDIO_MIX: AudioMixSettings = {
  music: 0.85,
  weather: 0.85,
  sfx: 0.9,
  voice: 0.85,
};

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function clampAudioMix(
  input?: Partial<AudioMixSettings> | null,
  base: AudioMixSettings = DEFAULT_AUDIO_MIX,
): AudioMixSettings {
  if (!input || typeof input !== 'object') {
    return { ...base };
  }
  return {
    music: clampUnit(input.music, base.music),
    weather: clampUnit(input.weather, base.weather),
    sfx: clampUnit(input.sfx, base.sfx),
    voice: clampUnit(input.voice, base.voice),
  };
}

export type TerrainSurface =
  | 'grass'
  | 'stone'
  | 'wood'
  | 'water'
  | 'shallowWater'
  | 'sand'
  | 'snow'
  | 'dirt'
  | 'mud'
  | 'leaves'
  | 'obsidian'
  | 'metal';

export interface SfxToneSpec {
  startHz: number;
  endHz: number;
  durationSec: number;
  type: OscillatorType;
  gain: number;
  delaySec?: number;
}

export interface SfxNoiseSpec {
  filterHz: number;
  q: number;
  durationSec: number;
  gain: number;
  filterType: BiquadFilterType;
  delaySec?: number;
}

export interface FootstepAudioProfile {
  surface: TerrainSurface;
  stepOsc: SfxToneSpec | null;
  subOsc?: SfxToneSpec;
  noisePrimary: SfxNoiseSpec;
  noiseSecondary?: SfxNoiseSpec;
}

export interface FootstepAudioOptions {
  sprinting?: boolean;
  landing?: boolean;
  variation?: number;
}

function clampVariation(v?: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

export function resolveFootstepAudioProfile(
  surface: TerrainSurface,
  opts?: FootstepAudioOptions,
): FootstepAudioProfile {
  const sprint = Boolean(opts?.sprinting);
  const landing = Boolean(opts?.landing);
  const v = clampVariation(opts?.variation);
  // Subtle organic +/-8% pitch variance across consecutive steps
  const pitchVar = 0.92 + v * 0.16;
  const gainScale = (landing ? 1.48 : sprint ? 1.28 : 1.0) * (0.94 + v * 0.12);
  const durScale = landing ? 1.28 : sprint ? 0.86 : 1.0;
  const freqScale = pitchVar * (sprint ? 1.06 : landing ? 0.9 : 1.0);
  const tapDelayScale = sprint ? 0.8 : 1.0;

  switch (surface) {
    case 'stone':
      return {
        surface,
        stepOsc: {
          startHz: 245 * freqScale,
          endHz: 112 * freqScale,
          durationSec: 0.058 * durScale,
          type: 'triangle',
          gain: 0.038 * gainScale,
        },
        subOsc: landing
          ? {
              startHz: 115 * freqScale,
              endHz: 48,
              durationSec: 0.095,
              type: 'sine',
              gain: 0.048,
            }
          : undefined,
        noisePrimary: {
          filterHz: 1620 * freqScale,
          q: 1.7,
          durationSec: 0.048 * durScale,
          gain: 0.032 * gainScale,
          filterType: 'highpass',
        },
        noiseSecondary: {
          filterHz: 2350 * freqScale,
          q: 2.1,
          durationSec: 0.032 * durScale,
          gain: 0.02 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.042 * tapDelayScale,
        },
      };

    case 'wood':
      return {
        surface,
        stepOsc: {
          startHz: 148 * freqScale,
          endHz: 76 * freqScale,
          durationSec: 0.082 * durScale,
          type: 'triangle',
          gain: 0.052 * gainScale,
        },
        subOsc:
          sprint || landing
            ? {
                startHz: 315 * pitchVar,
                endHz: 255 * pitchVar,
                durationSec: 0.065,
                type: 'sawtooth',
                gain: (landing ? 0.018 : 0.011) * gainScale,
                delaySec: 0.022,
              }
            : undefined,
        noisePrimary: {
          filterHz: 540 * freqScale,
          q: 2.2,
          durationSec: 0.06 * durScale,
          gain: 0.028 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 920 * freqScale,
          q: 1.6,
          durationSec: 0.042 * durScale,
          gain: 0.016 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.046 * tapDelayScale,
        },
      };

    case 'water':
      return {
        surface,
        stepOsc: {
          startHz: 285 * freqScale,
          endHz: 495 * freqScale,
          durationSec: 0.092 * durScale,
          type: 'sine',
          gain: 0.028 * gainScale,
        },
        subOsc: landing
          ? {
              startHz: 150 * freqScale,
              endHz: 72,
              durationSec: 0.14,
              type: 'sine',
              gain: 0.042,
            }
          : undefined,
        noisePrimary: {
          filterHz: 860 * freqScale,
          q: 1.15,
          durationSec: 0.155 * durScale,
          gain: 0.048 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 2050 * pitchVar,
          q: 1.4,
          durationSec: 0.11 * durScale,
          gain: 0.028 * gainScale,
          filterType: 'highpass',
          delaySec: 0.052 * tapDelayScale,
        },
      };

    case 'shallowWater':
      return {
        surface,
        stepOsc: {
          startHz: 195 * freqScale,
          endHz: 98 * freqScale,
          durationSec: 0.068 * durScale,
          type: 'sine',
          gain: 0.026 * gainScale,
        },
        subOsc: {
          startHz: 340 * pitchVar,
          endHz: 540 * pitchVar,
          durationSec: 0.065,
          type: 'sine',
          gain: 0.018 * gainScale,
          delaySec: 0.025,
        },
        noisePrimary: {
          filterHz: 1280 * freqScale,
          q: 1.25,
          durationSec: 0.115 * durScale,
          gain: 0.04 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 2550 * pitchVar,
          q: 1.1,
          durationSec: 0.08 * durScale,
          gain: 0.024 * gainScale,
          filterType: 'highpass',
          delaySec: 0.036 * tapDelayScale,
        },
      };

    case 'sand':
      return {
        surface,
        stepOsc: landing
          ? {
              startHz: 118 * freqScale,
              endHz: 56,
              durationSec: 0.085,
              type: 'sine',
              gain: 0.036,
            }
          : null,
        noisePrimary: {
          filterHz: 1260 * freqScale,
          q: 0.95,
          durationSec: 0.105 * durScale,
          gain: 0.034 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 2150 * pitchVar,
          q: 1.15,
          durationSec: 0.075 * durScale,
          gain: 0.02 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.036 * tapDelayScale,
        },
      };

    case 'snow':
      return {
        surface,
        stepOsc: landing
          ? {
              startHz: 108 * freqScale,
              endHz: 52,
              durationSec: 0.085,
              type: 'sine',
              gain: 0.032,
            }
          : null,
        noisePrimary: {
          filterHz: 2280 * freqScale,
          q: 1.35,
          durationSec: 0.095 * durScale,
          gain: 0.036 * gainScale,
          filterType: 'highpass',
        },
        noiseSecondary: {
          filterHz: 960 * pitchVar,
          q: 1.8,
          durationSec: 0.072 * durScale,
          gain: 0.022 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.026 * tapDelayScale,
        },
      };

    case 'dirt':
      return {
        surface,
        stepOsc: {
          startHz: 132 * freqScale,
          endHz: 62 * freqScale,
          durationSec: 0.064 * durScale,
          type: 'sine',
          gain: 0.032 * gainScale,
        },
        noisePrimary: {
          filterHz: 890 * freqScale,
          q: 1.45,
          durationSec: 0.074 * durScale,
          gain: 0.03 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 1520 * pitchVar,
          q: 1.2,
          durationSec: 0.048 * durScale,
          gain: 0.015 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.034 * tapDelayScale,
        },
      };

    case 'mud':
      return {
        surface,
        stepOsc: {
          startHz: 165 * freqScale,
          endHz: 78 * freqScale,
          durationSec: 0.085 * durScale,
          type: 'sine',
          gain: 0.036 * gainScale,
        },
        subOsc: {
          startHz: 180 * pitchVar,
          endHz: 355 * pitchVar,
          durationSec: 0.075,
          type: 'sine',
          gain: 0.024 * gainScale,
          delaySec: 0.042 * tapDelayScale,
        },
        noisePrimary: {
          filterHz: 490 * freqScale,
          q: 3.1,
          durationSec: 0.115 * durScale,
          gain: 0.038 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 1120 * pitchVar,
          q: 2.4,
          durationSec: 0.08 * durScale,
          gain: 0.022 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.045 * tapDelayScale,
        },
      };

    case 'leaves':
      return {
        surface,
        stepOsc: {
          startHz: 112 * freqScale,
          endHz: 58 * freqScale,
          durationSec: 0.055 * durScale,
          type: 'sine',
          gain: 0.022 * gainScale,
        },
        noisePrimary: {
          filterHz: 2420 * freqScale,
          q: 1.35,
          durationSec: 0.078 * durScale,
          gain: 0.038 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 3150 * pitchVar,
          q: 1.1,
          durationSec: 0.068 * durScale,
          gain: 0.026 * gainScale,
          filterType: 'highpass',
          delaySec: 0.04 * tapDelayScale,
        },
      };

    case 'obsidian':
      return {
        surface,
        stepOsc: {
          startHz: 380 * freqScale,
          endHz: 165 * freqScale,
          durationSec: 0.06 * durScale,
          type: 'triangle',
          gain: 0.035 * gainScale,
        },
        subOsc: {
          startHz: 1460 * pitchVar,
          endHz: 1180 * pitchVar,
          durationSec: 0.075,
          type: 'sine',
          gain: 0.018 * gainScale,
        },
        noisePrimary: {
          filterHz: 2620 * freqScale,
          q: 1.8,
          durationSec: 0.045 * durScale,
          gain: 0.03 * gainScale,
          filterType: 'highpass',
        },
      };

    case 'metal':
      return {
        surface,
        stepOsc: {
          startHz: 330 * freqScale,
          endHz: 185 * freqScale,
          durationSec: 0.075 * durScale,
          type: 'triangle',
          gain: 0.042 * gainScale,
        },
        subOsc: {
          startHz: 890 * pitchVar,
          endHz: 740 * pitchVar,
          durationSec: 0.11,
          type: 'sine',
          gain: 0.022 * gainScale,
        },
        noisePrimary: {
          filterHz: 2450 * freqScale,
          q: 1.9,
          durationSec: 0.048 * durScale,
          gain: 0.028 * gainScale,
          filterType: 'highpass',
        },
      };

    case 'grass':
    default:
      return {
        surface: 'grass',
        stepOsc: {
          startHz: 116 * freqScale,
          endHz: 64 * freqScale,
          durationSec: 0.056 * durScale,
          type: 'sine',
          gain: 0.025 * gainScale,
        },
        noisePrimary: {
          filterHz: 830 * freqScale,
          q: 1.4,
          durationSec: 0.078 * durScale,
          gain: 0.03 * gainScale,
          filterType: 'bandpass',
        },
        noiseSecondary: {
          filterHz: 1620 * pitchVar,
          q: 1.25,
          durationSec: 0.045 * durScale,
          gain: 0.014 * gainScale,
          filterType: 'bandpass',
          delaySec: 0.032 * tapDelayScale,
        },
      };
  }
}

export type SwordClashKind =
  | 'slash'
  | 'heavySlash'
  | 'clash'
  | 'block'
  | 'parry'
  | 'crit'
  | 'fleshHit'
  | 'stoneHit';

export interface SwordClashAudioProfile {
  kind: SwordClashKind;
  partials: readonly SfxToneSpec[];
  bodyThud: SfxToneSpec | null;
  noiseTransient: SfxNoiseSpec;
  secondaryNoise?: SfxNoiseSpec;
}

export interface SwordClashAudioOptions {
  comboStep?: number;
  variation?: number;
}

export function resolveSwordClashAudioProfile(
  kind: SwordClashKind,
  opts?: SwordClashAudioOptions,
): SwordClashAudioProfile {
  const comboStep = Math.max(0, Math.min(4, Math.floor(opts?.comboStep ?? 0)));
  const v = clampVariation(opts?.variation);
  const pitchVar = 0.93 + v * 0.14;
  const comboLift = 1 + comboStep * 0.055;

  switch (kind) {
    case 'parry':
      return {
        kind,
        partials: [
          {
            startHz: 1140 * pitchVar,
            endHz: 1085 * pitchVar,
            durationSec: 0.34,
            type: 'triangle',
            gain: 0.055,
          },
          {
            startHz: 1715 * pitchVar,
            endHz: 1635 * pitchVar,
            durationSec: 0.38,
            type: 'sine',
            gain: 0.048,
          },
          {
            startHz: 2520 * pitchVar,
            endHz: 2390 * pitchVar,
            durationSec: 0.3,
            type: 'sine',
            gain: 0.036,
          },
          {
            startHz: 3420 * pitchVar,
            endHz: 3210 * pitchVar,
            durationSec: 0.22,
            type: 'sine',
            gain: 0.024,
          },
        ],
        bodyThud: {
          startHz: 185 * pitchVar,
          endHz: 72,
          durationSec: 0.11,
          type: 'triangle',
          gain: 0.068,
        },
        noiseTransient: {
          filterHz: 4100 * pitchVar,
          q: 1.8,
          durationSec: 0.085,
          gain: 0.065,
          filterType: 'highpass',
        },
        secondaryNoise: {
          filterHz: 1650 * pitchVar,
          q: 2.2,
          durationSec: 0.16,
          gain: 0.036,
          filterType: 'bandpass',
          delaySec: 0.04,
        },
      };

    case 'block':
      return {
        kind,
        partials: [
          {
            startHz: 540 * pitchVar,
            endHz: 385 * pitchVar,
            durationSec: 0.15,
            type: 'triangle',
            gain: 0.05,
          },
          {
            startHz: 845 * pitchVar,
            endHz: 615 * pitchVar,
            durationSec: 0.14,
            type: 'sine',
            gain: 0.036,
          },
        ],
        bodyThud: {
          startHz: 140 * pitchVar,
          endHz: 48,
          durationSec: 0.125,
          type: 'triangle',
          gain: 0.082,
        },
        noiseTransient: {
          filterHz: 1950 * pitchVar,
          q: 1.6,
          durationSec: 0.08,
          gain: 0.055,
          filterType: 'bandpass',
        },
      };

    case 'clash':
      return {
        kind,
        partials: [
          {
            startHz: 890 * pitchVar * comboLift,
            endHz: 815 * pitchVar * comboLift,
            durationSec: 0.24,
            type: 'triangle',
            gain: 0.048,
          },
          {
            startHz: 1385 * pitchVar * comboLift,
            endHz: 1275 * pitchVar * comboLift,
            durationSec: 0.26,
            type: 'sine',
            gain: 0.04,
          },
          {
            startHz: 2140 * pitchVar * comboLift,
            endHz: 1965 * pitchVar * comboLift,
            durationSec: 0.18,
            type: 'sine',
            gain: 0.028,
          },
        ],
        bodyThud: {
          startHz: 165 * pitchVar,
          endHz: 56,
          durationSec: 0.12,
          type: 'square',
          gain: 0.068,
        },
        noiseTransient: {
          filterHz: 3350 * pitchVar,
          q: 1.6,
          durationSec: 0.075,
          gain: 0.058,
          filterType: 'highpass',
        },
      };

    case 'crit':
      return {
        kind,
        partials: [
          {
            startHz: 980 * pitchVar,
            endHz: 910 * pitchVar,
            durationSec: 0.3,
            type: 'triangle',
            gain: 0.052,
          },
          {
            startHz: 1940 * pitchVar,
            endHz: 1765 * pitchVar,
            durationSec: 0.28,
            type: 'sine',
            gain: 0.042,
          },
          {
            startHz: 2890 * pitchVar,
            endHz: 2590 * pitchVar,
            durationSec: 0.2,
            type: 'sine',
            gain: 0.028,
          },
        ],
        bodyThud: {
          startHz: 185 * pitchVar,
          endHz: 42,
          durationSec: 0.18,
          type: 'sawtooth',
          gain: 0.088,
        },
        noiseTransient: {
          filterHz: 2650 * pitchVar,
          q: 1.4,
          durationSec: 0.12,
          gain: 0.065,
          filterType: 'bandpass',
        },
        secondaryNoise: {
          filterHz: 3800 * pitchVar,
          q: 1.2,
          durationSec: 0.09,
          gain: 0.04,
          filterType: 'highpass',
          delaySec: 0.03,
        },
      };

    case 'stoneHit':
      return {
        kind,
        partials: [
          {
            startHz: 410 * pitchVar,
            endHz: 215 * pitchVar,
            durationSec: 0.13,
            type: 'triangle',
            gain: 0.055,
          },
          {
            startHz: 710 * pitchVar,
            endHz: 445 * pitchVar,
            durationSec: 0.11,
            type: 'sine',
            gain: 0.032,
          },
        ],
        bodyThud: {
          startHz: 118 * pitchVar,
          endHz: 45,
          durationSec: 0.145,
          type: 'square',
          gain: 0.085,
        },
        noiseTransient: {
          filterHz: 1360 * pitchVar,
          q: 1.45,
          durationSec: 0.1,
          gain: 0.055,
          filterType: 'bandpass',
        },
      };

    case 'fleshHit':
      return {
        kind,
        partials: [
          {
            startHz: 290 * pitchVar,
            endHz: 110 * pitchVar,
            durationSec: 0.085,
            type: 'triangle',
            gain: 0.042,
          },
        ],
        bodyThud: {
          startHz: 152 * pitchVar,
          endHz: 52,
          durationSec: 0.135,
          type: 'square',
          gain: 0.08,
        },
        noiseTransient: {
          filterHz: 740 * pitchVar,
          q: 1.1,
          durationSec: 0.1,
          gain: 0.052,
          filterType: 'bandpass',
        },
        secondaryNoise: {
          filterHz: 2100 * pitchVar,
          q: 1.3,
          durationSec: 0.05,
          gain: 0.025,
          filterType: 'highpass',
          delaySec: 0.015,
        },
      };

    case 'heavySlash':
      return {
        kind,
        partials: [
          {
            startHz: 265 * pitchVar * comboLift,
            endHz: 72 * pitchVar,
            durationSec: 0.185,
            type: 'sawtooth',
            gain: 0.074,
          },
          {
            startHz: 610 * pitchVar * comboLift,
            endHz: 335 * pitchVar,
            durationSec: 0.14,
            type: 'triangle',
            gain: 0.032,
          },
        ],
        bodyThud: null,
        noiseTransient: {
          filterHz: 940 * pitchVar,
          q: 1.15,
          durationSec: 0.16,
          gain: 0.056,
          filterType: 'bandpass',
        },
        secondaryNoise: {
          filterHz: 2150 * pitchVar,
          q: 1.4,
          durationSec: 0.11,
          gain: 0.026,
          filterType: 'highpass',
          delaySec: 0.022,
        },
      };

    case 'slash':
    default:
      return {
        kind: 'slash',
        partials: [
          {
            startHz: 350 * pitchVar * comboLift,
            endHz: 122 * pitchVar,
            durationSec: 0.15,
            type: 'sawtooth',
            gain: 0.064,
          },
          {
            startHz: 780 * pitchVar * comboLift,
            endHz: 460 * pitchVar,
            durationSec: 0.1,
            type: 'sine',
            gain: 0.02,
          },
        ],
        bodyThud: null,
        noiseTransient: {
          filterHz: 1560 * pitchVar * comboLift,
          q: 1.25,
          durationSec: 0.13,
          gain: 0.048,
          filterType: 'bandpass',
        },
      };
  }
}


