export type GaitMode = 'idle' | 'walk' | 'sprint' | 'air' | 'swim' | 'mounted' | 'carriage' | 'rowing' | 'helm';

export interface PlayerLocomotionState {
  smoothSpeed: number;
  maxRecentSpeed: number;
  walkBlend: number;
  sprintBlend: number;
  stridePhase: number;
  prevStrideHalfCycle: number;
  turnBank: number;
  prevYaw: number;
  stopSkidTimer: number;
  stopSkidSign: number;
  landingSquash: number;
  wasGrounded: boolean;
  capeAngle: number;
  capeVel?: number;
  prevTargetSpeed?: number;
  accelLean?: number;
}

export interface PlayerLocomotionInput {
  state: PlayerLocomotionState;
  rawSpeed: number;
  sprintIntent: boolean;
  yaw: number;
  grounded: boolean;
  inWater: boolean;
  isSwimming?: boolean;
  mounted: boolean;
  seatMode?: 'none' | 'carriage' | 'rowboat' | 'ship_helm';
  boatSpeed?: number;
  steerInput?: number;
  rowPhase?: number;
  attackTimer: number;
  offAttackTimer: number;
  combatHoldTimer: number;
  weaponDrawn?: boolean;
  aimFocused?: boolean;
  removeBlockTimer?: number;
  dt: number;
}

export interface PlayerPoseOutput {
  gait: GaitMode;
  smoothSpeed: number;
  walkBlend: number;
  sprintBlend: number;
  pelvisYOffset: number;
  pelvisYaw: number;
  pelvisRoll: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll?: number;
  capePitch: number;
  capeRoll?: number;
  scarfPitch?: number;
  scarfYaw?: number;
  leftThighPitch: number;
  rightThighPitch: number;
  leftThighRoll?: number;
  rightThighRoll?: number;
  leftKneePitch: number;
  rightKneePitch: number;
  leftShoulderPitch: number;
  rightShoulderPitch: number;
  leftShoulderRoll: number;
  rightShoulderRoll: number;
  leftElbowPitch: number;
  rightElbowPitch: number;
  fppBobX: number;
  fppBobY: number;
  footDustSide: 'left' | 'right' | null;
}

export interface QuadrupedAnimState {
  prevX: number;
  prevZ: number;
  prevYaw: number;
  hasPrevPos: boolean;
  smoothSpeed: number;
  speedBlend: number;
  gallopBlend: number;
  stridePhase: number;
  idleTime: number;
  slopePitch: number;
  slopeRoll: number;
  turnBank: number;
}

export interface QuadrupedAnimInput {
  state: QuadrupedAnimState;
  x: number;
  z: number;
  yaw: number;
  dt: number;
  inDeepWater: boolean;
  grounded: boolean;
  aggro: boolean;
  lookOffsetYaw?: number;
  grazeBlend?: number;
  walkCadenceScale?: number;
  gallopThreshold?: number;
  groundHeights?: {
    front: number;
    back: number;
    left: number;
    right: number;
    halfExtent: number;
  };
}

export interface QuadrupedPoseOutput {
  speedBlend: number;
  gallopBlend: number;
  isIdle: boolean;
  bodyYOffset: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyBreathScale: number;
  neckPitch: number;
  headPitch: number;
  headYaw: number;
  tailPitch: number;
  tailYaw: number;
  earLeftFlick: number;
  earRightFlick: number;
  legUpperPitch: [number, number, number, number]; // [BL, BR, FL, FR]
  legLowerPitch: [number, number, number, number]; // [BL, BR, FL, FR]
}

export const PLAYER_IDLE_SPEED_THRESHOLD = 0.25;
export const QUADRUPED_IDLE_SPEED_THRESHOLD = 0.14;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function wrapAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Smooth ease curve that shapes sinusoidal strides into weighty heel-to-toe phases
 * rather than flat linear triangles.
 */
function shapedSin(phase: number): number {
  const s = Math.sin(phase);
  return s * (0.84 + 0.16 * s * s);
}

export function createPlayerLocomotionState(initialYaw = 0): PlayerLocomotionState {
  return {
    smoothSpeed: 0,
    maxRecentSpeed: 0,
    walkBlend: 0,
    sprintBlend: 0,
    stridePhase: 0,
    prevStrideHalfCycle: 0,
    turnBank: 0,
    prevYaw: initialYaw,
    stopSkidTimer: 0,
    stopSkidSign: 1,
    landingSquash: 0,
    wasGrounded: true,
    capeAngle: 0.14,
    capeVel: 0,
    prevTargetSpeed: 0,
    accelLean: 0,
  };
}

