import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HARD_WORK_THRESHOLD,
  MAX_COMBINED_FOOT_SPEED_MULT,
  MAX_COMBINED_MOUNT_SPEED_MULT,
  MAX_DERIVED_SPEED_MULT,
  MAX_SKILL_ATK_BONUS,
  MAX_SKILL_AWAKENING,
  MAX_SKILL_HP_BONUS,
  MAX_TOTAL_ATTACK_DAMAGE,
  MAX_TOTAL_HP,
  MILESTONE_SKILL_LEVELS,
  SKILLS_CATALOG,
  SKILL_BOOKS_CATALOG,
  applyExperienceGain,
  applyHardWorkEffort,
  applyMilestoneOfferChoice,
  attemptAwakenSkill,
  buildSkillViews,
  clampCombinedMoveSpeedMultiplier,
  clampTotalAttackDamage,
  computeHungerDrainRate,
  computeLevelAttackBonus,
  computeMaxHp,
  computeMaxHunger,
  computeSkillBonuses,
  generateMilestoneSkillOffer,
  grantRandomSkillForSource,
  normalizeHeroId,
  rollRandomStartingSkill,
  xpForNextLevel,
} from './progression';

test('starvation hunger drain is slow and lasts at least 19+ minutes even while sprinting', () => {
  const idleDrain = computeHungerDrainRate({ isSprinting: false, isActive: false });
  const moveDrain = computeHungerDrainRate({ isSprinting: false, isActive: true });
  const sprintDrain = computeHungerDrainRate({ isSprinting: true, isActive: true });

  assert.ok(idleDrain <= 0.03, `idleDrain too fast: ${idleDrain}`);
  assert.ok(moveDrain <= 0.05, `moveDrain too fast: ${moveDrain}`);
  assert.ok(sprintDrain <= 0.09, `sprintDrain too fast: ${sprintDrain}`);
  assert.ok(100 / sprintDrain >= 1100, 'full hunger should last > 18 minutes while sprinting');

  const reduced = computeHungerDrainRate({
    isSprinting: true,
    isActive: true,
    hungerDrainMultiplier: 0.55,
  });
  assert.ok(reduced < sprintDrain);
});

test('leveling up rolls over XP cleanly and crosses Lv 10, 50, and 100 milestones', () => {
  const threshold1 = xpForNextLevel(1);
  const threshold2 = xpForNextLevel(2);
  const outcome = applyExperienceGain(1, 0, threshold1 + threshold2 + 15);

  assert.equal(outcome.level, 3);
  assert.equal(outcome.xp, 15);
  assert.equal(outcome.levelsGained, 2);
  assert.equal(outcome.skillPointsGained, 2);
  assert.equal(outcome.tonicsGained, 1);
  assert.ok(outcome.coinsGained > 0);

  // Verify Lv 10, 50, 100 are reachable and trigger crossedMilestones
  assert.ok(xpForNextLevel(100) < 10000);
  const toLv10 = applyExperienceGain(9, xpForNextLevel(9) - 1, 1);
  assert.equal(toLv10.level, 10);
  assert.deepEqual(toLv10.crossedMilestones, [10]);

  const toLv50 = applyExperienceGain(49, xpForNextLevel(49) - 1, 1);
  assert.deepEqual(toLv50.crossedMilestones, [50]);

  const toLv100 = applyExperienceGain(99, xpForNextLevel(99) - 1, 1);
  assert.deepEqual(toLv100.crossedMilestones, [100]);

  const maxHpLv1 = computeMaxHp({ level: 1, itemCounts: {}, skillRanks: {}, hiddenSkillUnlocked: false });
  const maxHpLv3 = computeMaxHp({ level: 3, itemCounts: {}, skillRanks: {}, hiddenSkillUnlocked: false });
  assert.equal(maxHpLv1, 100);
  assert.ok(maxHpLv3 > maxHpLv1 && maxHpLv3 <= 120, `expected gradual Lv 3 HP, got ${maxHpLv3}`);
  assert.ok(computeMaxHunger(3) > computeMaxHunger(1));
  assert.ok(computeMaxHunger(3) - computeMaxHunger(1) <= 6);
});

