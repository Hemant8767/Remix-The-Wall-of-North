export type CombatHitOutcome = 'dodged' | 'parry' | 'blocked' | 'hit';

export type ComboTier = 'normal' | 'heating' | 'blazing' | 'mythic';

export interface CombatHudState {
  stamina: number;
  maxStamina: number;
  fatigued: boolean;
  dodgeActive: boolean;
  dodgeIFrameActive: boolean;
  dodgeCooldownSec: number;
  dodgeCooldownTotal: number;
  blockActive: boolean;
  parryWindowActive: boolean;
  comboCount: number;
  comboTimerSec: number;
  comboWindowSec: number;
  comboTier: ComboTier;
  comboBonusPct: number;
  lastOutcome: CombatHitOutcome | null;
  outcomeFlashStrength: number;
}

export interface CombatFeelState {
  dodgeTimer: number;
  dodgeIFrameTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirZ: number;
  dodgeDuration: number;
  blockActive: boolean;
  blockElapsed: number;
  hitstopTimer: number;
  shakeIntensity: number;
  fovKick: number;
  lastShiftTapMs: number;
  comboCount: number;
  comboTimer: number;
  lastOutcome: CombatHitOutcome | null;
  outcomeFlashTimer: number;
}

export interface DodgeStartResult {
  started: boolean;
  staminaCost: number;
  reason?: 'active' | 'cooldown' | 'fatigued' | 'stamina';
}

export interface IncomingHitResolution {
  outcome: CombatHitOutcome;
  damage: number;
  staggerTarget: boolean;
  staminaDrain: number;
  hitstopSec: number;
  shakeIntensity: number;
  fovKick: number;
}

export interface TelegraphPulse {
  scale: number;
  opacity: number;
  colorHex: number;
  bodyLift: number;
  flashCore: boolean;
}

export const DODGE_STAMINA_COST = 22;
export const DODGE_DURATION_SEC = 0.38;
export const DODGE_IFRAME_SEC = 0.28;
export const DODGE_COOLDOWN_SEC = 0.62;
export const DODGE_SPEED_MULTIPLIER = 1.95;

export const PARRY_WINDOW_SEC = 0.24;
export const BLOCK_MITIGATION = 0.7;
export const BLOCK_STAMINA_DRAIN = 10;

export const COMBO_WINDOW_SEC = 4.2;
export const COMBO_BONUS_PER_HIT = 0.02;
export const COMBO_MAX_BONUS = 0.25;
export const OUTCOME_FLASH_SEC = 0.42;

export function createCombatFeelState(): CombatFeelState {
  return {
    dodgeTimer: 0,
    dodgeIFrameTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirZ: 1,
    dodgeDuration: DODGE_DURATION_SEC,
    blockActive: false,
    blockElapsed: 0,
    hitstopTimer: 0,
    shakeIntensity: 0,
    fovKick: 0,
    lastShiftTapMs: 0,
    comboCount: 0,
    comboTimer: 0,
    lastOutcome: null,
    outcomeFlashTimer: 0,
  };
}

export function registerComboHit(state: CombatFeelState): number {
  state.comboCount = Math.max(0, state.comboCount) + 1;
  state.comboTimer = COMBO_WINDOW_SEC;
  return state.comboCount;
}

export function getComboTier(comboCount: number): ComboTier {
  if (comboCount >= 12) return 'mythic';
  if (comboCount >= 7) return 'blazing';
  if (comboCount >= 3) return 'heating';
  return 'normal';
}

export function getComboDamageMultiplier(comboCount: number): number {
  if (comboCount <= 1) return 1;
  return 1 + Math.min(COMBO_MAX_BONUS, (comboCount - 1) * COMBO_BONUS_PER_HIT);
}

export function triggerOutcomeFlash(
  state: CombatFeelState,
  outcome: CombatHitOutcome,
): void {
  state.lastOutcome = outcome;
  state.outcomeFlashTimer = OUTCOME_FLASH_SEC;
}

