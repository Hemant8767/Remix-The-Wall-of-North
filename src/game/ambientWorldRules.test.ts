import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoadTravelerStates,
  getCacheRewardSpec,
  resolveBiomeAmbientAudioCue,
  resolveChunkCachePlacements,
  resolveChunkSightlines,
  resolveLanternAtmosphere,
  stepRoadTraveler,
  type CacheKind,
} from './ambientWorldRules.ts';

describe('ambientWorldRules', () => {
  it('resolveLanternAtmosphere turns lanterns off during day, warm at dusk, and bright at night', () => {
    const day = resolveLanternAtmosphere(0);
    const dusk = resolveLanternAtmosphere(1);
    const night = resolveLanternAtmosphere(2);

    assert.equal(day.on, false);
    assert.equal(dusk.on, true);
    assert.equal(night.on, true);
    assert.ok(day.emissiveIntensity < dusk.emissiveIntensity);
    assert.ok(dusk.emissiveIntensity < night.emissiveIntensity);
  });

  it('resolveChunkSightlines is deterministic, dry, road-safe, and attaches caches off-road', () => {
    const roadSegs = [{ x1: -100, z1: 120, x2: 100, z2: 120, halfWidth: 2.2 }];
    const params = {
      cx: 0,
      cz: 1,
      chunkSize: 128,
      seed: 421337,
      waterLevel: 2.0,
      sampleHeight: (x: number, z: number) => 6 + Math.sin(x * 0.05) * 2.5 + Math.cos(z * 0.05) * 2,
      sampleWaterDepth: () => 0,
      sampleBiome: () => 'meadow' as const,
      isRoadAt: (x: number, z: number) => Math.abs(z - 120) < 2.2 && Math.abs(x) < 100,
      roadSegments: roadSegs,
    };

    const a = resolveChunkSightlines(params);
    const b = resolveChunkSightlines(params);
    assert.deepEqual(a, b);
    assert.ok(a.length >= 1);
    for (const s of a) {
      assert.equal(params.isRoadAt(s.x, s.z), false);
      assert.ok(s.y > params.waterLevel);
    }

    const caches = resolveChunkCachePlacements({
      cx: 0,
      cz: 1,
      seed: 421337,
      waterLevel: 2.0,
      sightlines: a,
      sampleHeight: params.sampleHeight,
      sampleWaterDepth: params.sampleWaterDepth,
      isRoadAt: params.isRoadAt,
    });
    assert.ok(caches.length <= 2);
    for (const c of caches) {
      assert.equal(params.isRoadAt(c.x, c.z), false);
    }
  });

  it('road travelers walk along shoulder lines, pause at hubs, and reverse cleanly', () => {
    const travelers = buildRoadTravelerStates(
      [{ x1: 0, z1: 0, x2: 0, z2: 40, halfWidth: 2 }],
      2,
    );
    assert.equal(travelers.length, 1);
    const t = travelers[0];
    const startZ = t.z;
    stepRoadTraveler(t, 1.0);
    assert.notEqual(t.z, startZ);

    // Advance until hitting an endpoint pause
    let pausedSeen = false;
    for (let i = 0; i < 60; i++) {
      stepRoadTraveler(t, 0.5);
      if (!t.moving && t.pauseTimer > 0) {
        pausedSeen = true;
        break;
      }
    }
    assert.equal(pausedSeen, true);
  });

  it('resolveBiomeAmbientAudioCue prioritizes campfire, coast, night, wind, and forest cues cleanly', () => {
    assert.equal(
      resolveBiomeAmbientAudioCue({
        biome: 'meadow',
        locationMode: 'world',
        nearCoast: true,
        nearCampfire: true,
        isNight: false,
        isUnderground: false,
        randVal: 0.2,
      }).kind,
      'campfireCrackle',
    );
    assert.equal(
      resolveBiomeAmbientAudioCue({
        biome: 'meadow',
        locationMode: 'world',
        nearCoast: true,
        nearCampfire: false,
        isNight: false,
        isUnderground: false,
        randVal: 0.2,
      }).kind,
      'oceanWave',
    );
    assert.equal(
      resolveBiomeAmbientAudioCue({
        biome: 'forest',
        locationMode: 'world',
        nearCoast: false,
        nearCampfire: false,
        isNight: true,
        isUnderground: false,
        randVal: 0.4,
      }).kind,
      'nightCricket',
    );
    assert.equal(
      resolveBiomeAmbientAudioCue({
        biome: 'highland',
        locationMode: 'world',
        nearCoast: false,
        nearCampfire: false,
        isNight: false,
        isUnderground: false,
        randVal: 0.4,
      }).kind,
      'wind',
    );
    assert.equal(
      resolveBiomeAmbientAudioCue({
        biome: 'forest',
        locationMode: 'cave',
        nearCoast: false,
        nearCampfire: false,
        isNight: false,
        isUnderground: true,
        randVal: 0.4,
      }).kind,
      'none',
    );
  });

  it('getCacheRewardSpec provides distinct labels and rewards across cache variants', () => {
    const variants: CacheKind[] = ['crate', 'relicChest', 'shrineOffering', 'shoreSalvage'];
    const labels = new Set<string>();
    for (const v of variants) {
      const spec = getCacheRewardSpec(v);
      assert.equal(spec.kind, v);
      assert.ok(spec.coins >= 12);
      assert.ok(spec.xp >= 35);
      labels.add(spec.actionLabel);
    }
    assert.equal(labels.size, 4);
    assert.ok(getCacheRewardSpec('relicChest').goldOre > 0);
    assert.ok(getCacheRewardSpec('shrineOffering').healHp > 0);
    assert.ok(getCacheRewardSpec('shoreSalvage').cookedMeat > 0);
  });
});