test('skill catalog includes common, rare, epic, legendary, god, and veiled ??? hidden tiers with Lv 1..5', () => {
  const tiers = new Set(SKILLS_CATALOG.map((s) => s.tier));
  assert.deepEqual(tiers, new Set(['common', 'rare', 'epic', 'legendary', 'god', 'hidden']));
  assert.equal(SKILLS_CATALOG.every((s) => s.maxRank === 5), true);

  const veiled = buildSkillViews({
    level: 5,
    skillPoints: 5,
    skillRanks: { ironVitality: 1 },
    hiddenSkillUnlocked: false,
    selectedActiveSkillId: 'ironVitality',
  });
  const hiddenEntry = veiled.find((s) => s.tier === 'hidden');
  assert.ok(hiddenEntry);
  assert.equal(hiddenEntry.name, '???');
  assert.equal(hiddenEntry.unlocked, false);
  assert.equal(hiddenEntry.canUse, false);

  const ownedEntry = veiled.find((s) => s.id === 'ironVitality');
  assert.ok(ownedEntry);
  assert.equal(ownedEntry.canUse, true);
  assert.equal(ownedEntry.isEquippedActive, true);
  assert.equal(ownedEntry.castName, 'Iron Heart Surge');

  const unownedCommon = veiled.find((s) => s.id === 'tirelessStride');
  assert.ok(unownedCommon);
  assert.equal(unownedCommon.canUse, false);
  assert.equal(unownedCommon.unlocked, false);
});

test('skill levels and skill awakening scale stats gradually with soft caps and safe clamps', () => {
  const bonusesBase = computeSkillBonuses(
    {
      ironVitality: 2,
      crushingBlow: 1,
      stormbreakerMight: 1,
      celestialAuthority: 1,
      sovereignWrath: 1,
    },
    true,
  );
  assert.ok(bonusesBase.bonusMaxHp > 40 && bonusesBase.bonusMaxHp < 100, `got ${bonusesBase.bonusMaxHp}`);
  assert.ok(bonusesBase.bonusAttackDamage > 20 && bonusesBase.bonusAttackDamage < 45, `got ${bonusesBase.bonusAttackDamage}`);
  assert.equal(bonusesBase.miningPowerBonus, 3);
  assert.equal(bonusesBase.stormCleaves, true);

  // Even fully maxed + awakened builds stay cleanly bounded by soft caps (no runaway spikes)
  const allMax: Record<string, number> = {};
  const allAwaken: Record<string, number> = {};
  for (const s of SKILLS_CATALOG) {
    allMax[s.id] = s.maxRank;
    allAwaken[s.id] = MAX_SKILL_AWAKENING;
  }
  const capped = computeSkillBonuses(allMax, true, allAwaken);
  assert.ok(capped.bonusMaxHp <= MAX_SKILL_HP_BONUS);
  assert.ok(capped.bonusAttackDamage <= MAX_SKILL_ATK_BONUS);
  assert.ok(capped.speedMultiplier <= MAX_DERIVED_SPEED_MULT);
  assert.ok(capped.damageReduction <= 0.45);
  assert.ok(capped.lifestealRatio <= 0.22);
  assert.ok(capped.hpRegenPerSec <= 3.5);
  assert.ok(capped.foodMultiplier <= 1.75);
  assert.ok(capped.hungerDrainMultiplier >= 0.45);
  assert.ok(capped.bonusOreChance <= 1.0);

  const clampedHp = computeMaxHp({
    level: 250,
    itemCounts: { wardenShield: 1, mythrilPlate: 1 },
    skillRanks: allMax,
    skillAwakenings: allAwaken,
    hiddenSkillUnlocked: true,
  });
  assert.ok(clampedHp <= MAX_TOTAL_HP);

  assert.ok(clampCombinedMoveSpeedMultiplier(99, 200, false) <= MAX_COMBINED_FOOT_SPEED_MULT);
  assert.ok(clampCombinedMoveSpeedMultiplier(99, 200, true) <= MAX_COMBINED_MOUNT_SPEED_MULT);
  assert.equal(clampTotalAttackDamage(9999), MAX_TOTAL_ATTACK_DAMAGE);
  assert.ok(computeLevelAttackBonus(2) >= 1 && computeLevelAttackBonus(2) <= 2);
  assert.ok(computeLevelAttackBonus(100) < 42);

  // Awakening requires Skill Lv >= 2 and amplifies stats gently (+12% per stage)
  const awakenTooLow = attemptAwakenSkill({
    skillId: 'ironVitality',
    skillPoints: 5,
    skillRanks: { ironVitality: 1 },
    skillAwakenings: {},
    hiddenSkillUnlocked: false,
  });
  assert.equal(awakenTooLow.ok, false);

  const awakenOk = attemptAwakenSkill({
    skillId: 'ironVitality',
    skillPoints: 5,
    skillRanks: { ironVitality: 2 },
    skillAwakenings: {},
    hiddenSkillUnlocked: false,
  });
  assert.equal(awakenOk.ok, true);
  if (awakenOk.ok) {
    assert.equal(awakenOk.nextSkillPoints, 3);
    assert.equal(awakenOk.nextAwakening, 1);
  }

  const baseHpBonus = computeSkillBonuses({ ironVitality: 2 }, false, {});
  const awakenedHpBonus = computeSkillBonuses(
    { ironVitality: 2 },
    false,
    { ironVitality: 2 }, // +24% => gently above unawakened
  );
  assert.ok(awakenedHpBonus.bonusMaxHp > baseHpBonus.bonusMaxHp);
  assert.ok(awakenedHpBonus.bonusMaxHp < baseHpBonus.bonusMaxHp * 1.4);
});

