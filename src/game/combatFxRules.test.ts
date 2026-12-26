import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeParticleBurstVelocities,
  getBestCastableSkill,
  getCastableSkillById,
  getOwnedCastSkills,
  getSkillTierFxPalette,
  isHighTierSkill,
} from './combatFxRules';

test('skill tier FX palettes intensify particle counts and rings from common to god-level', () => {
  const common = getSkillTierFxPalette('common');
  const epic = getSkillTierFxPalette('epic');
  const god = getSkillTierFxPalette('god');
  const hidden = getSkillTierFxPalette('hidden');

  assert.ok(epic.particleCount > common.particleCount);
  assert.ok(god.particleCount > epic.particleCount);
  assert.equal(god.ringCount, 3);
  assert.equal(hidden.ringCount, 3);
  assert.equal(isHighTierSkill('epic', 0), true);
  assert.equal(isHighTierSkill('common', 0), false);
  assert.equal(isHighTierSkill('common', 1), true);
});

test('getBestCastableSkill selects highest-tier awakened skill and scales damage with Skill Lv and Awakening', () => {
  assert.equal(
    getBestCastableSkill({
      level: 1,
      skillRanks: {},
      skillAwakenings: {},
      hiddenSkillUnlocked: false,
    }),
    null,
  );

  const baseGod = getBestCastableSkill({
    level: 10,
    skillRanks: { ironVitality: 3, celestialAuthority: 2 },
    skillAwakenings: {},
    hiddenSkillUnlocked: false,
  });
  assert.ok(baseGod);
  assert.equal(baseGod.skillId, 'celestialAuthority');
  assert.equal(baseGod.castName, 'Celestial Judgment');
  assert.equal(baseGod.isHighTier, true);
  assert.ok(baseGod.healAmount > 0);

  const awakenedGod = getBestCastableSkill({
    level: 10,
    skillRanks: { ironVitality: 3, celestialAuthority: 2 },
    skillAwakenings: { celestialAuthority: 2 },
    hiddenSkillUnlocked: false,
  });
  assert.ok(awakenedGod);
  assert.ok(awakenedGod.damage > baseGod.damage * 1.5);
  assert.ok(awakenedGod.radius > baseGod.radius);
});

test('computeParticleBurstVelocities produces bounded velocities and lifetimes across burst styles', () => {
  const palette = getSkillTierFxPalette('legendary');
  const burst = computeParticleBurstVelocities(palette.particleCount, 'cast', palette.spreadRadius, () => 0.5);
  assert.equal(burst.length, palette.particleCount);
  for (const p of burst) {
    assert.ok(Number.isFinite(p.vx) && Number.isFinite(p.vy) && Number.isFinite(p.vz));
    assert.ok(p.vy > 0);
    assert.ok(p.lifeSec > 0.5);
  }
});

test('getOwnedCastSkills and getBestCastableSkill support selecting and using any obtained skill', () => {
  const params = {
    level: 6,
    skillRanks: { ironVitality: 2, stormbreakerMight: 1 },
    skillAwakenings: {},
    hiddenSkillUnlocked: false,
  };
  const owned = getOwnedCastSkills(params);
  assert.equal(owned.length, 2);
  assert.equal(owned[0].skillId, 'stormbreakerMight');
  assert.equal(owned[1].skillId, 'ironVitality');

  assert.equal(getCastableSkillById('celestialAuthority', params), null);
  const picked = getCastableSkillById('ironVitality', params);
  assert.ok(picked);
  assert.equal(picked.castName, 'Iron Heart Surge');

  const preferred = getBestCastableSkill({ ...params, preferredSkillId: 'ironVitality' });
  assert.ok(preferred);
  assert.equal(preferred.skillId, 'ironVitality');
});