export function stepPlayerLocomotion(input: PlayerLocomotionInput): PlayerPoseOutput {
  const { state } = input;
  const dt = Math.max(0.0001, Math.min(0.08, input.dt));

  const targetSpeed = Math.max(0, input.rawSpeed);
  const prevTargetSpeed = state.prevTargetSpeed ?? state.smoothSpeed;
  const rawAccel = clamp((targetSpeed - prevTargetSpeed) / dt, -28, 28);
  state.prevTargetSpeed = targetSpeed;
  const accelTarget = input.mounted ? 0 : clamp(rawAccel * 0.0042, -0.08, 0.09);
  state.accelLean = damp(state.accelLean ?? 0, accelTarget, 7.5, dt);

  const speedLambda = targetSpeed > state.smoothSpeed ? 11.5 : 14.0;
  state.smoothSpeed = damp(state.smoothSpeed, targetSpeed, speedLambda, dt);
  if (state.smoothSpeed < 0.04 && targetSpeed === 0) {
    state.smoothSpeed = 0;
  }

  // Trigger brief sprint-stop recovery skid when braking sharply from a sprint
  if (
    targetSpeed < PLAYER_IDLE_SPEED_THRESHOLD &&
    state.maxRecentSpeed > 6.6 &&
    input.grounded &&
    !input.inWater &&
    !input.mounted &&
    state.stopSkidTimer <= 0.02
  ) {
    state.stopSkidTimer = 0.28;
    state.stopSkidSign = Math.sin(state.stridePhase) >= 0 ? 1 : -1;
    state.maxRecentSpeed = 0;
  }
  if (targetSpeed > 3.2) {
    state.maxRecentSpeed = Math.max(state.maxRecentSpeed * Math.exp(-1.5 * dt), state.smoothSpeed);
  } else {
    state.maxRecentSpeed = Math.max(0, state.maxRecentSpeed - dt * 14);
  }
  if (state.stopSkidTimer > 0) {
    state.stopSkidTimer = Math.max(0, state.stopSkidTimer - dt);
  }

  if (input.grounded && !state.wasGrounded) {
    state.landingSquash = 1.0;
  }
  state.wasGrounded = input.grounded;
  if (state.landingSquash > 0) {
    state.landingSquash = Math.max(0, state.landingSquash - dt * 4.8);
  }

  const targetWalkBlend =
    !input.mounted && input.grounded
      ? clamp((state.smoothSpeed - 0.16) / 2.8, 0, 1)
      : 0;
  const targetSprintBlend =
    !input.mounted && input.grounded && !input.inWater && input.sprintIntent
      ? clamp((state.smoothSpeed - 5.4) / 2.2, 0, 1)
      : 0;

  state.walkBlend = damp(state.walkBlend, targetWalkBlend, 12.5, dt);
  state.sprintBlend = damp(state.sprintBlend, targetSprintBlend, 10.5, dt);

  const yawDelta = wrapAngleDiff(input.yaw, state.prevYaw);
  state.prevYaw = input.yaw;
  const yawRate = clamp(yawDelta / dt, -7.5, 7.5);
  const targetBank =
    state.walkBlend > 0.15 || input.mounted
      ? clamp(-yawRate * (0.032 + state.sprintBlend * 0.042), -0.24, 0.24)
      : 0;
  state.turnBank = damp(state.turnBank, targetBank, 9.5, dt);

  const cadence = input.inWater
    ? 5.6
    : lerp(2.2, lerp(7.4, 11.4, state.sprintBlend), state.walkBlend);
  state.stridePhase += dt * cadence;

  // Detect footfalls for sprint foot dust on half-cycles (0, PI, 2*PI...)
  const halfCycle = Math.floor(state.stridePhase / Math.PI);
  let footDustSide: 'left' | 'right' | null = null;
  if (
    halfCycle !== state.prevStrideHalfCycle &&
    input.grounded &&
    !input.inWater &&
    !input.mounted &&
    state.sprintBlend > 0.48
  ) {
    footDustSide = halfCycle % 2 === 0 ? 'left' : 'right';
  }
  state.prevStrideHalfCycle = halfCycle;

  const atkSwing =
    input.attackTimer > 0 ? Math.sin((1 - input.attackTimer / 0.34) * Math.PI) * 1.4 : 0;
  const offSwing =
    input.offAttackTimer > 0 ? Math.sin((1 - input.offAttackTimer / 0.32) * Math.PI) * 1.35 : 0;
  const combatReady = input.combatHoldTimer > 0 ? 1 : 0;
  const drawnStance = input.combatHoldTimer > 0 ? 1 : input.weaponDrawn ? 0.72 : 0;

  let gait: GaitMode = 'idle';
  const seatMode = input.seatMode ?? 'none';
  if (seatMode === 'carriage') gait = 'carriage';
  else if (seatMode === 'rowboat') gait = 'rowing';
  else if (seatMode === 'ship_helm') gait = 'helm';
  else if (input.mounted) gait = 'mounted';
  else if (!input.grounded) gait = 'air';
  else if (input.inWater && state.smoothSpeed > PLAYER_IDLE_SPEED_THRESHOLD) gait = 'swim';
  else if (state.sprintBlend > 0.42) gait = 'sprint';
  else if (state.walkBlend > 0.16) gait = 'walk';

  // Sitting inside/on a horse-drawn carriage: natural seated knees, reins grip, suspension sway
  if (seatMode === 'carriage') {
    const rideNorm = clamp(Math.abs(input.boatSpeed ?? state.smoothSpeed) / 10, 0, 1);
    const bumpPhase = input.rowPhase ?? state.stridePhase;
    const steer = input.steerInput ?? 0;
    const sway = Math.sin(bumpPhase * 1.1) * 0.045 * rideNorm;
    const bumpY = Math.sin(bumpPhase * 2.2) * 0.025 * rideNorm;
    state.capeAngle = damp(state.capeAngle, 0.08 + rideNorm * 0.25, 8.0, dt);
    state.capeVel = 0;
    return {
      gait,
      smoothSpeed: state.smoothSpeed,
      walkBlend: 0,
      sprintBlend: rideNorm * 0.5,
      pelvisYOffset: -0.26 + bumpY,
      pelvisYaw: 0,
      pelvisRoll: sway * 0.5 - steer * 0.04,
      torsoPitch: 0.06 + rideNorm * 0.08,
      torsoYaw: steer * 0.16,
      torsoRoll: sway - steer * 0.06,
      headPitch: -0.05,
      headYaw: steer * 0.22,
      headRoll: -sway * 0.5,
      capePitch: state.capeAngle,
      capeRoll: sway,
      leftThighPitch: -1.48,
      rightThighPitch: -1.48,
      leftThighRoll: 0.08,
      rightThighRoll: -0.08,
      leftKneePitch: 1.48,
      rightKneePitch: 1.48,
      leftShoulderPitch: -0.58,
      rightShoulderPitch: -0.62,
      leftShoulderRoll: 0.12,
      rightShoulderRoll: -0.12,
      leftElbowPitch: -0.52,
      rightElbowPitch: -0.52,
      fppBobX: Math.cos(bumpPhase) * 0.01 * rideNorm,
      fppBobY: bumpY * 0.6,
      footDustSide: null,
    };
  }

  // Rowing a boat: seated on bench, rhythmic stroke synced to boat speed (resting oars when stopped)
  if (seatMode === 'rowboat') {
    const boatSpdNorm = clamp(Math.abs(input.boatSpeed ?? 0) / 7.5, 0, 1);
    const phase = input.rowPhase ?? 0;
    const steer = input.steerInput ?? 0;
    const pullWave = Math.sin(phase) * boatSpdNorm;
    const liftWave = Math.cos(phase) * boatSpdNorm;
    const lean = -0.1 + pullWave * 0.34;
    state.capeAngle = damp(state.capeAngle, 0.1 + boatSpdNorm * 0.35, 8.0, dt);
    state.capeVel = 0;
    return {
      gait,
      smoothSpeed: Math.abs(input.boatSpeed ?? 0),
      walkBlend: 0,
      sprintBlend: boatSpdNorm,
      pelvisYOffset: -0.28 + Math.max(0, liftWave) * 0.025,
      pelvisYaw: steer * 0.12,
      pelvisRoll: -steer * 0.12 * (0.4 + 0.6 * boatSpdNorm),
      torsoPitch: lean,
      torsoYaw: -steer * 0.14,
      torsoRoll: -steer * 0.1 * (0.4 + 0.6 * boatSpdNorm),
      headPitch: -lean * 0.55,
      headYaw: -steer * 0.18,
      headRoll: steer * 0.06,
      capePitch: state.capeAngle,
      capeRoll: -steer * 0.1,
      leftThighPitch: -1.45,
      rightThighPitch: -1.45,
      leftThighRoll: 0.12,
      rightThighRoll: -0.12,
      leftKneePitch: 1.42,
      rightKneePitch: 1.42,
      leftShoulderPitch: -0.68 - pullWave * 0.55,
      rightShoulderPitch: -0.68 - pullWave * 0.55,
      leftShoulderRoll: 0.24,
      rightShoulderRoll: -0.24,
      leftElbowPitch: -0.68 + liftWave * 0.32,
      rightElbowPitch: -0.68 + liftWave * 0.32,
      fppBobX: steer * 0.015,
      fppBobY: pullWave * 0.02,
      footDustSide: null,
    };
  }

  // Ship helm stance: balanced wide footing with subtle sea-swell lean
  if (seatMode === 'ship_helm') {
    const seaNorm = clamp(Math.abs(input.boatSpeed ?? 0) / 10, 0, 1);
    const steer = input.steerInput ?? 0;
    const sway = Math.sin(input.rowPhase ?? state.stridePhase * 0.4) * 0.04;
    state.capeAngle = damp(state.capeAngle, 0.22 + seaNorm * 0.55, 8.0, dt);
    state.capeVel = 0;
    return {
      gait,
      smoothSpeed: Math.abs(input.boatSpeed ?? 0),
      walkBlend: 0,
      sprintBlend: seaNorm,
      pelvisYOffset: -0.02,
      pelvisYaw: 0,
      pelvisRoll: sway - steer * 0.05,
      torsoPitch: 0.08 + seaNorm * 0.06,
      torsoYaw: steer * 0.24,
      torsoRoll: sway * 0.6,
      headPitch: -0.04,
      headYaw: steer * 0.18,
      headRoll: -sway * 0.4,
      capePitch: state.capeAngle,
      capeRoll: sway * 1.4,
      leftThighPitch: -0.08,
      rightThighPitch: 0.08,
      leftThighRoll: 0.16,
      rightThighRoll: -0.16,
      leftKneePitch: 0.18,
      rightKneePitch: 0.12,
      leftShoulderPitch: -0.58 - steer * 0.14,
      rightShoulderPitch: -0.58 + steer * 0.14,
      leftShoulderRoll: 0.16,
      rightShoulderRoll: -0.16,
      leftElbowPitch: -0.45,
      rightElbowPitch: -0.45,
      fppBobX: 0,
      fppBobY: sway * 0.25,
      footDustSide: null,
    };
  }

  // Mounted rider pose: straddled saddle legs, reins posture, turn bank, gait-synced bounce
  if (input.mounted) {
    const rideSpeedNorm = clamp(state.smoothSpeed / 14, 0, 1);
    const rideBounce = Math.sin(state.stridePhase * 1.6) * 0.04 * rideSpeedNorm;
    const leanFwd = 0.12 + rideSpeedNorm * 0.22;
    const capeTarget = 0.24 + rideSpeedNorm * 0.68;
    state.capeAngle = damp(state.capeAngle, capeTarget, 8.5, dt);
    state.capeVel = 0;
    return {
      gait,
      smoothSpeed: state.smoothSpeed,
      walkBlend: 0,
      sprintBlend: rideSpeedNorm,
      pelvisYOffset: -0.06 + rideBounce,
      pelvisYaw: 0,
      pelvisRoll: state.turnBank * 0.85,
      torsoPitch: leanFwd,
      torsoYaw: -state.turnBank * 0.35,
      torsoRoll: state.turnBank * 0.52,
      headPitch: -leanFwd * 0.65,
      headYaw: -state.turnBank * 0.8,
      headRoll: -state.turnBank * 0.35,
      capePitch: state.capeAngle,
      capeRoll: state.turnBank * 0.85,
      scarfPitch: clamp(state.capeAngle * 1.15, 0.08, 1.3),
      scarfYaw: clamp(-state.turnBank * 0.9, -0.4, 0.4),
      leftThighPitch: -0.68,
      rightThighPitch: -0.68,
      leftThighRoll: 0.34,
      rightThighRoll: -0.34,
      leftKneePitch: 0.88,
      rightKneePitch: 0.88,
      leftShoulderPitch: -0.52 - offSwing,
      rightShoulderPitch: (input.weaponDrawn ? -0.32 : -0.56) - atkSwing,
      leftShoulderRoll: 0.16,
      rightShoulderRoll: -0.16 - (input.weaponDrawn ? 0.08 : 0),
      leftElbowPitch: -0.52,
      rightElbowPitch: input.weaponDrawn ? -0.42 : -0.58,
      fppBobX: Math.cos(state.stridePhase) * 0.015 * rideSpeedNorm,
      fppBobY: Math.sin(state.stridePhase * 2) * 0.028 * rideSpeedNorm,
      footDustSide: null,
    };
  }

  // Dedicated swimming pose (deep water): horizontal lean, flutter kick, sweeping stroke arms
  if (input.isSwimming) {
    const swimNorm = clamp(state.smoothSpeed / 3.6, 0, 1);
    const strokePhase = state.stridePhase * 0.92;
    const kickL = Math.sin(strokePhase * 2.1) * lerp(0.18, 0.46, swimNorm);
    const kickR = -kickL;
    const armSweep = Math.sin(strokePhase);
    const capeTarget = 0.32 + swimNorm * 0.48 + Math.sin(strokePhase * 1.6) * 0.08;
    state.capeAngle = damp(state.capeAngle, capeTarget, 6.5, dt);
    state.capeVel = 0;
    return {
      gait: swimNorm > 0.08 ? 'swim' : 'idle',
      smoothSpeed: state.smoothSpeed,
      walkBlend: swimNorm,
      sprintBlend: 0,
      pelvisYOffset: Math.sin(strokePhase) * 0.045,
      pelvisYaw: Math.sin(strokePhase) * 0.06 * swimNorm,
      pelvisRoll: state.turnBank * 0.65,
      torsoPitch: lerp(0.24, 0.88, swimNorm),
      torsoYaw: -Math.sin(strokePhase) * 0.08 * swimNorm,
      torsoRoll: state.turnBank * 0.55,
      headPitch: lerp(-0.14, -0.58, swimNorm),
      headYaw: -state.turnBank * 0.6,
      headRoll: -state.turnBank * 0.3,
      capePitch: state.capeAngle,
      capeRoll: state.turnBank * 0.7,
      leftThighPitch: kickL,
      rightThighPitch: kickR,
      leftKneePitch: Math.max(0, -kickL) * 0.48 + 0.12,
      rightKneePitch: Math.max(0, -kickR) * 0.48 + 0.12,
      leftShoulderPitch: lerp(-0.35, -1.05 + armSweep * 0.68, swimNorm) - offSwing,
      rightShoulderPitch: lerp(-0.35, -1.05 - armSweep * 0.68, swimNorm) - atkSwing,
      leftShoulderRoll: 0.28 + Math.max(0, armSweep) * 0.32 * swimNorm,
      rightShoulderRoll: -0.28 - Math.max(0, -armSweep) * 0.32 * swimNorm,
      leftElbowPitch: -0.45 - Math.max(0, -armSweep) * 0.32 * swimNorm,
      rightElbowPitch: -0.45 - Math.max(0, armSweep) * 0.32 * swimNorm,
      fppBobX: Math.sin(strokePhase) * 0.025 * swimNorm,
      fppBobY: Math.cos(strokePhase * 2) * 0.022 * swimNorm,
      footDustSide: null,
    };
  }

  // Airborne jump/fall pose
  if (!input.grounded) {
    const capeTarget = 0.56;
    state.capeAngle = damp(state.capeAngle, capeTarget, 7.5, dt);
    return {
      gait,
      smoothSpeed: state.smoothSpeed,
      walkBlend: state.walkBlend,
      sprintBlend: state.sprintBlend,
      pelvisYOffset: 0.02,
      pelvisYaw: 0,
      pelvisRoll: state.turnBank * 0.5,
      torsoPitch: 0.14,
      torsoYaw: 0,
      torsoRoll: state.turnBank * 0.35,
      headPitch: -0.06,
      headYaw: 0,
      capePitch: state.capeAngle,
      leftThighPitch: 0.52,
      rightThighPitch: -0.34,
      leftKneePitch: 0.62,
      rightKneePitch: 0.36,
      leftShoulderPitch: -0.58 - offSwing,
      rightShoulderPitch: -0.42 - atkSwing,
      leftShoulderRoll: 0.24,
      rightShoulderRoll: -0.24,
      leftElbowPitch: -0.52,
      rightElbowPitch: -0.56,
      fppBobX: 0,
      fppBobY: 0,
      footDustSide: null,
    };
  }

  // Skid recovery offset when braking from sprint
  const skidWeight = state.stopSkidTimer > 0 ? clamp(state.stopSkidTimer / 0.28, 0, 1) : 0;
  const skidDrop = skidWeight * -0.085;
  const skidLean = skidWeight * -0.14; // Brief upright/backward brace into the stop step
  const landDrop = state.landingSquash * -0.08;

  // Walk + Sprint phase curves & idle combat readiness
  const wb = state.walkBlend;
  const sb = state.sprintBlend;
  const breath = Math.sin(state.stridePhase * 0.9);
  const idleWeight = 1 - wb;
  const lowStanceWeight = drawnStance * idleWeight;
  const idlePelvisY = breath * 0.012 - lowStanceWeight * 0.055;
  const idleArmPitch = breath * 0.035;

  const sL = shapedSin(state.stridePhase);
  const sR = -sL;
  const stepAmp = lerp(0.56, 0.94, sb) * wb;

  const skidThighL = skidWeight * 0.42 * state.stopSkidSign;
  const skidThighR = skidWeight * -0.34 * state.stopSkidSign;

  const leftThighPitch = sL * stepAmp + skidThighL - lowStanceWeight * 0.18;
  const rightThighPitch = sR * stepAmp + skidThighR + lowStanceWeight * 0.2;

  // Knee bends naturally during swing-through (thigh moving forward/up) + light heel cushion + combat brace
  const swingLiftL = clamp(-Math.cos(state.stridePhase), 0, 1);
  const swingLiftR = clamp(Math.cos(state.stridePhase), 0, 1);
  const kneeAmp = lerp(0.58, 1.05, sb) * wb;
  const leftKneePitch =
    swingLiftL * kneeAmp + Math.max(0, -sL) * 0.18 * wb + skidWeight * 0.34 + state.landingSquash * 0.38 + lowStanceWeight * 0.24;
  const rightKneePitch =
    swingLiftR * kneeAmp + Math.max(0, -sR) * 0.18 * wb + skidWeight * 0.28 + state.landingSquash * 0.38 + lowStanceWeight * 0.22;

  // Pelvis vertical bounce (2x stride cadence) & lower COG during sprint
  const walkBounce = (Math.abs(Math.cos(state.stridePhase)) - 0.5) * lerp(0.055, 0.095, sb) * wb;
  const sprintCogDrop = -0.075 * sb;
  const pelvisYOffset =
    lerp(idlePelvisY, walkBounce + sprintCogDrop, wb) + skidDrop + landDrop;

  // Counter-rotating pelvis & upper torso yaw (ghost-of-tsushima / manhwa weight transfer)
  const pelvisYaw = sL * lerp(0.08, 0.15, sb) * wb - lowStanceWeight * 0.12;
  const torsoYaw = -pelvisYaw * 1.28 + -state.turnBank * 0.45 + lowStanceWeight * 0.24;
  const torsoPitch =
    lerp(0.02 + lowStanceWeight * 0.09, lerp(0.09, 0.41, sb), wb) + (state.accelLean ?? 0) + skidLean + state.landingSquash * 0.12;
  const pelvisRoll = sL * 0.03 * wb + state.turnBank * 0.68;
  const torsoRoll = -sL * 0.025 * wb + state.turnBank * 0.52;

  // Head subtly stabilizes against torso lean & counter-tilts into turns
  const headPitch = -torsoPitch * 0.58 + breath * 0.015 * idleWeight;
  const headYaw = -torsoYaw * 0.35 - state.turnBank * 0.75 - lowStanceWeight * 0.12;
  const headRoll = -state.turnBank * 0.42;

  // Spring-damped cape/cloak & neck scarf drag backward proportionally with speed & subtle lateral sway
  const capeTarget =
    0.12 +
    wb * 0.18 +
    sb * 0.52 +
    Math.max(0, state.accelLean ?? 0) * 1.45 +
    Math.sin(state.stridePhase * 1.35) * 0.06 * wb +
    skidWeight * 0.18 +
    lowStanceWeight * 0.06;
  const capeSpringK = 68;
  const capeDamping = 9.2;
  let capeVel = state.capeVel ?? 0;
  capeVel += ((capeTarget - state.capeAngle) * capeSpringK - capeVel * capeDamping) * dt;
  state.capeAngle = clamp(state.capeAngle + capeVel * dt, 0.02, 1.08);
  state.capeVel = capeVel;
  const capeRoll = clamp(state.turnBank * 0.95 + sL * 0.05 * wb, -0.32, 0.32);
  const scarfPitch = clamp(
    state.capeAngle * 1.18 + sb * 0.16 + Math.sin(state.stridePhase * 1.85) * (0.04 + sb * 0.08),
    0.05,
    1.35,
  );
  const scarfYaw = clamp(-capeRoll * 1.1 + Math.cos(state.stridePhase * 1.5) * (0.03 + wb * 0.05), -0.45, 0.45);

  const removeTimer = Math.max(0, input.removeBlockTimer ?? 0);
  const removeReach = removeTimer > 0 ? Math.sin((1 - Math.min(1, removeTimer / 0.24)) * Math.PI) * 0.72 : 0;
  const aimBias = input.aimFocused ? 1 : 0;

  // Arms: natural pendulum swing opposing legs; hand-near-hilt combat idle; swept-back sword sprint
  const armPendulumAmp = lerp(0.46, 0.86, sb) * wb;
  const combatArmBias = combatReady * -0.22;
  const leftShoulderPitch =
    idleArmPitch * idleWeight -
    lowStanceWeight * 0.28 -
    sL * armPendulumAmp +
    combatArmBias * 0.7 -
    aimBias * 0.08 -
    removeReach * 0.52 -
    offSwing;
  const swordSprintSweep = input.weaponDrawn ? sb * 0.56 : 0;
  const rightWalkArm =
    -idleArmPitch * idleWeight -
    lowStanceWeight * 0.38 +
    sL * armPendulumAmp * (input.weaponDrawn ? 1 - sb * 0.55 : 1) +
    swordSprintSweep +
    combatArmBias -
    aimBias * 0.14 -
    removeReach * 0.78;
  const rightShoulderPitch = rightWalkArm - atkSwing;

  const baseElbow = lerp(-0.16, -0.96, sb) * wb - combatReady * 0.28;
  const elbowPumpL = clamp(sL, -0.4, 1) * -0.25 * wb;
  const elbowPumpR = clamp(sR, -0.4, 1) * -0.25 * wb;
  const leftElbowPitch = baseElbow + elbowPumpL - lowStanceWeight * 0.44 - removeReach * 0.35 - offSwing * 0.35;
  const rightElbowPitch =
    (input.weaponDrawn && sb > 0.35 ? lerp(baseElbow, -0.32, sb) : baseElbow + elbowPumpR) -
    lowStanceWeight * 0.64 -
    aimBias * 0.18 -
    removeReach * 0.45 -
    atkSwing * 0.35;

  return {
    gait,
    smoothSpeed: state.smoothSpeed,
    walkBlend: wb,
    sprintBlend: sb,
    pelvisYOffset,
    pelvisYaw,
    pelvisRoll,
    torsoPitch,
    torsoYaw,
    torsoRoll,
    headPitch,
    headYaw,
    headRoll,
    capePitch: state.capeAngle,
    capeRoll,
    scarfPitch,
    scarfYaw,
    leftThighPitch,
    rightThighPitch,
    leftKneePitch,
    rightKneePitch,
    leftShoulderPitch,
    rightShoulderPitch,
    leftShoulderRoll: 0.08 + sb * 0.08 + drawnStance * 0.07,
    rightShoulderRoll: -0.08 - sb * 0.08 - drawnStance * 0.09,
    leftElbowPitch,
    rightElbowPitch,
    fppBobX: Math.sin(state.stridePhase) * lerp(0.018, 0.032, sb) * wb,
    fppBobY: Math.abs(Math.cos(state.stridePhase)) * lerp(0.035, 0.068, sb) * wb,
    footDustSide,
  };
}

