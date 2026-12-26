import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AUDIO_MIX,
  clampAudioMix,
  getMusicTrackProfile,
  getWeatherLoopDuckMultiplier,
  resolveFootstepAudioProfile,
  resolveMusicTrack,
  resolveSwordClashAudioProfile,
  resolveWeatherAudioProfile,
  type SwordClashKind,
  type TerrainSurface,
} from './audioDirector';
import { DEFAULT_WORLD_SEED } from './worldNoise';
import { JUNGLE_POS, findNearestBiomeSpot, getBiomeAt, getBiomeLabel } from './worldData';
import { getCartographicCellColor } from './mapUtils';

test('resolveMusicTrack switches dynamically across cave, jungle, interior, overworld, and active combat', () => {
  assert.equal(
    resolveMusicTrack({
      locationMode: 'world',
      biome: 'meadow',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'overworld',
  );

  assert.equal(
    resolveMusicTrack({
      locationMode: 'world',
      biome: 'jungle',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'jungle',
  );

  assert.equal(
    resolveMusicTrack({
      locationMode: 'cave',
      biome: 'highland',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'cave',
  );

  assert.equal(
    resolveMusicTrack({
      locationMode: 'interior',
      biome: 'village',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'interior',
  );

  // Active combat overrides jungle and cave
  assert.equal(
    resolveMusicTrack({
      locationMode: 'world',
      biome: 'jungle',
      dungeonCleared: false,
      hasActiveThreat: true,
      combatHoldTimer: 0,
    }),
    'combat',
  );

  assert.equal(
    resolveMusicTrack({
      locationMode: 'cave',
      biome: 'highland',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 1.8,
    }),
    'combat',
  );

  // Uncleared dungeon triggers battle music; cleared dungeon returns to calm track
  assert.equal(
    resolveMusicTrack({
      locationMode: 'dungeon',
      biome: 'highland',
      dungeonCleared: false,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'combat',
  );
  assert.equal(
    resolveMusicTrack({
      locationMode: 'dungeon',
      biome: 'highland',
      dungeonCleared: true,
      hasActiveThreat: false,
      combatHoldTimer: 0,
    }),
    'overworld',
  );
});

test('getMusicTrackProfile defines distinct tempo, percussion, and drone parameters per track', () => {
  const combat = getMusicTrackProfile('combat', 'meadow');
  const cave = getMusicTrackProfile('cave', 'highland');
  const jungle = getMusicTrackProfile('jungle', 'jungle');
  const overworld = getMusicTrackProfile('overworld', 'meadow');

  assert.equal(combat.hasBattlePercussion, true);
  assert.ok(combat.bpm > jungle.bpm && jungle.bpm > cave.bpm);
  assert.equal(cave.noiseMode, 'cavernSub');
  assert.equal(jungle.noiseMode, 'jungleAir');
  assert.ok(overworld.scaleFreqs.length >= 6);
});

test('Whispering Emerald Jungle biome resolves cleanly via seeded climate noise and maps to emerald colors', () => {
  const spot = findNearestBiomeSpot('jungle', DEFAULT_WORLD_SEED, JUNGLE_POS.x, JUNGLE_POS.z);
  assert.equal(getBiomeAt(spot.x, spot.z, DEFAULT_WORLD_SEED), 'jungle');
  assert.equal(getBiomeLabel('jungle'), 'Whispering Emerald Jungle');
  assert.match(getCartographicCellColor(spot.x, spot.z, DEFAULT_WORLD_SEED), /^#[0-9a-f]{6}$/i);
});

test('resolveWeatherAudioProfile maps wind, rain, thunderstorm, and blizzard layers accurately', () => {
  const clear = resolveWeatherAudioProfile('clear', 0.5);
  const overcast = resolveWeatherAudioProfile('overcast', 0.5);
  const breeze = resolveWeatherAudioProfile('breeze', 0.6);
  const sandstorm = resolveWeatherAudioProfile('sandstorm', 0.8);
  const rain = resolveWeatherAudioProfile('rain', 0.7);
  const thunder = resolveWeatherAudioProfile('thunderstorm', 0.9);
  const snowfall = resolveWeatherAudioProfile('snowfall', 0.6);
  const blizzard = resolveWeatherAudioProfile('snowstorm', 1.0);

  assert.equal(clear.mode, 'clear');
  assert.equal(clear.windGain, 0);
  assert.equal(clear.rainGain, 0);
  assert.equal(clear.blizzardGain, 0);
  assert.equal(clear.thunderEnabled, false);

  assert.equal(overcast.mode, 'wind');
  assert.ok(overcast.windGain > 0 && breeze.windGain > overcast.windGain);
  assert.ok(sandstorm.windGain > breeze.windGain && sandstorm.rainGain === 0);

  assert.equal(rain.mode, 'rain');
  assert.ok(rain.rainGain > 0 && rain.windGain > 0 && rain.blizzardGain === 0);
  assert.equal(rain.thunderEnabled, false);

  assert.equal(thunder.mode, 'thunderstorm');
  assert.ok(thunder.rainGain > rain.rainGain && thunder.windGain > rain.windGain);
  assert.equal(thunder.thunderEnabled, true);
  assert.ok(thunder.thunderGainScale > 0);

  assert.equal(snowfall.mode, 'wind');
  assert.ok(snowfall.blizzardGain > 0 && snowfall.rainGain === 0);

  assert.equal(blizzard.mode, 'blizzard');
  assert.ok(blizzard.windGain > snowfall.windGain);
  assert.ok(blizzard.blizzardGain > snowfall.blizzardGain);
  assert.equal(blizzard.rainGain, 0);
  assert.equal(blizzard.thunderEnabled, false);
});

test('resolveWeatherAudioProfile scales with intensity, muffles when sheltered, and silences underwater', () => {
  const lightRain = resolveWeatherAudioProfile('rain', 0.35);
  const heavyRain = resolveWeatherAudioProfile('rain', 1.2);
  assert.ok(heavyRain.rainGain > lightRain.rainGain);

  const outerStorm = resolveWeatherAudioProfile('thunderstorm', 1.0);
  const shelteredStorm = resolveWeatherAudioProfile('thunderstorm', 1.0, { sheltered: true });
  assert.ok(shelteredStorm.rainGain < outerStorm.rainGain * 0.25);
  assert.ok(shelteredStorm.windGain < outerStorm.windGain * 0.25);
  assert.ok(shelteredStorm.rainFreqHz < outerStorm.rainFreqHz);
  assert.ok(shelteredStorm.thunderGainScale < outerStorm.thunderGainScale);

  const underwaterStorm = resolveWeatherAudioProfile('thunderstorm', 1.0, { underwater: true });
  assert.equal(underwaterStorm.windGain, 0);
  assert.equal(underwaterStorm.rainGain, 0);
  assert.equal(underwaterStorm.blizzardGain, 0);
  assert.equal(underwaterStorm.thunderEnabled, false);

  const shelteredBlizzard = resolveWeatherAudioProfile('snowstorm', 1.3, { sheltered: true });
  assert.ok(shelteredBlizzard.windLfoDepthHz <= shelteredBlizzard.windFreqHz * 0.55 + 1e-6);
  assert.ok(
    shelteredBlizzard.blizzardLfoDepthHz <= shelteredBlizzard.blizzardFreqHz * 0.48 + 1e-6,
  );

  assert.ok(getWeatherLoopDuckMultiplier('combat') < getWeatherLoopDuckMultiplier('overworld'));
  assert.ok(getWeatherLoopDuckMultiplier('interior') < getWeatherLoopDuckMultiplier('overworld'));
});

test('clampAudioMix validates independent Music, Weather, SFX, and Voice slider bounds', () => {
  const defaults = clampAudioMix(null);
  assert.deepEqual(defaults, DEFAULT_AUDIO_MIX);

  const clamped = clampAudioMix({
    music: 1.8,
    weather: -0.4,
    sfx: Number.NaN,
    voice: 0.35,
  });
  assert.equal(clamped.music, 1);
  assert.equal(clamped.weather, 0);
  assert.equal(clamped.sfx, DEFAULT_AUDIO_MIX.sfx);
  assert.equal(clamped.voice, 0.35);

  const partial = clampAudioMix({ weather: 0.2 }, clamped);
  assert.equal(partial.music, 1);
  assert.equal(partial.weather, 0.2);
  assert.equal(partial.sfx, DEFAULT_AUDIO_MIX.sfx);
  assert.equal(partial.voice, 0.35);
});

test('resolveFootstepAudioProfile differentiates all terrain surfaces, sprinting, landing, and pitch variation', () => {
  const surfaces: TerrainSurface[] = [
    'grass',
    'stone',
    'wood',
    'water',
    'shallowWater',
    'sand',
    'snow',
    'dirt',
    'mud',
    'leaves',
    'obsidian',
    'metal',
  ];

  for (const s of surfaces) {
    const walk = resolveFootstepAudioProfile(s, { sprinting: false, variation: 0.5 });
    const sprint = resolveFootstepAudioProfile(s, { sprinting: true, variation: 0.5 });
    const land = resolveFootstepAudioProfile(s, { landing: true, variation: 0.5 });

    assert.equal(walk.surface, s);
    assert.ok(Number.isFinite(walk.noisePrimary.filterHz) && walk.noisePrimary.filterHz > 100);
    assert.ok(sprint.noisePrimary.gain > walk.noisePrimary.gain);
    assert.ok(sprint.noisePrimary.durationSec < walk.noisePrimary.durationSec);
    assert.ok(land.noisePrimary.gain > sprint.noisePrimary.gain);
    assert.ok(land.stepOsc !== null, `landing on ${s} should always carry an impact tone`);
  }

  // Distinct acoustic signatures across materials
  const stone = resolveFootstepAudioProfile('stone', { variation: 0.5 });
  const mud = resolveFootstepAudioProfile('mud', { variation: 0.5 });
  const leaves = resolveFootstepAudioProfile('leaves', { variation: 0.5 });
  const obsidian = resolveFootstepAudioProfile('obsidian', { variation: 0.5 });
  const wood = resolveFootstepAudioProfile('wood', { variation: 0.5 });

  assert.ok(leaves.noisePrimary.filterHz > mud.noisePrimary.filterHz * 3);
  assert.ok(mud.noisePrimary.q > 2.5); // squelch resonance
  assert.ok((obsidian.subOsc?.startHz ?? 0) > 1000); // glassy crystal overtone
  assert.ok((stone.stepOsc?.startHz ?? 0) > (wood.stepOsc?.startHz ?? 0));

  // Consecutive step variation shifts frequency cleanly
  const lowVar = resolveFootstepAudioProfile('stone', { variation: 0 });
  const highVar = resolveFootstepAudioProfile('stone', { variation: 1 });
  assert.ok((highVar.stepOsc?.startHz ?? 0) > (lowVar.stepOsc?.startHz ?? 0));
});

test('resolveSwordClashAudioProfile generates layered metallic clash, parry, block, and impact acoustics', () => {
  const kinds: SwordClashKind[] = [
    'slash',
    'heavySlash',
    'clash',
    'block',
    'parry',
    'crit',
    'fleshHit',
    'stoneHit',
  ];

  for (const kind of kinds) {
    const profile = resolveSwordClashAudioProfile(kind, { comboStep: 1, variation: 0.5 });
    assert.equal(profile.kind, kind);
    assert.ok(profile.partials.length >= 1);
    assert.ok(Number.isFinite(profile.noiseTransient.filterHz) && profile.noiseTransient.gain > 0);
  }

  const parry = resolveSwordClashAudioProfile('parry', { variation: 0.5 });
  const block = resolveSwordClashAudioProfile('block', { variation: 0.5 });
  const clash = resolveSwordClashAudioProfile('clash', { variation: 0.5 });
  const flesh = resolveSwordClashAudioProfile('fleshHit', { variation: 0.5 });
  const stone = resolveSwordClashAudioProfile('stoneHit', { variation: 0.5 });

  // Parry rings with 4 high metallic partials and long sustain vs damped block
  assert.equal(parry.partials.length, 4);
  assert.ok(parry.partials[0].startHz > block.partials[0].startHz);
  assert.ok(parry.partials[1].durationSec > block.partials[1].durationSec * 2);

  // Blade clash uses inharmonic partials (>800Hz) vs deep visceral flesh impact
  assert.ok(clash.partials.length >= 3);
  assert.ok(clash.partials[0].startHz > flesh.partials[0].startHz * 2);
  assert.ok((block.bodyThud?.gain ?? 0) > 0.07);
  assert.ok((stone.bodyThud?.startHz ?? 999) < (flesh.bodyThud?.startHz ?? 0));

  // Combo cadence lifts slash pitch
  const combo0 = resolveSwordClashAudioProfile('slash', { comboStep: 0, variation: 0.5 });
  const combo2 = resolveSwordClashAudioProfile('slash', { comboStep: 2, variation: 0.5 });
  assert.ok(combo2.partials[0].startHz > combo0.partials[0].startHz);
});


