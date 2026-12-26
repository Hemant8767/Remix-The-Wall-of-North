import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPetting,
  computePetBondAttackMultiplier,
  decayTamingTrust,
  getTamingProfile,
  needsHighTierReleaseWarning,
  pickBestAvailableBait,
  resolvePetAnchor,
  sanitizeTamedPetRecord,
  stepTamingAttempt,
} from './petSystem';

test('danger tiers scale taming difficulty, requirements, and decay rates monotonically', () => {
  const t1 = getTamingProfile('dog');
  const t2 = getTamingProfile('wolf');
  const t3 = getTamingProfile('shadow_stalker');
  const t4 = getTamingProfile('rune_guardian');

  assert.equal(t1.dangerTier, 1);
  assert.equal(t2.dangerTier, 2);
  assert.equal(t3.dangerTier, 3);
  assert.equal(t4.dangerTier, 4);
  assert.ok(t1.decayPerSec < t2.decayPerSec && t2.decayPerSec < t3.decayPerSec && t3.decayPerSec < t4.decayPerSec);
  assert.ok(t1.hitTrustPenalty < t2.hitTrustPenalty && t2.hitTrustPenalty < t3.hitTrustPenalty && t3.hitTrustPenalty < t4.hitTrustPenalty);
  assert.ok(t1.aggroResistSec > t4.aggroResistSec);
});

test('stepTamingAttempt allows Tier 1 steady taming and enforces stagger/weakening for Tier 4', () => {
  const dogFeed = stepTamingAttempt({
    kind: 'dog',
    currentTrust: 0,
    hpRatio: 1.0,
    staggered: false,
    bait: 'berry',
  });
  assert.ok(dogFeed.gain >= 20);
  assert.equal(dogFeed.tamed, false);

  const dogDone = stepTamingAttempt({
    kind: 'dog',
    currentTrust: 75,
    hpRatio: 1.0,
    staggered: false,
    bait: 'bone',
  });
  assert.equal(dogDone.tamed, true);

  // Full-HP un-staggered Tier 4 guardian refuses taming
  const blockedT4 = stepTamingAttempt({
    kind: 'rune_guardian',
    currentTrust: 10,
    hpRatio: 1.0,
    staggered: false,
    bait: 'tonic',
  });
  assert.equal(blockedT4.gain, 0);
  assert.ok(blockedT4.nextTrust < 10);

  // Staggered Tier 4 with preferred high-tier bait advances sharply
  const staggerT4 = stepTamingAttempt({
    kind: 'rune_guardian',
    currentTrust: 0,
    hpRatio: 0.7,
    staggered: true,
    bait: 'tonic',
  });
  assert.ok(staggerT4.gain >= 50);
  assert.ok(staggerT4.aggroResistSec > 0);
});

test('decayTamingTrust pauses decay during aggro resistance and drops trust on hit', () => {
  const resisted = decayTamingTrust({
    kind: 'horned_dire_beast',
    currentTrust: 50,
    dt: 0.1,
    aggroResistActive: true,
  });
  assert.equal(resisted, 50);

  const hitDrop = decayTamingTrust({
    kind: 'horned_dire_beast',
    currentTrust: 50,
    dt: 0.05,
    hitJustOccurred: true,
  });
  assert.ok(hitDrop <= 20);
});

test('pickBestAvailableBait prefers species favorites before falling back', () => {
  assert.equal(pickBestAvailableBait('fox', { berry: 2, bone: 1 }), 'berry');
  assert.equal(pickBestAvailableBait('rune_guardian', { berry: 5, tonic: 1 }), 'tonic');
  assert.equal(pickBestAvailableBait('dog', {}), null);
});

test('sanitizeTamedPetRecord supplies safe defaults for legacy saves', () => {
  const legacy = sanitizeTamedPetRecord({
    id: 'pet_1',
    kind: 'wolf',
    name: 'Fenris',
    hp: 80,
    maxHp: 95,
  });
  assert.ok(legacy);
  assert.equal(legacy.dangerTier, 2);
  assert.equal(legacy.bond, 20);
  assert.equal(legacy.mood, 75);
  assert.equal(legacy.stamina, 100);
  assert.equal(legacy.command, 'follow');
});

test('applyPetting enforces cooldown, boosts bond/mood/stamina/HP, and scales combat multiplier', () => {
  const res = applyPetting({ bond: 20, mood: 60, stamina: 50, hp: 50, maxHp: 100 }, -1000, 10);
  assert.equal(res.allowed, true);
  assert.equal(res.bond, 28);
  assert.equal(res.mood, 82);
  assert.equal(res.stamina, 75);
  assert.ok(res.hp > 50);

  const early = applyPetting({ bond: res.bond, mood: res.mood, stamina: res.stamina, hp: res.hp, maxHp: 100 }, 10, 12);
  assert.equal(early.allowed, false);
  assert.ok(early.cooldownLeft > 0);

  assert.ok(computePetBondAttackMultiplier(100, 100) > computePetBondAttackMultiplier(0, 20));
});

test('resolvePetAnchor and release warning match command and tier rules', () => {
  const stay = resolvePetAnchor({
    command: 'stay',
    idx: 0,
    playerX: 50,
    playerZ: 50,
    playerYaw: 0,
    guardX: 12,
    guardZ: -8,
  });
  assert.equal(stay.x, 12);
  assert.equal(stay.z, -8);

  const atk = resolvePetAnchor({
    command: 'attack',
    idx: 0,
    playerX: 0,
    playerZ: 0,
    playerYaw: 0,
  });
  assert.ok(atk.engageRadius >= 20);

  assert.equal(needsHighTierReleaseWarning({ dangerTier: 1, bond: 20 }), false);
  assert.equal(needsHighTierReleaseWarning({ dangerTier: 3, bond: 10 }), true);
  assert.equal(needsHighTierReleaseWarning({ dangerTier: 1, bond: 65 }), true);
});
