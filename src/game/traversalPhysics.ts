export const MAX_SPRINT_STAMINA = 100;
export const SPRINT_DRAIN_PER_SEC = 13.5;
export const SPRINT_RECOVER_PER_SEC = 36.0;
export const SPRINT_RESUME_FLOOR = 14.0;

export const MAX_STEP_UP_METERS = 1.25;
export const CLIMB_SPEED_METERS_PER_SEC = 5.2;
export const COYOTE_TIME_SEC = 0.12;
export const JUMP_BUFFER_SEC = 0.12;
export const ATTACK_BUFFER_SEC = 0.14;
export const JOYSTICK_DEADZONE = 0.14;
export const JOYSTICK_SPRINT_THRESHOLD = 0.78;
export const PHYSICS_SUBSTEP_MAX_SEC = 1 / 60;
export const PHYSICS_MAX_SUBSTEPS = 3;

export interface SprintStaminaState {
  stamina: number;
  fatigued: boolean;
  fatigueLockTimer: number;
}

export function createSprintStaminaState(): SprintStaminaState {
  return {
    stamina: MAX_SPRINT_STAMINA,
    fatigued: false,
    fatigueLockTimer: 0,
  };
}

/**
 * Steps sprint stamina cleanly with guaranteed recovery so Shift/sprint never gets stuck off.
 * Works identically when grounded or swimming, independent of hunger depletion locks.
 */
export function stepSprintStamina(params: {
  state: SprintStaminaState;
  sprintInput: boolean;
  isMoving: boolean;
  canSprint: boolean; // grounded || inSwimWater || coyoteTime > 0
  dt: number;
}): {
  sprinting: boolean;
  speedMultiplier: number;
  swimSpeedBoost: number;
} {
  const dt = Math.max(0, Math.min(0.1, params.dt));
  const { state } = params;
  if (state.fatigueLockTimer > 0) {
    state.fatigueLockTimer = Math.max(0, state.fatigueLockTimer - dt);
  }

  const wantsSprint = params.sprintInput && params.isMoving && params.canSprint;

  if (!params.sprintInput) {
    // Releasing Shift resets any fatigue wait as soon as stamina is above a tiny recovery floor
    state.fatigueLockTimer = 0;
  }

  if (state.fatigued) {
    const recoverRate = wantsSprint ? SPRINT_RECOVER_PER_SEC * 0.28 : SPRINT_RECOVER_PER_SEC;
    state.stamina = Math.min(MAX_SPRINT_STAMINA, state.stamina + recoverRate * dt);
    const resumeThreshold = wantsSprint ? 32 : SPRINT_RESUME_FLOOR;
    if (state.stamina >= resumeThreshold && state.fatigueLockTimer <= 0) {
      state.fatigued = false;
    }
    return {
      sprinting: false,
      // Brisk tired jog while recovering instead of hard-snapping or locking out movement
      speedMultiplier: wantsSprint ? 1.22 : 1.0,
      swimSpeedBoost: wantsSprint ? 1.18 : 1.0,
    };
  }

  if (wantsSprint) {
    state.stamina = Math.max(0, state.stamina - SPRINT_DRAIN_PER_SEC * dt);
    if (state.stamina <= 0.01) {
      state.stamina = 0;
      state.fatigued = true;
      state.fatigueLockTimer = 0.35;
    }
    return {
      sprinting: true,
      speedMultiplier: 1.52,
      swimSpeedBoost: 1.36,
    };
  }

  state.stamina = Math.min(MAX_SPRINT_STAMINA, state.stamina + SPRINT_RECOVER_PER_SEC * dt);
  return {
    sprinting: false,
    speedMultiplier: 1.0,
    swimSpeedBoost: 1.0,
  };
}

export interface JumpAssistState {
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export function createJumpAssistState(): JumpAssistState {
  return { coyoteTimer: 0, jumpBufferTimer: 0 };
}

export function queueJumpBuffer(state: JumpAssistState): void {
  state.jumpBufferTimer = JUMP_BUFFER_SEC;
}

export function stepJumpAssistTimers(
  state: JumpAssistState,
  grounded: boolean,
  justJumped: boolean,
  dt: number,
): boolean {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (justJumped) {
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    return false;
  }
  if (grounded) {
    state.coyoteTimer = COYOTE_TIME_SEC;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
  }
  if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - safeDt);
  }
  return state.jumpBufferTimer > 0 && (grounded || state.coyoteTimer > 0);
}