export function computeSlopePitchRoll(
  yaw: number,
  hFront: number,
  hBack: number,
  hLeft: number,
  hRight: number,
  halfExtent: number,
): { pitch: number; roll: number } {
  void yaw;
  const span = Math.max(0.4, halfExtent * 2);
  // In rig local space: +Z is forward, +X is left, +Y is up (Three.js right-handed).
  // Higher front terrain tilts nose (+Z) upward (negative X rotation).
  const rawPitch = Math.atan2(hBack - hFront, span);
  // Higher left terrain tilts left side (+X) upward / right side (-X) downward (positive Z rotation).
  const rawRoll = Math.atan2(hLeft - hRight, span);
  return {
    pitch: clamp(rawPitch, -0.42, 0.42),
    roll: clamp(rawRoll, -0.34, 0.34),
  };
}

export function createQuadrupedAnimState(x: number, z: number, yaw: number, phaseOffset = 0): QuadrupedAnimState {
  return {
    prevX: x,
    prevZ: z,
    prevYaw: yaw,
    hasPrevPos: true,
    smoothSpeed: 0,
    speedBlend: 0,
    gallopBlend: 0,
    stridePhase: phaseOffset,
    idleTime: phaseOffset,
    slopePitch: 0,
    slopeRoll: 0,
    turnBank: 0,
  };
}

