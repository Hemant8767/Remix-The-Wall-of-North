import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOCK_STAMINA_DRAIN,
  COMBO_MAX_BONUS,
  COMBO_WINDOW_SEC,
  DODGE_STAMINA_COST,
  OUTCOME_FLASH_SEC,
  PARRY_WINDOW_SEC,
  buildCombatHudSnapshot,
  computeDodgeRollAngle,
  computeTelegraphPulse,
  createCombatFeelState,
  getComboDamageMultiplier,
  getComboTier,
  registerComboHit,
  resolveIncomingHit,
  setBlockState,
  stepCombatFeel,
  triggerCombatPunch,
  triggerOutcomeFlash,
  tryStartDodge,
} from './combatFeel.ts';

function advance(state: ReturnType<typeof createCombatFeelState>, sec: number): void {
  let remaining = sec;
  while (remaining > 1e-6) {
    const dt = Math.min(0.05, remaining);
    stepCombatFeel(state, dt);
    remaining -= dt;
  }
}

test('tryStartDodge consumes stamina, sets i-frames, and enforces cooldown/fatigue', () => {
  const state = createCombatFeelState();
  const deniedLow = tryStartDodge(state, DODGE_STAMINA_COST - 1, false, 1, 0);
  assert.equal(deniedLow.started, false);
  assert.equal(deniedLow.reason, 'stamina');

  const deniedFatigued = tryStartDodge(state, 100, true, 1, 0);
  assert.equal(deniedFatigued.started, false);
  assert.equal(deniedFatigued.reason, 'fatigued');

  const ok = tryStartDodge(state, 80, false, 3, 4);
  assert.equal(ok.started, true);
  assert.equal(ok.staminaCost, DODGE_STAMINA_COST);
  assert.ok(state.dodgeIFrameTimer > 0);
  assert.ok(Math.abs(Math.hypot(state.dodgeDirX, state.dodgeDirZ) - 1) < 1e-6);

  const deniedActive = tryStartDodge(state, 80, false, 1, 0);
  assert.equal(deniedActive.started, false);
  assert.equal(deniedActive.reason, 'active');

  advance(state, 0.45);
  const deniedCooldown = tryStartDodge(state, 80, false, 1, 0);
  assert.equal(deniedCooldown.started, false);
  assert.equal(deniedCooldown.reason, 'cooldown');
});

test('resolveIncomingHit distinguishes dodged, parry, blocked, and unblocked hits', () => {
  const state = createCombatFeelState();

  // Dodged during i-frames
  tryStartDodge(state, 100, false, 0, 1);
  const dodged = resolveIncomingHit(state, 20, 0.2, true);
  assert.equal(dodged.outcome, 'dodged');
  assert.equal(dodged.damage, 0);
  assert.equal(dodged.staggerTarget, false);

  // Parry during early block window
  advance(state, 0.5);
  setBlockState(state, true);
  const parry = resolveIncomingHit(state, 20, 0, true);
  assert.equal(parry.outcome, 'parry');
  assert.equal(parry.damage, 0);
  assert.equal(parry.staggerTarget, true);
  assert.ok(parry.hitstopSec >= 0.05);

  // Regular block after parry window expires
  advance(state, PARRY_WINDOW_SEC + 0.08);
  const blocked = resolveIncomingHit(state, 20, 0, false);
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.damage, 6);
  assert.equal(blocked.staminaDrain, BLOCK_STAMINA_DRAIN);

  // Normal hit when guard is dropped
  setBlockState(state, false);
  const hit = resolveIncomingHit(state, 20, 0.25, true);
  assert.equal(hit.outcome, 'hit');
  assert.equal(hit.damage, 15);
  assert.ok(hit.hitstopSec > 0);
});

test('stepCombatFeel decays hitstop, shake, and fovKick cleanly', () => {
  const state = createCombatFeelState();
  triggerCombatPunch(state, 0.06, 0.3, -3.5);
  assert.equal(state.hitstopTimer, 0.06);
  assert.equal(state.shakeIntensity, 0.3);
  assert.equal(state.fovKick, -3.5);

  advance(state, 0.6);
  assert.equal(state.hitstopTimer, 0);
  assert.equal(state.shakeIntensity, 0);
  assert.equal(state.fovKick, 0);
});

test('computeDodgeRollAngle and computeTelegraphPulse stay bounded and peak properly', () => {
  const state = createCombatFeelState();
  assert.equal(computeDodgeRollAngle(state), 0);
  tryStartDodge(state, 100, false, 0, 1);
  advance(state, state.dodgeDuration * 0.5);
  assert.ok(computeDodgeRollAngle(state) > 0.6);

  const early = computeTelegraphPulse(0.2, false);
  const lateBoss = computeTelegraphPulse(0.92, true);
  assert.equal(early.flashCore, false);
  assert.equal(lateBoss.flashCore, true);
  assert.ok(lateBoss.scale > early.scale);
  assert.ok(lateBoss.opacity >= early.opacity);
  assert.ok(lateBoss.bodyLift > 0);
});

test('combo chain scales damage bonus up to cap and decays cleanly after window', () => {
  const state = createCombatFeelState();
  assert.equal(getComboTier(0), 'normal');
  assert.equal(getComboDamageMultiplier(1), 1);

  for (let i = 0; i < 4; i++) registerComboHit(state);
  assert.equal(state.comboCount, 4);
  assert.equal(getComboTier(state.comboCount), 'heating');
  assert.ok(getComboDamageMultiplier(state.comboCount) > 1.05);

  for (let i = 0; i < 16; i++) registerComboHit(state);
  assert.equal(getComboTier(state.comboCount), 'mythic');
  assert.equal(getComboDamageMultiplier(state.comboCount), 1 + COMBO_MAX_BONUS);

  advance(state, COMBO_WINDOW_SEC + 0.1);
  assert.equal(state.comboCount, 0);
  assert.equal(state.comboTimer, 0);
});

test('outcome flashes and buildCombatHudSnapshot reflect parry window and decay', () => {
  const state = createCombatFeelState();
  setBlockState(state, true);
  triggerOutcomeFlash(state, 'parry');
  const snapActive = buildCombatHudSnapshot(state, 74.4, 100, false);
  assert.equal(snapActive.stamina, 74);
  assert.equal(snapActive.blockActive, true);
  assert.equal(snapActive.parryWindowActive, true);
  assert.equal(snapActive.lastOutcome, 'parry');
  assert.equal(snapActive.outcomeFlashStrength, 1);

  advance(state, PARRY_WINDOW_SEC + 0.05);
  const snapMid = buildCombatHudSnapshot(state, 60, 100, false);
  assert.equal(snapMid.parryWindowActive, false);
  assert.ok(snapMid.outcomeFlashStrength > 0 && snapMid.outcomeFlashStrength < 1);

  advance(state, OUTCOME_FLASH_SEC + 0.05);
  const snapDone = buildCombatHudSnapshot(state, 60, 100, false);
  assert.equal(snapDone.lastOutcome, null);
  assert.equal(snapDone.outcomeFlashStrength, 0);
});