export interface AttackBufferState {
  bufferTimer: number;
}

export function createAttackBufferState(): AttackBufferState {
  return { bufferTimer: 0 };
}

export function queueAttackBuffer(state: AttackBufferState): void {
  state.bufferTimer = ATTACK_BUFFER_SEC;
}

/**
 * Steps the attack input buffer and returns true when a queued attack should fire immediately.
 */
export function stepAttackBuffer(state: AttackBufferState, canAttackNow: boolean, dt: number): boolean {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (state.bufferTimer <= 0) return false;
  if (canAttackNow) {
    state.bufferTimer = 0;
    return true;
  }
  state.bufferTimer = Math.max(0, state.bufferTimer - safeDt);
  return false;
}

/**
 * Converts a raw floating joystick drag offset into normalized movement with deadzone and sprint threshold.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
): { x: number; z: number; knobX: number; knobY: number; sprinting: boolean } {
  const safeRadius = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  if (rawDist <= 0.0001) {
    return { x: 0, z: 0, knobX: 0, knobY: 0, sprinting: false };
  }
  const clampedDist = Math.min(rawDist, safeRadius);
  const norm = clampedDist / safeRadius;
  const nx = dx / rawDist;
  const ny = dy / rawDist;
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;
  if (norm < JOYSTICK_DEADZONE) {
    return { x: 0, z: 0, knobX, knobY, sprinting: false };
  }
  const scaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
  return {
    x: nx * scaled,
    z: ny * scaled,
    knobX,
    knobY,
    sprinting: norm >= JOYSTICK_SPRINT_THRESHOLD,
  };
}

/**
 * Maps physical screen touch/mouse drag deltas into local stage deltas
 * when the game viewport is CSS-rotated +90deg clockwise for PUBG landscape fallback.
 */
export function mapScreenDeltaToLocal(
  dx: number,
  dy: number,
  rotatedLandscape: boolean,
): { dx: number; dy: number } {
  if (!rotatedLandscape) return { dx, dy };
  return { dx: dy, dy: -dx };
}

/**
 * Maps a physical client pointer coordinate into the local coordinate space of a
 * container that may be CSS-rotated +90deg clockwise.
 */
export function mapClientToLocal(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; right: number; bottom: number },
  rotatedLandscape: boolean,
): { x: number; y: number } {
  if (!rotatedLandscape) {
    return { x: clientX - rect.left, y: clientY - rect.top };
  }
  return { x: clientY - rect.top, y: rect.right - clientX };
}

/**
 * Splits a variable frame dt into fixed-cap physics substeps (<= 1/60s, max 3 substeps)
 * to eliminate wall tunneling and terrain seam jitter during high-speed travel.
 */
export function computePhysicsSubsteps(frameDt: number): number[] {
  const clamped = Math.max(0, Math.min(0.05, frameDt));
  if (clamped <= 0) return [0];
  const count = Math.min(
    PHYSICS_MAX_SUBSTEPS,
    Math.max(1, Math.ceil(clamped / PHYSICS_SUBSTEP_MAX_SEC)),
  );
  const sub = clamped / count;
  return new Array<number>(count).fill(sub);
}

export interface StepUpClimbInput {
  curX: number;
  curZ: number;
  curY: number;
  vy: number;
  nextX: number;
  nextZ: number;
  bodyRadius: number;
  isMovingForward: boolean;
  jumpHeld: boolean;
  grounded: boolean;
  hasCollision: (wx: number, wz: number, footY: number, radius: number) => boolean;
  getFloorAndCeiling: (
    wx: number,
    wz: number,
    refY: number,
  ) => { floorY: number; ceilingY: number | null };
  dt: number;
}

export interface StepUpClimbResult {
  x: number;
  z: number;
  worldY: number;
  vy: number;
  grounded: boolean;
  steppedUp: boolean;
  climbing: boolean;
}

const STEP_UP_PROBES: ReadonlyArray<number> = [0.45, 0.85, 1.05, 1.25];