export function stepQuadrupedLocomotion(input: QuadrupedAnimInput): QuadrupedPoseOutput {
  const { state } = input;
  const dt = Math.max(0.0001, Math.min(0.08, input.dt));

  const rawDist = state.hasPrevPos
    ? Math.hypot(input.x - state.prevX, input.z - state.prevZ)
    : 0;
  const rawInstSpeed = rawDist / dt;
  // Ignore teleport/respawn/fast-travel jumps so animals never burst into a phantom gallop
  const instSpeed = rawInstSpeed > 28 ? 0 : rawInstSpeed;
  state.prevX = input.x;
  state.prevZ = input.z;
  state.hasPrevPos = true;

  const yawDelta = wrapAngleDiff(input.yaw, state.prevYaw);
  state.prevYaw = input.yaw;
  const yawRate = clamp(yawDelta / dt, -6, 6);

  state.smoothSpeed =
    rawInstSpeed > 28
      ? 0
      : damp(state.smoothSpeed, instSpeed, instSpeed > state.smoothSpeed ? 10 : 12, dt);

  const cadenceScale = input.walkCadenceScale ?? 1.0;
  const gallopThreshold = input.gallopThreshold ?? 3.6;

  const activeMove = !input.inDeepWater && state.smoothSpeed > QUADRUPED_IDLE_SPEED_THRESHOLD;
  const targetSpeedBlend = input.inDeepWater
    ? 0.55
    : activeMove
      ? clamp((state.smoothSpeed - QUADRUPED_IDLE_SPEED_THRESHOLD) / 1.4, 0, 1)
      : 0;
  const targetGallopBlend =
    !input.inDeepWater && state.smoothSpeed > gallopThreshold
      ? clamp((state.smoothSpeed - gallopThreshold) / 2.6, 0, 1)
      : 0;

  state.speedBlend = damp(state.speedBlend, targetSpeedBlend, 9.0, dt);
  state.gallopBlend = damp(state.gallopBlend, targetGallopBlend, 8.0, dt);

  const isIdle = state.speedBlend < 0.08 && !input.inDeepWater;

  // Slope alignment (damped smoothly so hills look natural; flat in deep water)
  let targetSlopePitch = 0;
  let targetSlopeRoll = 0;
  if (!input.inDeepWater && input.grounded && input.groundHeights) {
    const slope = computeSlopePitchRoll(
      input.yaw,
      input.groundHeights.front,
      input.groundHeights.back,
      input.groundHeights.left,
      input.groundHeights.right,
      input.groundHeights.halfExtent,
    );
    targetSlopePitch = slope.pitch;
    targetSlopeRoll = slope.roll;
  } else if (!input.grounded) {
    targetSlopePitch = -0.18;
  }
  state.slopePitch = damp(state.slopePitch, targetSlopePitch, 7.5, dt);
  state.slopeRoll = damp(state.slopeRoll, targetSlopeRoll, 7.5, dt);

  const targetBank = state.speedBlend > 0.25 ? clamp(-yawRate * 0.032, -0.18, 0.18) : 0;
  state.turnBank = damp(state.turnBank, targetBank, 8.5, dt);

  state.idleTime += dt;
  const cadence = input.inDeepWater
    ? 7.2
    : (4.6 + clamp(state.smoothSpeed, 0, 14) * 1.15) * cadenceScale;
  if (state.speedBlend > 0.03 || input.inDeepWater) {
    state.stridePhase += dt * cadence;
  }

  // Idle breathing, head scan, ear twitch, and tail swish (smoothly attenuated as speedBlend rises)
  const idleWeight = 1 - state.speedBlend;
  const breathWave = Math.sin(state.idleTime * 2.1);
  const scanYaw =
    (Math.sin(state.idleTime * 0.65) * 0.24 + Math.sin(state.idleTime * 1.45) * 0.09) * idleWeight;
  const scanPitch = Math.sin(state.idleTime * 0.92 + 0.8) * 0.08 * idleWeight;

  const earPulse = Math.pow(Math.max(0, Math.sin(state.idleTime * 2.9)), 8);
  const earLeftFlick = earPulse * 0.26 + (input.aggro ? -0.18 : 0);
  const earRightFlick =
    Math.pow(Math.max(0, Math.sin(state.idleTime * 2.9 + 1.1)), 8) * 0.24 + (input.aggro ? -0.18 : 0);

  // Staggered diagonal trot phases vs asymmetric gallop phases for [BL, BR, FL, FR]
  const walkPhases: [number, number, number, number] = [0, Math.PI, Math.PI * 0.86, Math.PI * 1.86];
  const gallopPhases: [number, number, number, number] = [0, 0.44, Math.PI + 0.16, Math.PI + 0.62];

  const legUpperPitch: [number, number, number, number] = [0, 0, 0, 0];
  const legLowerPitch: [number, number, number, number] = [0, 0, 0, 0];

  const swimAtten = input.inDeepWater ? 0.82 : 1.0;
  const upperAmp = lerp(0.46, 0.72, state.gallopBlend) * state.speedBlend * swimAtten;

  for (let i = 0; i < 4; i++) {
    const legPhase = lerp(walkPhases[i], gallopPhases[i], state.gallopBlend);
    const theta = state.stridePhase + legPhase;
    const swing = shapedSin(theta);
    legUpperPitch[i] = swing * upperAmp;
    // Knee/hock curls back as the leg sweeps forward
    const lift = clamp(-Math.cos(theta), 0, 1);
    const isHind = i < 2;
    legLowerPitch[i] = (isHind ? -lift : lift) * lerp(0.38, 0.68, state.gallopBlend) * state.speedBlend;
  }

  // Spine bounce & pitch during gallop/trot
  const gallopPitch = Math.cos(state.stridePhase) * 0.11 * state.gallopBlend * state.speedBlend;
  const trotBob = Math.abs(Math.sin(state.stridePhase)) * 0.042 * state.speedBlend;
  const breathY = breathWave * 0.012 * idleWeight;

  const headBob = Math.sin(state.stridePhase + 0.4) * lerp(0.055, 0.11, state.gallopBlend) * state.speedBlend;
  const headYaw = clamp((input.lookOffsetYaw ?? 0) * 0.55 + scanYaw - state.turnBank * 0.75, -0.58, 0.58);
  const tailWagSpeed = input.aggro ? 8.5 : 3.2 + state.speedBlend * 4.0;
  const tailYaw = Math.sin(state.idleTime * tailWagSpeed) * (0.16 + state.speedBlend * 0.18);
  const tailPitch = -0.15 * state.speedBlend + Math.cos(state.stridePhase) * 0.12 * state.gallopBlend;

  const graze = clamp(input.grazeBlend ?? 0, 0, 1) * idleWeight;
  const grazeNibble = graze * Math.sin(state.idleTime * 4.6) * 0.045;
  const neckPitch = headBob * 0.55 + (input.aggro ? 0.12 : 0) + graze * 0.58;
  const headPitch = headBob + scanPitch - state.slopePitch * 0.35 + graze * 0.34 + grazeNibble;

  return {
    speedBlend: state.speedBlend,
    gallopBlend: state.gallopBlend,
    isIdle,
    bodyYOffset: trotBob + breathY,
    bodyPitch: state.slopePitch + gallopPitch,
    bodyRoll: state.slopeRoll + state.turnBank,
    bodyBreathScale: 1 + breathWave * 0.022 * idleWeight,
    neckPitch,
    headPitch,
    headYaw,
    tailPitch,
    tailYaw,
    earLeftFlick,
    earRightFlick,
    legUpperPitch,
    legLowerPitch,
  };
}