test('random starting skill can roll Common, Rare, Epic, Legendary, or God-Level', () => {
  const rolledTiers = new Set<string>();
  const sampleRolls = [0.05, 0.5, 0.78, 0.91, 0.99];
  for (const r of sampleRolls) {
    const startSkill = rollRandomStartingSkill(() => r);
    rolledTiers.add(startSkill.tier);
    assert.equal(startSkill.newRank, 1);
  }
  assert.deepEqual(rolledTiers, new Set(['common', 'rare', 'epic', 'legendary', 'god']));
});

test('hard work effort rolls over max skill levels into awakening stages and covers all book tiers', () => {
  const maxedRanks: Record<string, number> = {};
  for (const s of SKILLS_CATALOG) {
    if (s.tier !== 'hidden') maxedRanks[s.id] = 5;
  }

  const outcome = applyHardWorkEffort({
    currentProgress: 80,
    effort: HARD_WORK_THRESHOLD + 25,
    skillRanks: maxedRanks,
    skillAwakenings: {},
    rng: () => 0.99,
  });
  assert.equal(outcome.nextProgress, 5);
  assert.equal(outcome.gainedSkills.length, 2);
  assert.equal(outcome.gainedSkills[0].awakenedStage, 1);

  const bookGrant = grantRandomSkillForSource({
    source: 'book',
    preferredTier: 'god',
    skillRanks: {},
    rng: () => 0.1,
  });
  assert.ok(bookGrant.awakening);
  assert.equal(bookGrant.awakening.tier, 'god');

  const bookTiers = new Set(SKILL_BOOKS_CATALOG.map((b) => b.tier));
  assert.deepEqual(bookTiers, new Set(['common', 'rare', 'epic', 'legendary', 'god']));
});

test('Lv 10, 50, and 100 milestones always offer 3 distinct skill choices and apply selection cleanly', () => {
  assert.deepEqual(MILESTONE_SKILL_LEVELS, [10, 50, 100]);

  for (const milestoneLevel of MILESTONE_SKILL_LEVELS) {
    const offer = generateMilestoneSkillOffer({
      milestoneLevel,
      skillRanks: { crushingBlow: 2 },
      skillAwakenings: {},
      rng: () => 0.5,
    });
    assert.equal(offer.milestoneLevel, milestoneLevel);
    assert.equal(offer.options.length, 3);
    const ids = new Set(offer.options.map((o) => o.skillId));
    assert.equal(ids.size, 3);
    if (milestoneLevel === 10) {
      assert.equal(offer.options.some((o) => o.tier === 'hidden'), false);
    }
    if (milestoneLevel === 100) {
      assert.equal(offer.options.some((o) => o.tier === 'god'), true);
    }

    const picked = offer.options[0];
    const applied = applyMilestoneOfferChoice({
      offer,
      chosenSkillId: picked.skillId,
      skillRanks: { crushingBlow: 2 },
      skillAwakenings: {},
      hiddenSkillUnlocked: false,
    });
    assert.ok(applied);
    if (picked.isAwakenChoice) {
      assert.equal(applied.nextSkillAwakenings[picked.skillId], picked.nextAwakening);
    } else {
      assert.equal(applied.nextSkillRanks[picked.skillId], picked.nextLevel);
    }
  }
  assert.equal(MAX_SKILL_AWAKENING, 3);
});

test('normalizeHeroId migrates legacy gama and invalid hero save values safely to moksh', () => {
  assert.equal(normalizeHeroId('gama'), 'moksh');
  assert.equal(normalizeHeroId('moksh'), 'moksh');
  assert.equal(normalizeHeroId(undefined), 'moksh');
  assert.equal(normalizeHeroId(null), 'moksh');
  assert.equal(normalizeHeroId('unknown'), 'moksh');
});