export function buildCombatHudSnapshot(
  state: CombatFeelState,
  stamina: number,
  maxStamina: number,
  fatigued: boolean,
): CombatHudState {
  const bonusMult = getComboDamageMultiplier(state.comboCount);
  const flashStrength =
    state.outcomeFlashTimer > 0 && state.lastOutcome
      ? Math.max(0, Math.min(1, state.outcomeFlashTimer / OUTCOME_FLASH_SEC))
      : 0;
  return {
    stamina: Math.max(0, Math.min(maxStamina, Math.round(stamina))),
    maxStamina: Math.max(1, Math.round(maxStamina)),
    fatigued,
    dodgeActive: state.dodgeTimer > 0,
    dodgeIFrameActive: state.dodgeIFrameTimer > 0,
    dodgeCooldownSec: Number(Math.max(0, state.dodgeCooldown).toFixed(2)),
    dodgeCooldownTotal: DODGE_COOLDOWN_SEC,
    blockActive: state.blockActive,
    parryWindowActive: state.blockActive && state.blockElapsed <= PARRY_WINDOW_SEC,
    comboCount: state.comboCount,
    comboTimerSec: Number(Math.max(0, state.comboTimer).toFixed(2)),
    comboWindowSec: COMBO_WINDOW_SEC,
    comboTier: getComboTier(state.comboCount),
    comboBonusPct: Math.round((bonusMult - 1) * 100),
    lastOutcome: flashStrength > 0 ? state.lastOutcome : null,
    outcomeFlashStrength: Number(flashStrength.toFixed(3)),
  };
}

export function tryStartDodge(
  state: CombatFeelState,
  currentStamina: number,
  fatigued: boolean,
  dirX: number,
  dirZ: number,
): DodgeStartResult {
  if (state.dodgeTimer > 0) {
    return { started: false, staminaCost: 0, reason: 'active' };
  }
  if (state.dodgeCooldown > 0) {
    return { started: false, staminaCost: 0, reason: 'cooldown' };
  }
  if (fatigued) {
    return { started: false, staminaCost: 0, reason: 'fatigued' };
  }
  if (currentStamina < DODGE_STAMINA_COST) {
    return { started: false, staminaCost: 0, reason: 'stamina' };
  }

  const len = Math.hypot(dirX, dirZ);
  const nx = len > 0.001 ? dirX / len : 0;
  const nz = len > 0.001 ? dirZ / len : 1;

  state.dodgeTimer = DODGE_DURATION_SEC;
  state.dodgeIFrameTimer = DODGE_IFRAME_SEC;
  state.dodgeCooldown = DODGE_COOLDOWN_SEC;
  state.dodgeDirX = nx;
  state.dodgeDirZ = nz;
  state.dodgeDuration = DODGE_DURATION_SEC;
  state.blockActive = false;
  state.blockElapsed = 0;

  return { started: true, staminaCost: DODGE_STAMINA_COST };
}

export function setBlockState(state: CombatFeelState, active: boolean): void {
  if (active && state.dodgeTimer <= 0) {
    if (!state.blockActive) {
      state.blockActive = true;
      state.blockElapsed = 0;
    }
  } else {
    state.blockActive = false;
    state.blockElapsed = 0;
  }
}

export function resolveIncomingHit(
  state: CombatFeelState,
  rawDamage: number,
  damageReduction: number,
  isBoss = false,
): IncomingHitResolution {
  const clampedDR = Math.max(0, Math.min(0.85, damageReduction));
  const baseDamage = Math.max(1, Math.round(rawDamage * (1 - clampedDR)));

  if (state.dodgeIFrameTimer > 0) {
    return {
      outcome: 'dodged',
      damage: 0,
      staggerTarget: false,
      staminaDrain: 0,
      hitstopSec: 0,
      shakeIntensity: 0.08,
      fovKick: 1.8,
    };
  }

  if (state.blockActive && state.blockElapsed <= PARRY_WINDOW_SEC) {
    return {
      outcome: 'parry',
      damage: 0,
      staggerTarget: true,
      staminaDrain: 0,
      hitstopSec: isBoss ? 0.065 : 0.055,
      shakeIntensity: isBoss ? 0.28 : 0.22,
      fovKick: -3.2,
    };
  }

  if (state.blockActive) {
    const blockedDmg = Math.max(1, Math.round(baseDamage * (1 - BLOCK_MITIGATION)));
    return {
      outcome: 'blocked',
      damage: blockedDmg,
      staggerTarget: false,
      staminaDrain: BLOCK_STAMINA_DRAIN,
      hitstopSec: 0.032,
      shakeIntensity: 0.14,
      fovKick: -1.5,
    };
  }

  return {
    outcome: 'hit',
    damage: baseDamage,
    staggerTarget: false,
    staminaDrain: 0,
    hitstopSec: isBoss ? 0.045 : 0,
    shakeIntensity: isBoss ? 0.34 : 0.18,
    fovKick: isBoss ? -2.4 : -1.0,
  };
}