export type AnimalAiState = 'idle_graze' | 'wander' | 'alert' | 'flee' | 'attack';

export interface AnimalAiInput {
  state: AnimalAiState;
  timer: number;
  isPredator: boolean;
  isFlying: boolean;
  distToPlayer: number;
  aggro: boolean;
  herdAlertActive: boolean;
  dt: number;
  phase: number;
}

export interface AnimalAiOutput {
  state: AnimalAiState;
  timer: number;
  grazeBlendTarget: number;
  shouldTriggerHerdAlert: boolean;
  moveSpeedScale: number;
  lookAtPlayer: boolean;
}

/**
 * Lightweight natural wildlife state machine (Idle/Graze -> Calm Wander -> Alert -> Flee / Attack).
 * Herd prey briefly cascade into flee/alert when a nearby companion spooks.
 */
export function stepAnimalAiState(input: AnimalAiInput): AnimalAiOutput {
  const dt = Math.max(0.0001, Math.min(0.08, input.dt));
  let state = input.state;
  let timer = Math.max(0, input.timer - dt);
  let shouldTriggerHerdAlert = false;

  if (input.isFlying) {
    return {
      state: 'wander',
      timer: 1,
      grazeBlendTarget: 0,
      shouldTriggerHerdAlert: false,
      moveSpeedScale: 1,
      lookAtPlayer: false,
    };
  }

  if (input.isPredator) {
    if (input.aggro) {
      return {
        state: 'attack',
        timer: 0.6,
        grazeBlendTarget: 0,
        shouldTriggerHerdAlert: false,
        moveSpeedScale: 1,
        lookAtPlayer: true,
      };
    }
    if (input.distToPlayer < 13.5) {
      return {
        state: 'alert',
        timer: 1.4,
        grazeBlendTarget: 0,
        shouldTriggerHerdAlert: false,
        moveSpeedScale: 0,
        lookAtPlayer: true,
      };
    }
  } else {
    const fleeTrigger =
      input.aggro ||
      input.distToPlayer < 6.4 ||
      (input.herdAlertActive && input.distToPlayer < 16.0);
    if (fleeTrigger) {
      if (state !== 'flee') {
        shouldTriggerHerdAlert = !input.herdAlertActive || input.distToPlayer < 6.4;
        timer = 2.6 + (Math.abs(Math.sin(input.phase * 3.1)) * 1.6);
      }
      return {
        state: 'flee',
        timer: Math.max(timer, 0.8),
        grazeBlendTarget: 0,
        shouldTriggerHerdAlert,
        moveSpeedScale: 1.95,
        lookAtPlayer: false,
      };
    }
    if (state === 'flee' && timer > 0 && input.distToPlayer < 18.0) {
      return {
        state: 'flee',
        timer,
        grazeBlendTarget: 0,
        shouldTriggerHerdAlert: false,
        moveSpeedScale: 1.75,
        lookAtPlayer: false,
      };
    }
    if (input.distToPlayer < 13.2) {
      return {
        state: 'alert',
        timer: 1.2,
        grazeBlendTarget: 0,
        shouldTriggerHerdAlert: false,
        moveSpeedScale: 0,
        lookAtPlayer: true,
      };
    }
  }

  // Calm cycle between grazing and wandering
  if (state !== 'idle_graze' && state !== 'wander') {
    state = Math.sin(input.phase * 1.7) > 0 ? 'idle_graze' : 'wander';
    timer = 3.2 + Math.abs(Math.cos(input.phase * 2.3)) * 3.0;
  } else if (timer <= 0) {
    state = state === 'idle_graze' ? 'wander' : 'idle_graze';
    timer = state === 'idle_graze'
      ? 3.4 + Math.abs(Math.sin(input.phase * 1.9)) * 2.8
      : 4.5 + Math.abs(Math.cos(input.phase * 1.3)) * 3.6;
  }

  return {
    state,
    timer,
    grazeBlendTarget: state === 'idle_graze' ? 1 : 0,
    shouldTriggerHerdAlert: false,
    moveSpeedScale: state === 'wander' ? 1 : 0,
    lookAtPlayer: false,
  };
}

