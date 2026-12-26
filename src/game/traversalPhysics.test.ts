import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ATTACK_BUFFER_SEC,
  COYOTE_TIME_SEC,
  JUMP_BUFFER_SEC,
  computeJoystickVector,
  computePhysicsSubsteps,
  createAttackBufferState,
  createJumpAssistState,
  createSprintStaminaState,
  mapClientToLocal,
  mapScreenDeltaToLocal,
  queueAttackBuffer,
  queueJumpBuffer,
  resolveStepUpAndClimb,
  stepAttackBuffer,
  stepJumpAssistTimers,
  stepSprintStamina,
} from './traversalPhysics';

test('stepSprintStamina works grounded and swimming and recovers cleanly without getting stuck', () => {
  const state = createSprintStaminaState();

  // Sprints cleanly on demand
  const first = stepSprintStamina({
    state,
    sprintInput: true,
    isMoving: true,
    canSprint: true,
    dt: 0.05,
  });
  assert.equal(first.sprinting, true);
  assert.ok(first.speedMultiplier > 1.5);
  assert.ok(first.swimSpeedBoost > 1.3);

  // Drain until fatigued
  let enteredFatigued = false;
  for (let i = 0; i < 200; i++) {
    stepSprintStamina({
      state,
      sprintInput: true,
      isMoving: true,
      canSprint: true,
      dt: 0.05,
    });
    if (state.fatigued) {
      enteredFatigued = true;
      break;
    }
  }
  assert.equal(enteredFatigued, true);
  assert.equal(state.fatigued, true);

  // Recover quickly when resting or releasing Shift — never stuck off permanently!
  for (let i = 0; i < 20; i++) {
    stepSprintStamina({
      state,
      sprintInput: false,
      isMoving: false,
      canSprint: true,
      dt: 0.05,
    });
  }
  assert.equal(state.fatigued, false);
  const resumed = stepSprintStamina({
    state,
    sprintInput: true,
    isMoving: true,
    canSprint: true,
    dt: 0.05,
  });
  assert.equal(resumed.sprinting, true);
});

test('resolveStepUpAndClimb handles 1m block step-up and climbing taller walls with Space', () => {
  // Block step 1.0m tall at x >= 2
  const hasWall = (wx: number, _wz: number, footY: number) => wx >= 1.6 && footY < 1.0;
  const floorLookup = (wx: number) => ({ floorY: wx >= 1.6 ? 1.02 : 0.02, ceilingY: null });

  const stepped = resolveStepUpAndClimb({
    curX: 1.4,
    curZ: 0,
    curY: 0.02,
    vy: 0,
    nextX: 1.8,
    nextZ: 0,
    bodyRadius: 0.42,
    isMovingForward: true,
    jumpHeld: false,
    grounded: true,
    hasCollision: hasWall,
    getFloorAndCeiling: floorLookup,
    dt: 0.016,
  });
  assert.equal(stepped.steppedUp, true);
  assert.equal(stepped.x, 1.8);
  assert.ok(stepped.worldY >= 1.0);

  // Taller 2.2m wall requires climbing with jumpHeld
  const hasTallWall = (wx: number, _wz: number, footY: number) => wx >= 1.6 && footY < 2.2;
  const climbing = resolveStepUpAndClimb({
    curX: 1.4,
    curZ: 0,
    curY: 0.02,
    vy: 0,
    nextX: 1.8,
    nextZ: 0,
    bodyRadius: 0.42,
    isMovingForward: true,
    jumpHeld: true,
    grounded: false,
    hasCollision: hasTallWall,
    getFloorAndCeiling: () => ({ floorY: 2.22, ceilingY: null }),
    dt: 0.03,
  });
  assert.equal(climbing.climbing, true);
  assert.ok(climbing.worldY > 0.02);
});

test('coyote time, jump buffer, and physics substeps work reliably', () => {
  const ja = createJumpAssistState();
  // Grounded refreshes coyote
  stepJumpAssistTimers(ja, true, false, 0.016);
  assert.ok(ja.coyoteTimer > 0.1);

  // Walk slightly off ledge (not grounded) + press jump within coyote window -> should jump!
  queueJumpBuffer(ja);
  const canCoyoteJump = stepJumpAssistTimers(ja, false, false, 0.05);
  assert.equal(canCoyoteJump, true);

  // Landing right after buffered jump triggers jump!
  stepJumpAssistTimers(ja, false, true, 0.016); // clear
  queueJumpBuffer(ja);
  const bufferedLand = stepJumpAssistTimers(ja, true, false, 0.04);
  assert.equal(bufferedLand, true);

  // Substeps cap <= 1/60s and handle large spikes cleanly
  const subs = computePhysicsSubsteps(0.05);
  assert.equal(subs.length, 3);
  assert.ok(subs[0] <= 0.017);
  assert.equal(COYOTE_TIME_SEC, 0.12);
  assert.equal(JUMP_BUFFER_SEC, 0.12);
});

test('stepAttackBuffer queues swings while busy, fires when ready, and expires after 140ms', () => {
  const buf = createAttackBufferState();
  assert.equal(stepAttackBuffer(buf, true, 0.016), false);

  queueAttackBuffer(buf);
  assert.equal(buf.bufferTimer, ATTACK_BUFFER_SEC);
  assert.equal(stepAttackBuffer(buf, false, 0.05), false);
  assert.equal(stepAttackBuffer(buf, true, 0.016), true);
  assert.equal(buf.bufferTimer, 0);

  // Expire when window passes
  queueAttackBuffer(buf);
  assert.equal(stepAttackBuffer(buf, false, 0.08), false);
  assert.equal(stepAttackBuffer(buf, false, 0.08), false);
  assert.equal(stepAttackBuffer(buf, true, 0.016), false);
});

test('computeJoystickVector applies deadzone, smooth scaling, clamping, and sprint threshold', () => {
  const dead = computeJoystickVector(4, 3, 50); // dist 5 => norm 0.10 < 0.14
  assert.equal(dead.x, 0);
  assert.equal(dead.z, 0);
  assert.equal(dead.sprinting, false);

  const walk = computeJoystickVector(0, -25, 50); // norm 0.50
  assert.equal(walk.x, 0);
  assert.ok(walk.z < -0.35 && walk.z > -0.5);
  assert.equal(walk.sprinting, false);

  const sprint = computeJoystickVector(45, 0, 50); // norm 0.90 >= 0.78
  assert.ok(sprint.x > 0.8);
  assert.equal(sprint.z, 0);
  assert.equal(sprint.sprinting, true);

  const clamped = computeJoystickVector(0, -120, 50);
  assert.equal(clamped.knobY, -50);
  assert.equal(clamped.sprinting, true);
});

test('mapScreenDeltaToLocal and mapClientToLocal convert coordinates accurately for +90deg PUBG mode', () => {
  assert.deepEqual(mapScreenDeltaToLocal(10, -4, false), { dx: 10, dy: -4 });
  assert.deepEqual(mapScreenDeltaToLocal(10, -4, true), { dx: -4, dy: -10 });

  // 390x844 portrait screen rotated +90deg => local 844x390
  const rect = { left: 0, top: 0, right: 390, bottom: 844 };
  assert.deepEqual(mapClientToLocal(390, 0, rect, true), { x: 0, y: 0 });
  assert.deepEqual(mapClientToLocal(390, 844, rect, true), { x: 844, y: 0 });
  assert.deepEqual(mapClientToLocal(0, 0, rect, true), { x: 0, y: 390 });
  assert.deepEqual(mapClientToLocal(25, 120, rect, false), { x: 25, y: 120 });
});

