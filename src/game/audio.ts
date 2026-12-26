// Procedural Web Audio sound effects, dynamic ambient/battle music & Web Speech character voice system
import {
  AUDIO_MIX_STORAGE_KEY,
  DEFAULT_AUDIO_MIX,
  clampAudioMix,
  getMusicTrackProfile,
  getWeatherLoopDuckMultiplier,
  resolveFootstepAudioProfile,
  resolveSwordClashAudioProfile,
  resolveWeatherAudioProfile,
  type AudioMixSettings,
  type FootstepAudioOptions,
  type MusicTrackId,
  type SfxNoiseSpec,
  type SfxToneSpec,
  type SwordClashAudioOptions,
  type SwordClashKind,
  type TerrainSurface,
  type WeatherAudioMode,
} from './audioDirector';
import type { BiomeId, WeatherKind, WeatherStateHud } from './types';

export type {
  AudioMixSettings,
  FootstepAudioOptions,
  SwordClashAudioOptions,
  SwordClashKind,
  TerrainSurface,
};

export interface WeatherMixSnapshot {
  kind: WeatherKind;
  mode: WeatherAudioMode;
  duckMultiplier: number;
  windGain: number;
  rainGain: number;
  blizzardGain: number;
  thunderEnabled: boolean;
}

const COMBAT_MELODY = [0, 2, 4, 3, 5, 4, 2, 1, 0, 4, 6, 5, 7, 5, 4, 2] as const;
const JUNGLE_MELODY = [0, 2, 4, 5, 4, 2, 3, 1, 2, 4, 6, 5, 4, 2, 0, -1] as const;
const CAVE_MELODY = [0, -1, 3, -1, 4, -1, 1, -1, 5, -1, 2, -1, 0, -1, -1, -1] as const;
const OVERWORLD_MELODY = [0, -1, 2, 4, -1, 3, 2, -1, 1, 2, 4, -1, 5, 4, 2, -1] as const;
const INTERIOR_MELODY = [0, 2, 4, -1, 3, 2, 0, -1, 1, 3, 5, -1, 4, 2, 1, -1] as const;

class GameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private loopNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private voiceMuted = false;
  private audioMix: AudioMixSettings = GameAudio.loadSavedMix();

  // Dynamic Procedural Music & Ambience Engine
  private activeTrack: MusicTrackId = 'overworld';
  private activeBiome: BiomeId = 'village';
  private musicPaused = false;
  private musicMasterGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private sfxMasterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private ambientNoiseGain: GainNode | null = null;
  private ambientNoiseFilter: BiquadFilterNode | null = null;
  private ambientNoiseSrc: AudioBufferSourceNode | null = null;

  private static loadSavedMix(): AudioMixSettings {
    if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_MIX };
    try {
      const raw = window.localStorage.getItem(AUDIO_MIX_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_AUDIO_MIX };
      const parsed = JSON.parse(raw) as Partial<AudioMixSettings>;
      return clampAudioMix(parsed, DEFAULT_AUDIO_MIX);
    } catch {
      return { ...DEFAULT_AUDIO_MIX };
    }
  }
  private sequencerTimer: number | null = null;
  private sequencerIntervalMs = 0;
  private stepIndex = 0;

  // Dynamic Procedural Weather Ambience (wind, rain, thunderstorm, blizzard)
  private rainNoiseBuffer: AudioBuffer | null = null;
  private activeWeatherKind: WeatherKind = 'clear';
  private activeWeatherIntensity = 0.6;
  private activeWeatherSheltered = false;
  private activeWeatherUnderwater = false;
  private weatherMasterGain: GainNode | null = null;
  private weatherWindSrc: AudioBufferSourceNode | null = null;
  private weatherWindFilter: BiquadFilterNode | null = null;
  private weatherWindGain: GainNode | null = null;
  private weatherWindLfo: OscillatorNode | null = null;
  private weatherWindLfoGain: GainNode | null = null;
  private weatherRainSrc: AudioBufferSourceNode | null = null;
  private weatherRainFilter: BiquadFilterNode | null = null;
  private weatherRainGain: GainNode | null = null;
  private weatherBlizzardSrc: AudioBufferSourceNode | null = null;
  private weatherBlizzardFilter: BiquadFilterNode | null = null;
  private weatherBlizzardGain: GainNode | null = null;
  private weatherBlizzardLfo: OscillatorNode | null = null;
  private weatherBlizzardLfoGain: GainNode | null = null;
  private thunderTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    if (this.ctx && !this.musicMasterGain) {
      this.initMusicGraph(this.ctx);
    }
    return this.ctx;
  }

  public unlockFromGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
    this.applyMusicParameters(true);
    this.applyWeatherParameters(true);
    this.ensureSequencerRunning();
    this.syncThunderScheduler();
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private ensureLoopNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.loopNoiseBuffer && this.loopNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.loopNoiseBuffer;
    }
    // 2-second pink-ish noise buffer with circular crossfade tail for seamless ambient loops
    const len = Math.floor(ctx.sampleRate * 2.0);
    const fadeLen = Math.min(Math.floor(ctx.sampleRate * 0.045), Math.floor(len / 8));
    const raw = new Float32Array(len + fadeLen);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      raw[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.04) * 1.4));
    }
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    this.writeSeamlessLoop(buf.getChannelData(0), raw, fadeLen);
    this.loopNoiseBuffer = buf;
    return buf;
  }

  private ensureRainNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.rainNoiseBuffer && this.rainNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.rainNoiseBuffer;
    }
    // 2.5-second white noise buffer with circular crossfade tail for click-free rain loops
    const len = Math.floor(ctx.sampleRate * 2.5);
    const fadeLen = Math.min(Math.floor(ctx.sampleRate * 0.045), Math.floor(len / 8));
    const raw = new Float32Array(len + fadeLen);
    for (let i = 0; i < raw.length; i++) {
      raw[i] = Math.random() * 2 - 1;
    }
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    this.writeSeamlessLoop(buf.getChannelData(0), raw, fadeLen);
    this.rainNoiseBuffer = buf;
    return buf;
  }

  private writeSeamlessLoop(dest: Float32Array, raw: Float32Array, fadeLen: number): void {
    const len = dest.length;
    dest.set(raw.subarray(0, len));
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      const gainIn = Math.sin(t * Math.PI * 0.5);
      const gainOut = Math.cos(t * Math.PI * 0.5);
      dest[i] = raw[i] * gainIn + raw[len + i] * gainOut;
    }
  }

  private initMusicGraph(ctx: AudioContext): void {
    if (this.musicMasterGain) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.muted || this.musicPaused ? 0.0001 : 1.0, now);
    master.connect(ctx.destination);
    this.musicMasterGain = master;

    // Independent Music bus (drone, biome ambient air, sequencer tones & percussion)
    const musicBus = ctx.createGain();
    musicBus.gain.setValueAtTime(Math.max(0.0001, this.audioMix.music), now);
    musicBus.connect(master);
    this.musicBusGain = musicBus;

    // Independent SFX bus (separate from musicPaused so UI clicks still work in menus)
    const sfxBus = ctx.createGain();
    sfxBus.gain.setValueAtTime(this.muted ? 0.0001 : Math.max(0.0001, this.audioMix.sfx), now);
    sfxBus.connect(ctx.destination);
    this.sfxMasterGain = sfxBus;

    // Harmonic drone bed (two gently detuned oscillators through warm lowpass filter)
    const dFilter = ctx.createBiquadFilter();
    dFilter.type = 'lowpass';
    dFilter.frequency.setValueAtTime(300, now);
    dFilter.Q.setValueAtTime(0.8, now);

    const dGain = ctx.createGain();
    dGain.gain.setValueAtTime(0.0001, now);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(98, now);
    oscB.frequency.setValueAtTime(147, now);

    oscA.connect(dFilter);
    oscB.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(musicBus);

    oscA.start(now);
    oscB.start(now);

    this.droneFilter = dFilter;
    this.droneGain = dGain;
    this.droneOscA = oscA;
    this.droneOscB = oscB;

    // Continuous ambient air bed (rainforest rustle / cavern rumble / mountain breeze)
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.ensureLoopNoiseBuffer(ctx);
    nSrc.loop = true;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(520, now);
    nFilter.Q.setValueAtTime(1.1, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);

    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(musicBus);
    nSrc.start(now);

    this.ambientNoiseSrc = nSrc;
    this.ambientNoiseFilter = nFilter;
    this.ambientNoiseGain = nGain;

    // Dedicated weather mix bus feeding master so combat/interior ducking preserves loop ratios
    const weatherBus = ctx.createGain();
    weatherBus.gain.setValueAtTime(
      Math.max(0.0001, getWeatherLoopDuckMultiplier(this.activeTrack) * this.audioMix.weather),
      now,
    );
    weatherBus.connect(master);
    this.weatherMasterGain = weatherBus;

    // Continuous weather wind bed with slow gust LFO
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.ensureLoopNoiseBuffer(ctx);
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, now);
    windFilter.Q.setValueAtTime(1.0, now);

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.setValueAtTime(0.16, now);
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.setValueAtTime(0, now);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(weatherBus);
    windSrc.start(now);
    windLfo.start(now);

    this.weatherWindSrc = windSrc;
    this.weatherWindFilter = windFilter;
    this.weatherWindGain = windGain;
    this.weatherWindLfo = windLfo;
    this.weatherWindLfoGain = windLfoGain;

    // Continuous rain bed (filtered white noise)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.ensureRainNoiseBuffer(ctx);
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1950, now);
    rainFilter.Q.setValueAtTime(0.58, now);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0001, now);

    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(weatherBus);
    rainSrc.start(now);

    this.weatherRainSrc = rainSrc;
    this.weatherRainFilter = rainFilter;
    this.weatherRainGain = rainGain;

    // Continuous blizzard icy howl bed (resonant bandpass with sweeping LFO)
    const blizSrc = ctx.createBufferSource();
    blizSrc.buffer = this.ensureLoopNoiseBuffer(ctx);
    blizSrc.loop = true;

    const blizFilter = ctx.createBiquadFilter();
    blizFilter.type = 'bandpass';
    blizFilter.frequency.setValueAtTime(720, now);
    blizFilter.Q.setValueAtTime(4.2, now);

    const blizLfo = ctx.createOscillator();
    blizLfo.type = 'sine';
    blizLfo.frequency.setValueAtTime(0.22, now);
    const blizLfoGain = ctx.createGain();
    blizLfoGain.gain.setValueAtTime(0, now);
    blizLfo.connect(blizLfoGain);
    blizLfoGain.connect(blizFilter.frequency);

    const blizGain = ctx.createGain();
    blizGain.gain.setValueAtTime(0.0001, now);

    blizSrc.connect(blizFilter);
    blizFilter.connect(blizGain);
    blizGain.connect(weatherBus);
    blizSrc.start(now);
    blizLfo.start(now);

    this.weatherBlizzardSrc = blizSrc;
    this.weatherBlizzardFilter = blizFilter;
    this.weatherBlizzardGain = blizGain;
    this.weatherBlizzardLfo = blizLfo;
    this.weatherBlizzardLfoGain = blizLfoGain;

    this.applyMusicParameters(true);
    this.applyWeatherParameters(true);
    this.ensureSequencerRunning();
    this.syncThunderScheduler();
  }

  public getActiveTrack(): MusicTrackId {
    return this.activeTrack;
  }

  public setMusicState(track: MusicTrackId, biome: BiomeId): void {
    const changed = this.activeTrack !== track || this.activeBiome !== biome;
    this.activeTrack = track;
    this.activeBiome = biome;
    if (typeof document !== 'undefined') {
      document.body.dataset.audioTrack = track;
    }
    if (!changed) return;
    if (track === 'combat') {
      this.stepIndex = 0;
    }
    if (this.ctx && this.musicMasterGain) {
      this.applyMusicParameters(false);
      this.ensureSequencerRunning();
    }
  }

  public getActiveWeatherAudio(): WeatherKind {
    return this.activeWeatherKind;
  }

  public getWeatherMixSnapshot(): WeatherMixSnapshot {
    const profile = resolveWeatherAudioProfile(this.activeWeatherKind, this.activeWeatherIntensity, {
      sheltered: this.activeWeatherSheltered,
      underwater: this.activeWeatherUnderwater,
    });
    const duckMultiplier = getWeatherLoopDuckMultiplier(this.activeTrack);
    return {
      kind: this.activeWeatherKind,
      mode: profile.mode,
      duckMultiplier,
      windGain: profile.windGain * duckMultiplier,
      rainGain: profile.rainGain * duckMultiplier,
      blizzardGain: profile.blizzardGain * duckMultiplier,
      thunderEnabled: profile.thunderEnabled,
    };
  }

  public syncWeatherFromHud(
    weather: Pick<WeatherStateHud, 'kind' | 'intensity'>,
    opts?: { sheltered?: boolean; underwater?: boolean },
  ): void {
    this.setWeatherState(weather.kind, {
      intensity: weather.intensity,
      sheltered: opts?.sheltered,
      underwater: opts?.underwater,
    });
  }

  public setWeatherState(
    kind: WeatherKind,
    opts?: { intensity?: number; sheltered?: boolean; underwater?: boolean },
  ): void {
    const nextIntensity =
      opts?.intensity !== undefined && Number.isFinite(opts.intensity)
        ? Math.max(0.35, Math.min(1.3, opts.intensity))
        : this.activeWeatherIntensity;
    const nextSheltered = opts?.sheltered ?? this.activeWeatherSheltered;
    const nextUnderwater = opts?.underwater ?? this.activeWeatherUnderwater;

    const changed =
      this.activeWeatherKind !== kind ||
      Math.abs(this.activeWeatherIntensity - nextIntensity) > 0.04 ||
      this.activeWeatherSheltered !== nextSheltered ||
      this.activeWeatherUnderwater !== nextUnderwater;

    this.activeWeatherKind = kind;
    this.activeWeatherIntensity = nextIntensity;
    this.activeWeatherSheltered = nextSheltered;
    this.activeWeatherUnderwater = nextUnderwater;

    const profile = resolveWeatherAudioProfile(kind, nextIntensity, {
      sheltered: nextSheltered,
      underwater: nextUnderwater,
    });
    if (typeof document !== 'undefined') {
      document.body.dataset.audioWeather = profile.mode;
    }
    if (!changed) return;
    if (this.ctx && this.musicMasterGain) {
      this.applyWeatherParameters(false);
      this.syncThunderScheduler();
    }
  }

  public setMusicPaused(paused: boolean): void {
    if (this.musicPaused === paused) return;
    this.musicPaused = paused;
    if (this.ctx && this.musicMasterGain) {
      const target = this.muted || this.musicPaused ? 0.0001 : 1.0;
      this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
    }
    this.syncThunderScheduler();
  }

  public getAudioMix(): AudioMixSettings {
    return { ...this.audioMix };
  }

  public setAudioMix(partial: Partial<AudioMixSettings>): AudioMixSettings {
    this.audioMix = clampAudioMix(partial, this.audioMix);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUDIO_MIX_STORAGE_KEY, JSON.stringify(this.audioMix));
      } catch {
        // ignore storage quota errors
      }
    }
    if (this.audioMix.voice <= 0.01) {
      this.stopSpeaking();
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.musicBusGain) {
        this.musicBusGain.gain.setTargetAtTime(Math.max(0.0001, this.audioMix.music), now, 0.06);
      }
      if (this.weatherMasterGain) {
        this.weatherMasterGain.gain.setTargetAtTime(
          Math.max(0.0001, getWeatherLoopDuckMultiplier(this.activeTrack) * this.audioMix.weather),
          now,
          0.08,
        );
      }
      if (this.sfxMasterGain) {
        this.sfxMasterGain.gain.setTargetAtTime(
          this.muted ? 0.0001 : Math.max(0.0001, this.audioMix.sfx),
          now,
          0.05,
        );
      }
    }
    return this.getAudioMix();
  }

  public resetAudioMix(): AudioMixSettings {
    return this.setAudioMix(DEFAULT_AUDIO_MIX);
  }

  private applyWeatherParameters(immediate: boolean): void {
    const ctx = this.ctx;
    if (
      !ctx ||
      !this.weatherWindGain ||
      !this.weatherWindFilter ||
      !this.weatherWindLfo ||
      !this.weatherWindLfoGain ||
      !this.weatherRainGain ||
      !this.weatherRainFilter ||
      !this.weatherBlizzardGain ||
      !this.weatherBlizzardFilter ||
      !this.weatherBlizzardLfo ||
      !this.weatherBlizzardLfoGain
    ) {
      return;
    }

    const profile = resolveWeatherAudioProfile(this.activeWeatherKind, this.activeWeatherIntensity, {
      sheltered: this.activeWeatherSheltered,
      underwater: this.activeWeatherUnderwater,
    });
    if (typeof document !== 'undefined') {
      document.body.dataset.audioWeather = profile.mode;
    }
    const now = ctx.currentTime;
    const tau = immediate ? 0.05 : 0.55;

    if (this.weatherMasterGain) {
      this.weatherMasterGain.gain.setTargetAtTime(
        Math.max(0.0001, getWeatherLoopDuckMultiplier(this.activeTrack) * this.audioMix.weather),
        now,
        tau,
      );
    }

    this.weatherWindFilter.frequency.setTargetAtTime(profile.windFreqHz, now, tau);
    this.weatherWindFilter.Q.setTargetAtTime(profile.windQ, now, tau);
    this.weatherWindLfo.frequency.setTargetAtTime(profile.windLfoHz, now, tau);
    this.weatherWindLfoGain.gain.setTargetAtTime(profile.windLfoDepthHz, now, tau);
    this.weatherWindGain.gain.setTargetAtTime(Math.max(0.0001, profile.windGain), now, tau);

    this.weatherRainFilter.frequency.setTargetAtTime(profile.rainFreqHz, now, tau);
    this.weatherRainFilter.Q.setTargetAtTime(profile.rainQ, now, tau);
    this.weatherRainGain.gain.setTargetAtTime(Math.max(0.0001, profile.rainGain), now, tau);

    this.weatherBlizzardFilter.frequency.setTargetAtTime(profile.blizzardFreqHz, now, tau);
    this.weatherBlizzardFilter.Q.setTargetAtTime(profile.blizzardQ, now, tau);
    this.weatherBlizzardLfo.frequency.setTargetAtTime(profile.blizzardLfoHz, now, tau);
    this.weatherBlizzardLfoGain.gain.setTargetAtTime(profile.blizzardLfoDepthHz, now, tau);
    this.weatherBlizzardGain.gain.setTargetAtTime(Math.max(0.0001, profile.blizzardGain), now, tau);
  }

  private clearThunderTimer(): void {
    if (this.thunderTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.thunderTimer);
      this.thunderTimer = null;
    }
  }

  private syncThunderScheduler(): void {
    if (typeof window === 'undefined') return;
    const profile = resolveWeatherAudioProfile(this.activeWeatherKind, this.activeWeatherIntensity, {
      sheltered: this.activeWeatherSheltered,
      underwater: this.activeWeatherUnderwater,
    });
    if (!profile.thunderEnabled || this.muted || this.musicPaused || !this.ctx) {
      this.clearThunderTimer();
      return;
    }
    if (this.thunderTimer !== null) return;
    const delayMs = 5200 + Math.random() * 6200;
    this.thunderTimer = window.setTimeout(() => {
      this.thunderTimer = null;
      this.playDistantThunder();
      this.syncThunderScheduler();
    }, delayMs);
  }

  private playDistantThunder(): void {
    const ctx = this.ctx;
    const dest = this.weatherMasterGain ?? this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running' || this.muted || this.musicPaused) return;
    const profile = resolveWeatherAudioProfile(this.activeWeatherKind, this.activeWeatherIntensity, {
      sheltered: this.activeWeatherSheltered,
      underwater: this.activeWeatherUnderwater,
    });
    if (!profile.thunderEnabled || profile.thunderGainScale <= 0) return;

    const now = ctx.currentTime;
    const scale = profile.thunderGainScale;
    const duration = 2.0 + Math.random() * 1.1;

    // Low rolling thunder noise
    const src = ctx.createBufferSource();
    src.buffer = this.ensureLoopNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160 + Math.random() * 55, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11 * scale, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.055 * scale, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.05);

    // Subtle sub-bass rumble swell
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + duration * 0.8);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.045 * scale, now + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.85);
    sub.connect(subGain);
    subGain.connect(dest);
    sub.start(now);
    sub.stop(now + duration);
  }

  private applyMusicParameters(immediate: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.droneGain || !this.droneFilter || !this.droneOscA || !this.droneOscB) return;
    if (!this.ambientNoiseGain || !this.ambientNoiseFilter || !this.musicMasterGain) return;

    const profile = getMusicTrackProfile(this.activeTrack, this.activeBiome);
    const now = ctx.currentTime;
    const tau = immediate ? 0.04 : 0.42;

    this.musicMasterGain.gain.setTargetAtTime(
      this.muted || this.musicPaused ? 0.0001 : 1.0,
      now,
      0.12,
    );
    if (this.musicBusGain) {
      this.musicBusGain.gain.setTargetAtTime(Math.max(0.0001, this.audioMix.music), now, 0.12);
    }

    this.droneOscA.type = profile.droneType;
    this.droneOscA.frequency.setTargetAtTime(profile.droneFreq, now, tau);
    this.droneOscB.frequency.setTargetAtTime(profile.droneFreq * profile.droneHarmonicRatio, now, tau);
    this.droneFilter.frequency.setTargetAtTime(profile.droneFilterHz, now, tau);
    this.droneGain.gain.setTargetAtTime(profile.droneGain, now, tau);

    this.ambientNoiseFilter.type = profile.noiseMode === 'cavernSub' ? 'lowpass' : 'bandpass';
    this.ambientNoiseFilter.frequency.setTargetAtTime(profile.noiseFreqHz, now, tau);
    this.ambientNoiseGain.gain.setTargetAtTime(profile.noiseGain, now, tau);

    if (this.weatherMasterGain) {
      this.weatherMasterGain.gain.setTargetAtTime(
        Math.max(0.0001, getWeatherLoopDuckMultiplier(this.activeTrack) * this.audioMix.weather),
        now,
        tau,
      );
    }
  }

  private ensureSequencerRunning(): void {
    if (typeof window === 'undefined' || this.muted) return;
    const profile = getMusicTrackProfile(this.activeTrack, this.activeBiome);
    if (this.sequencerTimer !== null && this.sequencerIntervalMs === profile.stepMs) {
      return;
    }
    if (this.sequencerTimer !== null) {
      window.clearInterval(this.sequencerTimer);
      this.sequencerTimer = null;
    }
    this.sequencerIntervalMs = profile.stepMs;
    this.sequencerTimer = window.setInterval(() => {
      this.scheduleMusicStep();
    }, profile.stepMs);
  }

  private playMusicTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0,
    attackSec = 0.014,
    filterHz?: number,
  ): void {
    const ctx = this.ctx;
    const dest = this.musicBusGain ?? this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running' || this.muted || this.musicPaused) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterHz) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterHz, now);
      osc.connect(f);
      f.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playMusicNoise(
    filterFreq: number,
    q: number,
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType = 'bandpass',
    delaySec = 0,
  ): void {
    const ctx = this.ctx;
    const dest = this.musicBusGain ?? this.musicMasterGain;
    if (!ctx || !dest || ctx.state !== 'running' || this.muted || this.musicPaused) return;

    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private scheduleMusicStep(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.musicPaused) return;

    const profile = getMusicTrackProfile(this.activeTrack, this.activeBiome);
    const step = this.stepIndex % 16;
    this.stepIndex = (this.stepIndex + 1) % 64;

    if (profile.track === 'combat') {
      // Driving battle percussion + bass pulse + Phrygian combat lead
      if (step % 4 === 0) {
        this.playMusicTone(118, 38, 0.17, 'sine', 0.095, 0, 0.006);
        this.playMusicNoise(320, 1.0, 0.07, 0.02, 'lowpass');
      } else if (step % 4 === 2) {
        this.playMusicTone(185, 88, 0.12, 'triangle', 0.045, 0, 0.006);
        this.playMusicNoise(1250, 1.3, 0.11, 0.032, 'bandpass');
      } else if (step % 2 === 1) {
        this.playMusicNoise(3900, 1.6, 0.045, 0.013, 'highpass');
      }

      if (step % 2 === 0) {
        const bass = profile.bassFreqs[(step / 2) % profile.bassFreqs.length];
        this.playMusicTone(bass, bass * 0.99, 0.24, 'sawtooth', 0.032, 0, 0.01, 380);
      }

      const noteIdx = COMBAT_MELODY[step];
      if (noteIdx >= 0) {
        const freq = profile.scaleFreqs[noteIdx % profile.scaleFreqs.length];
        const accent = step % 4 === 0 ? 0.036 : 0.024;
        this.playMusicTone(freq, freq * 0.996, 0.28, 'sawtooth', accent, 0, 0.015, 1350);
      }
      return;
    }

    if (profile.track === 'cave') {
      // Subterranean water-drip echoes & hollow crystal chimes
      if (step % 4 === 0) {
        const bass = profile.bassFreqs[(step / 4) % profile.bassFreqs.length];
        this.playMusicTone(bass, bass * 0.98, 1.2, 'sine', 0.028, 0, 0.14);
      }
      const noteIdx = CAVE_MELODY[step];
      if (noteIdx >= 0) {
        const freq = profile.scaleFreqs[noteIdx % profile.scaleFreqs.length];
        // Primary cavern chime + two fading tunnel echoes
        this.playMusicTone(freq, freq * 1.002, 0.55, 'sine', 0.018, 0, 0.02);
        this.playMusicTone(freq, freq, 0.48, 'sine', 0.009, 0.24, 0.02);
        this.playMusicTone(freq, freq, 0.42, 'sine', 0.004, 0.48, 0.02);
      }
      if (step === 3 || step === 11 || step === 14) {
        const dripBase = 920 + ((this.stepIndex * 137) % 520);
        this.playMusicTone(dripBase, dripBase * 1.55, 0.075, 'sine', 0.014, 0, 0.005);
        this.playMusicTone(dripBase, dripBase * 1.5, 0.07, 'sine', 0.006, 0.21, 0.005);
      }
      return;
    }

    if (profile.track === 'jungle') {
      // Tropical wooden marimba pulse, warm hand-drum tap & airy rainforest flute/chirps
      if (step % 4 === 0) {
        const bass = profile.bassFreqs[(step / 4) % profile.bassFreqs.length];
        this.playMusicTone(bass, bass * 0.86, 0.22, 'sine', 0.032, 0, 0.008);
      }
      if (step === 6 || step === 14) {
        this.playMusicTone(165, 118, 0.09, 'triangle', 0.018, 0, 0.006);
      }
      const noteIdx = JUNGLE_MELODY[step];
      if (noteIdx >= 0) {
        const freq = profile.scaleFreqs[noteIdx % profile.scaleFreqs.length];
        // Wooden marimba pluck + subtle octave harmonic
        this.playMusicTone(freq, freq * 0.995, 0.24, 'triangle', 0.022, 0, 0.008, 1600);
        if (step % 8 === 0) {
          // Soft bamboo pan-flute sustain
          this.playMusicTone(freq * 1.5, freq * 1.51, 0.65, 'sine', 0.013, 0.03, 0.09);
        }
      }
      if (step === 5 || step === 13) {
        const chirpFreq = 1850 + ((this.stepIndex * 97) % 450);
        this.playMusicTone(chirpFreq, chirpFreq * 1.35, 0.065, 'sine', 0.008, 0, 0.008);
        this.playMusicTone(chirpFreq * 1.25, chirpFreq * 0.95, 0.07, 'sine', 0.007, 0.08, 0.008);
      }
      return;
    }

    // Overworld & Interior pastoral folk harp / warm lute
    const pattern = profile.track === 'interior' ? INTERIOR_MELODY : OVERWORLD_MELODY;
    if (step % 4 === 0) {
      const bass = profile.bassFreqs[(step / 4) % profile.bassFreqs.length];
      this.playMusicTone(bass, bass, 0.72, 'triangle', 0.018, 0, 0.04, 420);
    }
    const noteIdx = pattern[step];
    if (noteIdx >= 0) {
      const freq = profile.scaleFreqs[noteIdx % profile.scaleFreqs.length];
      this.playMusicTone(freq, freq, 0.46, 'sine', 0.016, 0, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.voiceMuted = this.muted;
    if (this.muted) {
      this.stopSpeaking();
      this.clearThunderTimer();
      if (this.sequencerTimer !== null && typeof window !== 'undefined') {
        window.clearInterval(this.sequencerTimer);
        this.sequencerTimer = null;
      }
      if (this.ctx && this.musicMasterGain) {
        this.musicMasterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      if (this.ctx && this.sfxMasterGain) {
        this.sfxMasterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
    } else {
      const ctx = this.ensureContext();
      if (ctx) {
        this.applyMusicParameters(false);
        this.applyWeatherParameters(false);
        if (this.sfxMasterGain) {
          this.sfxMasterGain.gain.setTargetAtTime(Math.max(0.0001, this.audioMix.sfx), ctx.currentTime, 0.05);
        }
        this.ensureSequencerRunning();
        this.syncThunderScheduler();
      }
    }
    return this.muted;
  }

  public dispose(): void {
    this.stopSpeaking();
    this.clearThunderTimer();
    if (this.sequencerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.sequencerTimer);
      this.sequencerTimer = null;
    }
    if (this.ctx) {
      try {
        this.droneOscA?.stop();
        this.droneOscB?.stop();
        this.ambientNoiseSrc?.stop();
        this.weatherWindSrc?.stop();
        this.weatherWindLfo?.stop();
        this.weatherRainSrc?.stop();
        this.weatherBlizzardSrc?.stop();
        this.weatherBlizzardLfo?.stop();
      } catch {
        // ignore oscillator stop errors
      }
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.musicMasterGain = null;
    this.musicBusGain = null;
    this.sfxMasterGain = null;
    this.droneGain = null;
    this.droneFilter = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.ambientNoiseGain = null;
    this.ambientNoiseFilter = null;
    this.ambientNoiseSrc = null;
    this.rainNoiseBuffer = null;
    this.weatherMasterGain = null;
    this.weatherWindSrc = null;
    this.weatherWindFilter = null;
    this.weatherWindGain = null;
    this.weatherWindLfo = null;
    this.weatherWindLfoGain = null;
    this.weatherRainSrc = null;
    this.weatherRainFilter = null;
    this.weatherRainGain = null;
    this.weatherBlizzardSrc = null;
    this.weatherBlizzardFilter = null;
    this.weatherBlizzardGain = null;
    this.weatherBlizzardLfo = null;
    this.weatherBlizzardLfoGain = null;
  }

  public stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis errors
      }
    }
  }

  public speak(
    text: string,
    opts?: { pitch?: number; rate?: number; speakerId?: string; interrupt?: boolean },
  ): void {
    if (this.muted || this.voiceMuted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = text.replace(/["“”*]/g, '').trim();
    if (!clean) return;

    try {
      if (opts?.interrupt !== false) {
        window.speechSynthesis.cancel();
      }
      const utter = new SpeechSynthesisUtterance(clean);

      // Character-specific pitch & cadence
      const voiceProfiles: Record<string, { pitch: number; rate: number }> = {
        cherry: { pitch: 1.45, rate: 1.12 },
        moksh: { pitch: 1.08, rate: 1.02 },
        gama: { pitch: 0.72, rate: 0.94 },
        torin: { pitch: 0.78, rate: 0.92 },
        den: { pitch: 0.85, rate: 0.88 },
        helga: { pitch: 1.12, rate: 0.98 },
        mira: { pitch: 1.22, rate: 1.04 },
        garon: { pitch: 0.88, rate: 0.95 },
        bram: { pitch: 1.02, rate: 1.03 },
        vance: { pitch: 0.82, rate: 1.0 },
        lyra: { pitch: 1.2, rate: 1.06 },
        kael: { pitch: 0.92, rate: 0.96 },
        orin: { pitch: 0.86, rate: 0.9 },
        narrator: { pitch: 0.95, rate: 0.98 },
      };
      const prof = opts?.speakerId ? voiceProfiles[opts.speakerId] : undefined;
      utter.pitch = opts?.pitch ?? prof?.pitch ?? 1.0;
      utter.rate = opts?.rate ?? prof?.rate ?? 1.0;
      utter.volume = Math.max(0, Math.min(1, this.audioMix.voice * 0.85));
      if (this.audioMix.voice <= 0.01) return;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || this.audioMix.sfx <= 0.005) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxMasterGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playFilteredNoise(
    filterFreq: number,
    q: number,
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType = 'bandpass',
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || this.audioMix.sfx <= 0.005) return;
    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxMasterGain ?? ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playToneSpec(spec: SfxToneSpec): void {
    this.playTone(
      spec.startHz,
      spec.endHz,
      spec.durationSec,
      spec.type,
      spec.gain,
      spec.delaySec ?? 0,
    );
  }

  private playNoiseSpec(spec: SfxNoiseSpec): void {
    this.playFilteredNoise(
      spec.filterHz,
      spec.q,
      spec.durationSec,
      spec.gain,
      spec.filterType,
      spec.delaySec ?? 0,
    );
  }

  public playFootstep(surface: TerrainSurface, opts?: FootstepAudioOptions): void {
    const profile = resolveFootstepAudioProfile(surface, {
      ...opts,
      variation: opts?.variation ?? Math.random(),
    });
    if (profile.stepOsc) {
      this.playToneSpec(profile.stepOsc);
    }
    if (profile.subOsc) {
      this.playToneSpec(profile.subOsc);
    }
    this.playNoiseSpec(profile.noisePrimary);
    if (profile.noiseSecondary) {
      this.playNoiseSpec(profile.noiseSecondary);
    }
  }

  public playHoofbeat(): void {
    this.playTone(170, 82, 0.07, 'triangle', 0.055);
    this.playTone(145, 70, 0.07, 'triangle', 0.045, 0.09);
    this.playFilteredNoise(680, 1.4, 0.06, 0.028);
  }

  public playDoor(open: boolean): void {
    if (open) {
      this.playTone(190, 260, 0.14, 'sawtooth', 0.045);
      this.playTone(120, 75, 0.12, 'triangle', 0.06, 0.06);
      this.playFilteredNoise(420, 2.0, 0.15, 0.035);
    } else {
      this.playTone(165, 80, 0.12, 'triangle', 0.065);
      this.playFilteredNoise(320, 1.5, 0.1, 0.04);
    }
  }

  public playSwordClash(kind: SwordClashKind, opts?: SwordClashAudioOptions): void {
    const profile = resolveSwordClashAudioProfile(kind, {
      ...opts,
      variation: opts?.variation ?? Math.random(),
    });
    for (let i = 0; i < profile.partials.length; i++) {
      this.playToneSpec(profile.partials[i]);
    }
    if (profile.bodyThud) {
      this.playToneSpec(profile.bodyThud);
    }
    this.playNoiseSpec(profile.noiseTransient);
    if (profile.secondaryNoise) {
      this.playNoiseSpec(profile.secondaryNoise);
    }
  }

  public playSlash(isHeavy: boolean, opts?: SwordClashAudioOptions): void {
    this.playSwordClash(isHeavy ? 'heavySlash' : 'slash', opts);
  }

  public playHit(): void {
    this.playSwordClash('fleshHit');
  }

  public playChopWood(): void {
    this.playTone(185, 72, 0.11, 'triangle', 0.08);
    this.playFilteredNoise(500, 1.6, 0.09, 0.05);
  }

  public playMineRock(isCrystal = false): void {
    this.playTone(isCrystal ? 1120 : 620, isCrystal ? 1580 : 380, 0.16, 'sine', 0.075);
    this.playTone(220, 95, 0.08, 'square', 0.045);
  }

  public playGather(): void {
    this.playTone(520, 780, 0.15, 'sine', 0.06);
    this.playTone(780, 1040, 0.12, 'sine', 0.045, 0.06);
  }

  public playCraft(): void {
    this.playTone(880, 440, 0.18, 'triangle', 0.07);
    this.playTone(1320, 660, 0.2, 'sine', 0.055, 0.12);
    this.playTone(1760, 1180, 0.24, 'sine', 0.05, 0.24);
  }

  public playBuild(): void {
    this.playTone(140, 65, 0.14, 'triangle', 0.085);
    this.playTone(392, 523, 0.18, 'triangle', 0.06, 0.08);
    this.playTone(523, 659, 0.22, 'sine', 0.055, 0.16);
  }

  public playCoins(): void {
    this.playTone(1318, 1568, 0.1, 'sine', 0.06);
    this.playTone(1568, 2093, 0.16, 'sine', 0.055, 0.07);
  }

  public playHeal(): void {
    this.playTone(380, 640, 0.28, 'triangle', 0.07);
    this.playTone(523, 784, 0.25, 'sine', 0.05, 0.1);
  }

  public playSleep(): void {
    this.playTone(392, 440, 0.26, 'sine', 0.055, 0);
    this.playTone(494, 523, 0.26, 'sine', 0.055, 0.16);
    this.playTone(587, 659, 0.38, 'sine', 0.06, 0.32);
  }

  public playCook(): void {
    this.playFilteredNoise(2100, 1.1, 0.28, 0.045, 'highpass');
    this.playTone(587, 880, 0.18, 'sine', 0.055, 0.12);
  }

  public playPortal(): void {
    this.playTone(220, 580, 0.42, 'sine', 0.075);
    this.playTone(110, 290, 0.45, 'triangle', 0.06);
    this.playFilteredNoise(640, 2.2, 0.38, 0.045);
  }

  public playWhistle(): void {
    this.playTone(760, 1080, 0.24, 'sine', 0.06);
  }

  public playUiClick(): void {
    this.playTone(620, 740, 0.055, 'sine', 0.04);
  }

  public playCameraToggle(): void {
    this.playTone(440, 660, 0.07, 'triangle', 0.045);
  }

  public playEat(): void {
    this.playFilteredNoise(1100, 1.8, 0.09, 0.045, 'bandpass', 0);
    this.playFilteredNoise(950, 1.8, 0.09, 0.04, 'bandpass', 0.11);
    this.playTone(420, 620, 0.14, 'sine', 0.045, 0.16);
  }

  public playTame(): void {
    this.playTone(523, 659, 0.14, 'sine', 0.06, 0);
    this.playTone(659, 784, 0.14, 'sine', 0.06, 0.1);
    this.playTone(784, 1046, 0.24, 'triangle', 0.065, 0.2);
  }

  public playBite(): void {
    this.playTone(190, 68, 0.12, 'sawtooth', 0.07);
    this.playFilteredNoise(1400, 1.5, 0.08, 0.05, 'bandpass');
  }

  public playRoar(): void {
    this.playTone(145, 58, 0.34, 'sawtooth', 0.08);
    this.playFilteredNoise(420, 1.2, 0.32, 0.055, 'lowpass');
  }

  public playJump(mounted = false): void {
    this.playTone(mounted ? 140 : 185, mounted ? 260 : 340, 0.13, 'sine', 0.055);
    this.playFilteredNoise(mounted ? 520 : 900, 1.2, 0.1, 0.032, 'bandpass');
  }

  public playLand(surface: TerrainSurface): void {
    this.playFootstep(surface, { landing: true });
    this.playTone(105, 50, 0.09, 'triangle', 0.048);
  }

  public playCaveDiscover(): void {
    this.playTone(260, 130, 0.4, 'sine', 0.065, 0);
    this.playTone(390, 220, 0.45, 'triangle', 0.05, 0.12);
    this.playFilteredNoise(320, 1.4, 0.35, 0.04, 'lowpass');
  }

  public playAmbientCue(
    kind: 'wind' | 'forestBird' | 'seaGull' | 'oceanWave' | 'campfireCrackle' | 'nightCricket',
    gainScale = 1,
  ): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || this.musicPaused) return;
    const mix = Math.max(0, Math.min(1, this.audioMix.weather)) * Math.max(0, Math.min(1.2, gainScale));
    if (mix <= 0.02) return;

    if (kind === 'wind') {
      const f = 380 + Math.random() * 190;
      this.playMusicNoise(f, 1.35, 1.5, 0.015 * mix, 'bandpass', 0);
      this.playMusicNoise(f * 1.45, 1.8, 1.15, 0.008 * mix, 'bandpass', 0.32);
      return;
    }

    if (kind === 'forestBird') {
      const f = 1950 + Math.random() * 520;
      this.playMusicTone(f, f * 1.28, 0.07, 'sine', 0.012 * mix, 0, 0.008);
      this.playMusicTone(f * 1.18, f * 0.92, 0.08, 'sine', 0.01 * mix, 0.09, 0.008);
      if (Math.random() < 0.55) {
        this.playMusicTone(f * 1.32, f * 1.05, 0.09, 'sine', 0.009 * mix, 0.21, 0.008);
      }
      return;
    }

    if (kind === 'seaGull') {
      const f = 1280 + Math.random() * 240;
      this.playMusicTone(f, f * 1.16, 0.18, 'triangle', 0.009 * mix, 0, 0.03, 2100);
      this.playMusicTone(f * 1.14, f * 0.78, 0.26, 'triangle', 0.008 * mix, 0.16, 0.02, 1850);
      return;
    }

    if (kind === 'oceanWave') {
      this.playMusicNoise(420, 0.75, 1.35, 0.022 * mix, 'lowpass', 0);
      this.playMusicNoise(680, 0.9, 0.95, 0.012 * mix, 'bandpass', 0.28);
      return;
    }

    if (kind === 'campfireCrackle') {
      this.playMusicNoise(2400 + Math.random() * 1200, 2.8, 0.035, 0.016 * mix, 'bandpass', 0);
      if (Math.random() < 0.6) {
        this.playMusicNoise(1900 + Math.random() * 900, 3.2, 0.028, 0.012 * mix, 'bandpass', 0.09);
      }
      return;
    }

    if (kind === 'nightCricket') {
      const f = 3650 + Math.random() * 320;
      this.playMusicTone(f, f * 0.99, 0.045, 'sine', 0.0055 * mix, 0, 0.006);
      this.playMusicTone(f, f * 0.99, 0.045, 'sine', 0.005 * mix, 0.065, 0.006);
      this.playMusicTone(f, f * 0.99, 0.045, 'sine', 0.0045 * mix, 0.13, 0.006);
    }
  }
}

export const gameAudio = new GameAudio();