/**
 * Dampens vertical camera bob so stride cadence never shakes the entire viewport,
 * scaling back amplitude sharply during sprint and mounting.
 */
export function dampCameraBob(rawBobY: number, sprintBlend: number, mounted: boolean): number {
  const maxAmp = mounted ? 0.01 : lerp(0.014, 0.008, clamp(sprintBlend, 0, 1));
  return clamp(rawBobY * (mounted ? 0.18 : lerp(0.28, 0.12, clamp(sprintBlend, 0, 1))), -maxAmp, maxAmp);
}

export interface SmoothCameraFollowState {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  smoothedPlayerY: number;
  initialized: boolean;
}

export function createSmoothCameraFollowState(): SmoothCameraFollowState {
  return {
    posX: 0,
    posY: 0,
    posZ: 0,
    lookX: 0,
    lookY: 0,
    lookZ: 0,
    smoothedPlayerY: 0,
    initialized: false,
  };
}

/**
 * Delta-time exponential camera follow damping with separated horizontal/vertical smoothing.
 * Keeps lookAt smoothly tracked alongside camera position so pitch/yaw never wobble against lag.
 */
export function stepSmoothedCameraFollow(
  state: SmoothCameraFollowState,
  targetPosX: number,
  targetPosY: number,
  targetPosZ: number,
  targetLookX: number,
  targetLookY: number,
  targetLookZ: number,
  dt: number,
  posLambdaXZ: number,
  posLambdaY: number,
  lookLambdaXZ: number,
  lookLambdaY: number,
): void {
  const safeDt = Math.max(0.0001, Math.min(0.08, dt));
  if (!state.initialized) {
    state.posX = targetPosX;
    state.posY = targetPosY;
    state.posZ = targetPosZ;
    state.lookX = targetLookX;
    state.lookY = targetLookY;
    state.lookZ = targetLookZ;
    state.initialized = true;
    return;
  }
  state.posX = damp(state.posX, targetPosX, posLambdaXZ, safeDt);
  state.posZ = damp(state.posZ, targetPosZ, posLambdaXZ, safeDt);
  state.posY = damp(state.posY, targetPosY, posLambdaY, safeDt);
  state.lookX = damp(state.lookX, targetLookX, lookLambdaXZ, safeDt);
  state.lookZ = damp(state.lookZ, targetLookZ, lookLambdaXZ, safeDt);
  state.lookY = damp(state.lookY, targetLookY, lookLambdaY, safeDt);
}