/**
 * Handles 1-to-1.25 unit ledge step-ups, wall/ladder climbing when pressing jump/forward against
 * obstacles, and smooth top-ledge vaulting so players can traverse steep hills, steps, and structures.
 */
export function resolveStepUpAndClimb(input: StepUpClimbInput): StepUpClimbResult {
  const dt = Math.max(0, Math.min(0.05, input.dt));
  const blockedFull = input.hasCollision(input.nextX, input.nextZ, input.curY, input.bodyRadius);

  if (!blockedFull) {
    // Also support smooth terrain slope / shore step-up when floor rises <= MAX_STEP_UP_METERS
    const stance = input.getFloorAndCeiling(input.nextX, input.nextZ, input.curY + 0.55);
    const deltaY = stance.floorY - input.curY;
    if (
      input.grounded &&
      deltaY > 0.04 &&
      deltaY <= MAX_STEP_UP_METERS &&
      (stance.ceilingY === null || stance.floorY + 1.82 <= stance.ceilingY)
    ) {
      return {
        x: input.nextX,
        z: input.nextZ,
        worldY: stance.floorY,
        vy: Math.max(0, input.vy),
        grounded: true,
        steppedUp: true,
        climbing: false,
      };
    }
    return {
      x: input.nextX,
      z: input.nextZ,
      worldY: input.curY,
      vy: input.vy,
      grounded: input.grounded,
      steppedUp: false,
      climbing: false,
    };
  }

  // 1) Try automatic ledge/step-up up to MAX_STEP_UP_METERS (1.25m)
  for (let i = 0; i < STEP_UP_PROBES.length; i++) {
    const stepH = STEP_UP_PROBES[i];
    const probeY = input.curY + stepH;
    if (input.hasCollision(input.nextX, input.nextZ, probeY, input.bodyRadius)) {
      continue;
    }
    const targetStance = input.getFloorAndCeiling(input.nextX, input.nextZ, probeY + 0.25);
    const topDelta = targetStance.floorY - input.curY;
    if (topDelta < -0.15 || topDelta > MAX_STEP_UP_METERS + 0.06) {
      continue;
    }
    if (targetStance.ceilingY !== null && targetStance.floorY + 1.82 > targetStance.ceilingY) {
      continue;
    }
    return {
      x: input.nextX,
      z: input.nextZ,
      worldY: Math.max(input.curY, targetStance.floorY),
      vy: Math.max(0, input.vy),
      grounded: true,
      steppedUp: true,
      climbing: false,
    };
  }

  // 2) Climbable wall/ledge/ladder handling when pushing forward + holding Space
  if (input.isMovingForward && input.jumpHeld) {
    const curCeiling = input.getFloorAndCeiling(input.curX, input.curZ, input.curY).ceilingY;
    const climbNextY = input.curY + CLIMB_SPEED_METERS_PER_SEC * dt;
    if (curCeiling === null || climbNextY + 1.82 <= curCeiling) {
      // Check if climbing up clears the top lip of the blocking ledge
      if (!input.hasCollision(input.nextX, input.nextZ, climbNextY + 0.22, input.bodyRadius)) {
        const ledgeStance = input.getFloorAndCeiling(input.nextX, input.nextZ, climbNextY + 0.35);
        return {
          x: input.nextX,
          z: input.nextZ,
          worldY: Math.max(climbNextY, ledgeStance.floorY),
          vy: 1.5,
          grounded: true,
          steppedUp: true,
          climbing: true,
        };
      }
      return {
        x: input.curX,
        z: input.curZ,
        worldY: climbNextY,
        vy: CLIMB_SPEED_METERS_PER_SEC * 0.55,
        grounded: false,
        steppedUp: false,
        climbing: true,
      };
    }
  }

  // 3) Axis-sliding fallback when neither step-up nor climb cleared the wall
  let slideX = input.curX;
  let slideZ = input.curZ;
  if (!input.hasCollision(input.nextX, input.curZ, input.curY, input.bodyRadius)) {
    slideX = input.nextX;
  } else if (!input.hasCollision(input.curX, input.nextZ, input.curY, input.bodyRadius)) {
    slideZ = input.nextZ;
  }

  return {
    x: slideX,
    z: slideZ,
    worldY: input.curY,
    vy: input.vy,
    grounded: input.grounded,
    steppedUp: false,
    climbing: false,
  };
}