export function triggerCombatPunch(
  state: CombatFeelState,
  hitstopSec: number,
  shakeIntensity: number,
  fovKick: number,
): void {
  state.hitstopTimer = Math.max(state.hitstopTimer, Math.min(0.085, Math.max(0, hitstopSec)));
  state.shakeIntensity = Math.min(0.45, Math.max(state.shakeIntensity, shakeIntensity));
  if (Math.abs(fovKick) > Math.abs(state.fovKick)) {
    state.fovKick = Math.max(-5, Math.min(5, fovKick));
  }
}

export function stepCombatFeel(state: CombatFeelState, dt: number): void {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (state.dodgeTimer > 0) state.dodgeTimer = Math.max(0, state.dodgeTimer - safeDt);
  if (state.dodgeIFrameTimer > 0) state.dodgeIFrameTimer = Math.max(0, state.dodgeIFrameTimer - safeDt);
  if (state.dodgeCooldown > 0) state.dodgeCooldown = Math.max(0, state.dodgeCooldown - safeDt);
  if (state.blockActive) state.blockElapsed += safeDt;
  if (state.hitstopTimer > 0) state.hitstopTimer = Math.max(0, state.hitstopTimer - safeDt);
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - safeDt);
    if (state.comboTimer === 0) state.comboCount = 0;
  }
  if (state.outcomeFlashTimer > 0) {
    state.outcomeFlashTimer = Math.max(0, state.outcomeFlashTimer - safeDt);
    if (state.outcomeFlashTimer === 0) state.lastOutcome = null;
  }

  const shakeDecay = Math.exp(-14 * safeDt);
  state.shakeIntensity *= shakeDecay;
  if (state.shakeIntensity < 0.004) state.shakeIntensity = 0;

  const fovDecay = Math.exp(-10 * safeDt);
  state.fovKick *= fovDecay;
  if (Math.abs(state.fovKick) < 0.04) state.fovKick = 0;
}

export function computeDodgeRollAngle(state: CombatFeelState): number {
  if (state.dodgeTimer <= 0 || state.dodgeDuration <= 0) return 0;
  const progress = Math.max(0, Math.min(1, 1 - state.dodgeTimer / state.dodgeDuration));
  return Math.sin(progress * Math.PI) * 0.68;
}

export function computeTelegraphPulse(progress: number, isBoss: boolean): TelegraphPulse {
  const p = Math.max(0, Math.min(1, progress));
  const flashCore = p >= 0.72;
  const pulse = flashCore ? 0.5 + 0.5 * Math.sin(p * Math.PI * 10) : 0;
  const scale = isBoss
    ? 0.42 + 0.58 * p + (flashCore ? pulse * 0.06 : 0)
    : 0.48 + 0.52 * p + (flashCore ? pulse * 0.04 : 0);
  const opacity = flashCore
    ? Math.min(0.96, 0.72 + pulse * 0.24)
    : 0.24 + 0.48 * p;
  const colorHex = flashCore ? (isBoss ? 0xfef08a : 0xfb7185) : (isBoss ? 0xef4444 : 0xf97316);
  const bodyLift = isBoss ? Math.sin(p * Math.PI) * 0.34 : Math.sin(p * Math.PI) * 0.14;
  return { scale, opacity, colorHex, bodyLift, flashCore };
}