export type CameraAngleMode = 'tpp' | 'front' | 'fpp';

export function normalizeCameraMode(raw: unknown): CameraAngleMode {
  if (raw === 'front' || raw === 'fpp' || raw === 'tpp') {
    return raw;
  }
  return 'tpp';
}

/**
 * Cycles camera angle in Minecraft-style order: Back (tpp) -> Front (front) -> First-Person (fpp) -> Back (tpp).
 */
export function cycleCameraMode(current: CameraAngleMode): CameraAngleMode {
  if (current === 'tpp') return 'front';
  if (current === 'front') return 'fpp';
  return 'tpp';
}

export interface BackFollowCameraInput {
  cameraMode: CameraAngleMode;
  camYaw: number;
  playerYaw: number;
  isMoving: boolean;
  /** Local horizontal movement input (-1 left .. +1 right). */
  localMoveX: number;
  /** Local forward/back movement input (-1 forward .. +1 backward). */
  localMoveZ: number;
  /** True during manual mouse drag, pointer lock, free-look, touch swipe, or short cooldown after manual rotation. */
  manualLookActive: boolean;
  dt: number;
  followRate?: number;
  maxTurnSpeed?: number;
}

/**
 * Smoothly aligns the Back ('tpp') camera yaw behind playerYaw when moving left/right
 * so the camera continues showing the hero's back along the travel direction.
 * Never spins during pure backpedaling or fights manual look input.
 */
export function stepBackFollowCameraYaw(input: BackFollowCameraInput): number {
  const {
    cameraMode,
    camYaw,
    playerYaw,
    isMoving,
    localMoveX,
    localMoveZ,
    manualLookActive,
    dt,
    followRate = 3.2,
    maxTurnSpeed = 2.0,
  } = input;

  if (cameraMode !== 'tpp' || !isMoving || manualLookActive) return camYaw;
  const safeDt = Math.max(0, Math.min(0.1, dt));
  if (safeDt <= 0) return camYaw;

  const absX = Math.abs(localMoveX);
  // Skip pure straight forward/backpedal so walking straight never jitters and backing up never spins.
  if (absX < 0.08 && localMoveZ >= -0.05) return camYaw;
  if (localMoveZ > 0.45 && absX < 0.25) return camYaw;

  const targetCamYaw = playerYaw + Math.PI;
  const diff = wrapAngleDiff(targetCamYaw, camYaw);
  if (Math.abs(diff) < 0.002) return camYaw;

  // When moving diagonally/sideways, smoothly arc behind the hero's back capped at a comfortable RPG turn speed.
  const rawStep = diff * (1 - Math.exp(-followRate * safeDt));
  const maxStep = maxTurnSpeed * safeDt;
  const clampedStep = Math.max(-maxStep, Math.min(maxStep, rawStep));
  return camYaw + clampedStep;
}

export type BackSwordCarryState =
  | 'back_idle'
  | 'back_run'
  | 'back_work'
  | 'back_swim'
  | 'back_mounted'
  | 'drawn';

export interface BackSwordInput {
  gait: GaitMode;
  walkBlend: number;
  sprintBlend: number;
  stridePhase: number;
  smoothSpeed: number;
  turnBank: number;
  torsoPitch: number;
  isDrawn: boolean;
  isWorking: boolean;
  isSwimming: boolean;
  isMountedOrSeated: boolean;
  drawBlend?: number;
}

export interface BackSwordPose {
  carryState: BackSwordCarryState;
  visibleOnBack: boolean;
  visibleInHand: boolean;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  drawBlend: number;
}

/**
 * Pure procedural pose solver for a back-carried sword across movement states.
 * In bodyGroup local space (+Z forward, -Z back, +X left, -X right, +Y up):
 * hilt rises over the right shoulder (-X, +Y) while the blade sweeps diagonally down-left (+X, -Y).
 * Keeps blade clear of cape flutter, pickaxe/tool swings, and streamlines along the spine when swimming.
 */
export function computeBackSwordPose(input: BackSwordInput): BackSwordPose {
  const wb = clamp(input.walkBlend, 0, 1);
  const sb = clamp(input.sprintBlend, 0, 1);
  const phase = input.stridePhase;
  const targetDraw = input.isDrawn ? 1 : 0;
  const drawBlend = clamp(input.drawBlend ?? targetDraw, 0, 1);

  if (input.isDrawn) {
    return {
      carryState: 'drawn',
      visibleOnBack: false,
      visibleInHand: true,
      posX: -0.02,
      posY: 0.14,
      posZ: -0.32,
      rotX: 0.08,
      rotY: 0.18,
      rotZ: 0.62,
      drawBlend,
    };
  }

  // Swimming: flatten/streamline blade closer along spine with damped water sway synced to swim kicks
  if (input.isSwimming || input.gait === 'swim') {
    const swimNorm = clamp(input.smoothSpeed / 3.6, 0, 1);
    const strokePhase = phase * 0.92;
    const kickSway = Math.sin(strokePhase * 2.1) * lerp(0.018, 0.06, swimNorm);
    const bob = Math.sin(strokePhase) * 0.018 * swimNorm;
    return {
      carryState: 'back_swim',
      visibleOnBack: true,
      visibleInHand: false,
      posX: 0.0 + kickSway * 0.25,
      posY: 0.12 + bob,
      posZ: -0.33 - swimNorm * 0.04,
      rotX: 0.08 + swimNorm * 0.12 + Math.cos(strokePhase * 2.1) * 0.025 * swimNorm,
      rotY: kickSway * 1.4,
      rotZ: lerp(0.14, 0.05, swimNorm) + Math.sin(strokePhase) * 0.045 * swimNorm,
      drawBlend,
    };
  }

  // Working / Mining / Building: stowed higher & shifted clear of right-arm pickaxe/tool swings
  if (input.isWorking) {
    const workBob = Math.sin(phase * 0.9) * 0.008;
    return {
      carryState: 'back_work',
      visibleOnBack: true,
      visibleInHand: false,
      posX: 0.14,
      posY: 0.17 + workBob,
      posZ: -0.38,
      rotX: 0.06 + clamp(input.torsoPitch, 0, 0.4) * 0.15,
      rotY: -0.06,
      rotZ: 0.3 + Math.sin(phase * 0.9) * 0.012,
      drawBlend,
    };
  }

  // Mounted / Carriage / Boat: balanced diagonal carry angled clear of saddle and boat bench
  if (input.isMountedOrSeated) {
    const rideNorm = clamp(input.smoothSpeed / 12, 0, 1);
    const rideBob = Math.sin(phase * 1.6) * 0.02 * rideNorm;
    return {
      carryState: 'back_mounted',
      visibleOnBack: true,
      visibleInHand: false,
      posX: -0.01,
      posY: 0.16 + rideBob,
      posZ: -0.39 - rideNorm * 0.08,
      rotX: 0.15 + rideNorm * 0.14,
      rotY: 0.18 + clamp(input.turnBank * 0.4, -0.14, 0.14),
      rotZ: 0.58 + Math.sin(phase * 1.6) * 0.025 * rideNorm,
      drawBlend,
    };
  }

  // Running / Sprinting: tilt forward with torso lean, stride-synced bounce, and cape clearance
  if (wb > 0.14 || sb > 0.08) {
    const strideBob = (Math.abs(Math.cos(phase)) - 0.5) * lerp(0.028, 0.056, sb) * wb;
    const strideTilt = Math.sin(phase) * lerp(0.032, 0.064, sb) * wb;
    return {
      carryState: 'back_run',
      visibleOnBack: true,
      visibleInHand: false,
      posX: -0.02 + Math.sin(phase) * 0.012 * wb,
      posY: 0.14 + strideBob - sb * 0.02,
      posZ: -0.40 - sb * 0.10 - wb * 0.02,
      rotX: 0.1 + sb * 0.22 + wb * 0.06 + Math.abs(Math.sin(phase)) * 0.035 * sb,
      rotY: 0.18 + clamp(-input.turnBank * 0.6, -0.18, 0.18),
      rotZ: 0.62 + strideTilt - sb * 0.07,
      drawBlend,
    };
  }

  // Idle: iconic diagonal back carry clear of cape & pauldrons with subtle breathing sway
  const breath = Math.sin(phase * 0.9);
  return {
    carryState: 'back_idle',
    visibleOnBack: true,
    visibleInHand: false,
    posX: -0.02,
    posY: 0.14 + breath * 0.008,
    posZ: -0.38,
    rotX: 0.08 + breath * 0.01,
    rotY: 0.18,
    rotZ: 0.62 + breath * 0.008,
    drawBlend,
  };
}



