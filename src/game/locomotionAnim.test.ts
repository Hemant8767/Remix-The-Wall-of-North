import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBackSwordPose,
  computeSlopePitchRoll,
  createPlayerLocomotionState,
  createQuadrupedAnimState,
  createSmoothCameraFollowState,
  cycleCameraMode,
  dampCameraBob,
  normalizeCameraMode,
  stepAnimalAiState,
  stepPlayerLocomotion,
  stepQuadrupedLocomotion,
  stepSmoothedCameraFollow,
  stepBackFollowCameraYaw,
  wrapAngleDiff,
} from './locomotionAnim';
import { tileableFbm2D } from './textures';

test('player idle transitions into smooth walk, then sprint with forward lean, lower COG, and foot dust', () => {
  const state = createPlayerLocomotionState(0);

  const idlePose = stepPlayerLocomotion({
    state,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.equal(idlePose.gait, 'idle');
  assert.equal(idlePose.sprintBlend, 0);
  assert.equal(idlePose.footDustSide, null);

  // Accelerate into walk
  let walkPose = idlePose;
  for (let i = 0; i < 20; i++) {
    walkPose = stepPlayerLocomotion({
      state,
      rawSpeed: 6.5,
      sprintIntent: false,
      yaw: 0,
      grounded: true,
      inWater: false,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      dt: 0.016,
    });
  }
  assert.equal(walkPose.gait, 'walk');
  assert.ok(walkPose.walkBlend > 0.85, 'walkBlend should approach 1 smoothly');
  assert.ok(walkPose.torsoPitch > 0.03, 'walk should carry slight forward lean');

  // Ramp into sprint & confirm deeper lean, cape flare, tightened elbow, and dust triggers
  let sprintPose = walkPose;
  let sawDust = false;
  for (let i = 0; i < 40; i++) {
    sprintPose = stepPlayerLocomotion({
      state,
      rawSpeed: 11.5,
      sprintIntent: true,
      yaw: i * 0.025, // smooth turn while sprinting
      grounded: true,
      inWater: false,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      dt: 0.016,
    });
    if (sprintPose.footDustSide !== null) sawDust = true;
  }
  assert.equal(sprintPose.gait, 'sprint');
  assert.ok(sprintPose.sprintBlend > 0.8, 'sprintBlend should ramp up during sprint');
  assert.ok(sprintPose.torsoPitch > walkPose.torsoPitch + 0.12, 'sprint leans deeper forward than walk');
  assert.ok(sprintPose.capePitch > 0.5, 'cape flares behind runner when sprinting');
  assert.ok(Math.abs(sprintPose.torsoRoll) > 0.02, 'turning while sprinting should bank the torso');
  assert.ok(sawDust, 'sprint footsteps should emit foot dust events');

  // Sudden stop triggers recovery skid step
  const skidPose = stepPlayerLocomotion({
    state,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 1.0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.ok(state.stopSkidTimer > 0.15, 'stopping from sprint should engage recovery skid timer');
  assert.ok(skidPose.pelvisYOffset < -0.02, 'skid step lowers center of gravity cleanly');
});

test('player counter-rotates hips and torso while stride preserves articulated knee bend', () => {
  const state = createPlayerLocomotionState(0);
  let maxKnee = 0;
  let sawCounterRotation = false;

  for (let i = 0; i < 35; i++) {
    const pose = stepPlayerLocomotion({
      state,
      rawSpeed: 7.5,
      sprintIntent: false,
      yaw: 0,
      grounded: true,
      inWater: false,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      dt: 0.016,
    });
    maxKnee = Math.max(maxKnee, pose.leftKneePitch, pose.rightKneePitch);
    if (Math.abs(pose.pelvisYaw) > 0.02 && pose.pelvisYaw * pose.torsoYaw < 0) {
      sawCounterRotation = true;
    }
  }

  assert.ok(maxKnee > 0.35, 'knee pivots must articulate during stride');
  assert.ok(sawCounterRotation, 'shoulders/torso must counter-rotate opposite pelvis yaw');
});

test('quadruped blends out of stride cleanly below idle speed threshold and breathes/scans instead of freezing mid-stride', () => {
  const state = createQuadrupedAnimState(0, 0, 0, 0);

  // Move quadruped quickly for several frames so legs are mid-stride
  let x = 0;
  for (let i = 0; i < 20; i++) {
    x += 5.0 * 0.02;
    stepQuadrupedLocomotion({
      state,
      x,
      z: 0,
      yaw: Math.PI / 2,
      dt: 0.02,
      inDeepWater: false,
      grounded: true,
      aggro: false,
    });
  }
  assert.ok(state.speedBlend > 0.7, 'moving quadruped should have active speedBlend');

  // Stop moving completely and step idle frames
  let idlePose = stepQuadrupedLocomotion({
    state,
    x,
    z: 0,
    yaw: Math.PI / 2,
    dt: 0.02,
    inDeepWater: false,
    grounded: true,
    aggro: false,
  });
  let headScanDelta = 0;
  const firstYaw = idlePose.headYaw;
  for (let i = 0; i < 60; i++) {
    idlePose = stepQuadrupedLocomotion({
      state,
      x,
      z: 0,
      yaw: Math.PI / 2,
      dt: 0.025,
      inDeepWater: false,
      grounded: true,
      aggro: false,
    });
    headScanDelta = Math.max(headScanDelta, Math.abs(idlePose.headYaw - firstYaw));
  }

  assert.equal(idlePose.isIdle, true);
  for (const ang of idlePose.legUpperPitch) {
    assert.ok(Math.abs(ang) < 0.02, `stopped quadruped legs should return to rest stance, got ${ang}`);
  }
  assert.ok(headScanDelta > 0.05, 'idle quadruped should perform subtle head-scan motion');
  assert.notEqual(idlePose.bodyBreathScale, 1, 'idle quadruped should have subtle chest breathing');
});

test('quadruped uses staggered gait phases and aligns pitch/roll cleanly to slope normals', () => {
  const state = createQuadrupedAnimState(0, 0, 0, 0);
  let z = 0;
  let pose = stepQuadrupedLocomotion({
    state,
    x: 0,
    z: 0,
    yaw: 0,
    dt: 0.02,
    inDeepWater: false,
    grounded: true,
    aggro: true,
    groundHeights: { front: 1.5, back: 1.0, left: 1.25, right: 1.25, halfExtent: 0.6 },
  });

  for (let i = 0; i < 25; i++) {
    z += 6.0 * 0.02;
    pose = stepQuadrupedLocomotion({
      state,
      x: 0,
      z,
      yaw: 0,
      dt: 0.02,
      inDeepWater: false,
      grounded: true,
      aggro: true,
      groundHeights: { front: 1.5, back: 1.0, left: 1.25, right: 1.25, halfExtent: 0.6 },
    });
  }

  // Uphill (front higher than back) tilts nose up (negative X rotation in Three.js)
  const uphill = computeSlopePitchRoll(0, 1.5, 1.0, 1.25, 1.25, 0.6);
  assert.ok(uphill.pitch < -0.25, 'uphill terrain should pitch animal upward');
  assert.ok(pose.bodyPitch < -0.15, 'damped body pitch should align toward uphill slope');
  assert.ok(pose.gallopBlend > 0.5, 'high speed triggers bounding gallop blend');
  // Diagonal legs should not all share identical angles
  const uniqueLegAngles = new Set(pose.legUpperPitch.map((v) => v.toFixed(3)));
  assert.ok(uniqueLegAngles.size >= 3, 'staggered gallop should drive independent leg angles');
});

test('player swim gait uses horizontal lean, flutter kick, and sweeping arms', () => {
  const state = createPlayerLocomotionState(0);
  let pose = stepPlayerLocomotion({
    state,
    rawSpeed: 4.8,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: true,
    isSwimming: true,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  let maxArmSweep = 0;
  for (let i = 0; i < 40; i++) {
    pose = stepPlayerLocomotion({
      state,
      rawSpeed: 4.8,
      sprintIntent: false,
      yaw: 0,
      grounded: true,
      inWater: true,
      isSwimming: true,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      dt: 0.016,
    });
    maxArmSweep = Math.max(maxArmSweep, Math.abs(pose.leftShoulderPitch - pose.rightShoulderPitch));
  }
  assert.equal(pose.gait, 'swim');
  assert.ok(pose.torsoPitch > 0.65, 'swimming should tilt torso horizontally forward');
  assert.ok(maxArmSweep > 0.4, 'swimming should sweep arms asymmetrically');
  assert.equal(pose.footDustSide, null, 'swimming must never emit foot dust');
});

test('player spring-damped cape sways laterally and head counter-tilts on sharp banking turns', () => {
  const state = createPlayerLocomotionState(0);
  let pose = stepPlayerLocomotion({
    state,
    rawSpeed: 10.5,
    sprintIntent: true,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  for (let i = 0; i < 25; i++) {
    pose = stepPlayerLocomotion({
      state,
      rawSpeed: 10.5,
      sprintIntent: true,
      yaw: i * 0.06,
      grounded: true,
      inWater: false,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      dt: 0.016,
    });
  }
  assert.ok(Math.abs(pose.capeRoll ?? 0) > 0.04, 'cape should sway laterally during sharp turns');
  assert.ok(
    (pose.torsoRoll ?? 0) * (pose.headRoll ?? 0) < 0,
    'head should subtly counter-tilt opposite torso roll during banking turns',
  );
});

test('slope roll matches Three.js right-hand rule and quadruped ignores teleport speed spikes', () => {
  // +X is left, +Z is forward: higher left terrain must tilt +X up (positive Z rotation)
  const leftHigh = computeSlopePitchRoll(0, 1.0, 1.0, 1.6, 1.0, 0.6);
  assert.ok(leftHigh.roll > 0.25, `higher left terrain should produce positive roll, got ${leftHigh.roll}`);
  const frontHigh = computeSlopePitchRoll(0, 1.6, 1.0, 1.0, 1.0, 0.6);
  assert.ok(frontHigh.pitch < -0.25, `higher front terrain should produce negative pitch, got ${frontHigh.pitch}`);

  // Sudden 60m teleport in one frame should not spike smoothSpeed into a gallop
  const state = createQuadrupedAnimState(0, 0, 0, 0);
  const pose = stepQuadrupedLocomotion({
    state,
    x: 60,
    z: 0,
    yaw: Math.PI / 2,
    dt: 0.016,
    inDeepWater: false,
    grounded: true,
    aggro: false,
  });
  assert.equal(state.smoothSpeed, 0, 'teleport jump must reset smoothSpeed to zero');
  assert.equal(pose.gallopBlend, 0, 'teleport jump must not trigger gallop blend');
});

test('dampCameraBob clamps sprint bob sharply and smoothed camera follow converges without overshoot', () => {
  const walkBob = dampCameraBob(0.08, 0, false);
  const sprintBob = dampCameraBob(0.08, 1, false);
  const mountBob = dampCameraBob(0.08, 1, true);
  assert.ok(Math.abs(walkBob) <= 0.014 + 1e-6, `walk bob exceeded cap: ${walkBob}`);
  assert.ok(Math.abs(sprintBob) <= 0.008 + 1e-6, `sprint bob exceeded cap: ${sprintBob}`);
  assert.ok(Math.abs(mountBob) <= 0.01 + 1e-6, `mount bob exceeded cap: ${mountBob}`);
  assert.ok(Math.abs(sprintBob) < Math.abs(walkBob), 'sprint bob must be smaller than walk bob to prevent shake');

  const cam = createSmoothCameraFollowState();
  stepSmoothedCameraFollow(cam, 0, 2, 8, 0, 1.5, 0, 0.016, 11.5, 8.5, 14, 10);
  assert.equal(cam.posZ, 8, 'first frame snaps cleanly without starting from origin');

  // Step 1 frame after a sudden 2m vertical terrain bump: camera must damp smoothly instead of jumping 2m
  stepSmoothedCameraFollow(cam, 0, 4, 8, 0, 3.5, 0, 0.016, 11.5, 8.5, 14, 10);
  assert.ok(cam.posY > 2.0 && cam.posY < 2.6, `posY should damp smoothly, got ${cam.posY}`);
  assert.ok(cam.lookY > 1.5 && cam.lookY < 2.1, `lookY should damp smoothly alongside posY, got ${cam.lookY}`);

  for (let i = 0; i < 60; i++) {
    stepSmoothedCameraFollow(cam, 0, 4, 8, 0, 3.5, 0, 0.016, 11.5, 8.5, 14, 10);
  }
  assert.ok(Math.abs(cam.posY - 4) < 0.02, 'posY should converge cleanly');
  assert.ok(Math.abs(cam.lookY - 3.5) < 0.02, 'lookY should converge cleanly');
});

test('tileableFbm2D wraps seamlessly at texture borders u=0/1 and v=0/1', () => {
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const uEdgeDiff = Math.abs(tileableFbm2D(0, t, 4, 4, 4, 7417) - tileableFbm2D(1, t, 4, 4, 4, 7417));
    const vEdgeDiff = Math.abs(tileableFbm2D(t, 0, 4, 4, 4, 7417) - tileableFbm2D(t, 1, 4, 4, 4, 7417));
    assert.ok(uEdgeDiff < 1e-6, `u seam discontinuity at t=${t}: ${uEdgeDiff}`);
    assert.ok(vEdgeDiff < 1e-6, `v seam discontinuity at t=${t}: ${vEdgeDiff}`);
  }
});

test('wildlife AI transitions cleanly through idle_graze, wander, alert, flee (with herd trigger), and predator attack', () => {
  // Calm prey cycles between idle_graze and wander when timer expires
  const graze = stepAnimalAiState({
    state: 'wander',
    timer: 0.01,
    isPredator: false,
    isFlying: false,
    distToPlayer: 28,
    aggro: false,
    herdAlertActive: false,
    dt: 0.05,
    phase: 0.5,
  });
  assert.equal(graze.state, 'idle_graze');
  assert.equal(graze.grazeBlendTarget, 1);
  assert.equal(graze.moveSpeedScale, 0);

  // Medium range puts prey into alert watching the player
  const alert = stepAnimalAiState({
    state: 'idle_graze',
    timer: 2.0,
    isPredator: false,
    isFlying: false,
    distToPlayer: 10.0,
    aggro: false,
    herdAlertActive: false,
    dt: 0.016,
    phase: 0.5,
  });
  assert.equal(alert.state, 'alert');
  assert.equal(alert.lookAtPlayer, true);
  assert.equal(alert.grazeBlendTarget, 0);

  // Close range spooks prey into flee and broadcasts herd alert
  const flee = stepAnimalAiState({
    state: 'alert',
    timer: 1.0,
    isPredator: false,
    isFlying: false,
    distToPlayer: 4.5,
    aggro: false,
    herdAlertActive: false,
    dt: 0.016,
    phase: 0.5,
  });
  assert.equal(flee.state, 'flee');
  assert.equal(flee.shouldTriggerHerdAlert, true);
  assert.ok(flee.moveSpeedScale > 1.5);

  // Nearby companion reacts to herd alert even outside personal spook distance
  const herdReact = stepAnimalAiState({
    state: 'idle_graze',
    timer: 2.5,
    isPredator: false,
    isFlying: false,
    distToPlayer: 12.5,
    aggro: false,
    herdAlertActive: true,
    dt: 0.016,
    phase: 1.2,
  });
  assert.equal(herdReact.state, 'flee');

  // Aggro predator switches to attack state
  const pred = stepAnimalAiState({
    state: 'alert',
    timer: 0.5,
    isPredator: true,
    isFlying: false,
    distToPlayer: 7.0,
    aggro: true,
    herdAlertActive: false,
    dt: 0.016,
    phase: 0.3,
  });
  assert.equal(pred.state, 'attack');
  assert.equal(pred.lookAtPlayer, true);
});

test('grazeBlend lowers quadruped neck and head pitch smoothly while idle', () => {
  const s1 = createQuadrupedAnimState(0, 0, 0, 0);
  const s2 = createQuadrupedAnimState(0, 0, 0, 0);
  const neutral = stepQuadrupedLocomotion({
    state: s1,
    x: 0,
    z: 0,
    yaw: 0,
    dt: 0.016,
    inDeepWater: false,
    grounded: true,
    aggro: false,
    grazeBlend: 0,
  });
  const grazing = stepQuadrupedLocomotion({
    state: s2,
    x: 0,
    z: 0,
    yaw: 0,
    dt: 0.016,
    inDeepWater: false,
    grounded: true,
    aggro: false,
    grazeBlend: 1,
  });
  assert.ok(grazing.neckPitch > neutral.neckPitch + 0.45, 'grazing must lower neck pitch downward');
  assert.ok(grazing.headPitch > neutral.headPitch + 0.25, 'grazing must lower head pitch downward');
});

test('mounted pose straddles horse legs with bent stirrup knees and reins posture', () => {
  const state = createPlayerLocomotionState(0);
  const pose = stepPlayerLocomotion({
    state,
    rawSpeed: 9.5,
    sprintIntent: true,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: true,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.equal(pose.gait, 'mounted');
  assert.ok((pose.leftThighRoll ?? 0) > 0.2, 'left thigh must flare outward to straddle saddle');
  assert.ok((pose.rightThighRoll ?? 0) < -0.2, 'right thigh must flare outward to straddle saddle');
  assert.ok(pose.leftKneePitch > 0.7 && pose.rightKneePitch > 0.7, 'knees must bend into stirrups');
});

test('carriage, rowboat, and ship helm seat modes return distinct grounded animations', () => {
  const state = createPlayerLocomotionState(0);
  const carriage = stepPlayerLocomotion({
    state,
    rawSpeed: 6.5,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    seatMode: 'carriage',
    boatSpeed: 6.5,
    steerInput: 0.5,
    rowPhase: 1.2,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.equal(carriage.gait, 'carriage');
  assert.ok(carriage.pelvisYOffset < -0.2, 'carriage rider sits low on bench');
  assert.ok(carriage.leftKneePitch > 1.2 && carriage.rightKneePitch > 1.2);
  assert.equal(carriage.footDustSide, null);

  const rowA = stepPlayerLocomotion({
    state,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    seatMode: 'rowboat',
    boatSpeed: 6.0,
    steerInput: 0,
    rowPhase: Math.PI * 0.5,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  const rowB = stepPlayerLocomotion({
    state,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    seatMode: 'rowboat',
    boatSpeed: 6.0,
    steerInput: 0,
    rowPhase: Math.PI * 1.5,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.equal(rowA.gait, 'rowing');
  assert.ok(rowA.torsoPitch > rowB.torsoPitch + 0.4, 'rowing torso must rock forward and back across stroke phase');
  assert.ok(Math.abs(rowA.leftShoulderPitch - rowB.leftShoulderPitch) > 0.6, 'rowing arms must pull across stroke phase');

  const helm = stepPlayerLocomotion({
    state,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    seatMode: 'ship_helm',
    boatSpeed: 8.0,
    steerInput: -0.6,
    rowPhase: 0.4,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    dt: 0.016,
  });
  assert.equal(helm.gait, 'helm');
  assert.ok(helm.leftKneePitch < 0.4, 'ship helmsman stands balanced rather than seated');
  assert.equal(helm.footDustSide, null);
});

test('weaponDrawn triggers low-stance combat idle and swept-back sword sprint with flowing scarf', () => {
  const calmState = createPlayerLocomotionState(0);
  const calmIdle = stepPlayerLocomotion({
    state: calmState,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    weaponDrawn: false,
    dt: 0.016,
  });

  const armedState = createPlayerLocomotionState(0);
  const combatIdle = stepPlayerLocomotion({
    state: armedState,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    weaponDrawn: true,
    dt: 0.016,
  });

  assert.ok(combatIdle.pelvisYOffset < calmIdle.pelvisYOffset - 0.025, 'weaponDrawn lowers COG into combat stance');
  assert.ok(combatIdle.leftKneePitch > calmIdle.leftKneePitch + 0.1, 'combat idle bends knees');
  assert.ok(combatIdle.torsoYaw > calmIdle.torsoYaw + 0.1, 'combat idle angles torso sideways');
  assert.ok(combatIdle.rightElbowPitch < calmIdle.rightElbowPitch - 0.3, 'combat idle raises sword arm near hilt');

  let armedSprint = combatIdle;
  for (let i = 0; i < 40; i++) {
    armedSprint = stepPlayerLocomotion({
      state: armedState,
      rawSpeed: 12,
      sprintIntent: true,
      yaw: 0,
      grounded: true,
      inWater: false,
      mounted: false,
      attackTimer: 0,
      offAttackTimer: 0,
      combatHoldTimer: 0,
      weaponDrawn: true,
      dt: 0.016,
    });
  }
  assert.ok((armedSprint.scarfPitch ?? 0) > 0.55, 'sprint trails flowing scarf backward');
  assert.ok(armedSprint.rightShoulderPitch > 0.15, 'drawn weapon trails backward during high-speed sprint');
});

test('aimFocused and removeBlockTimer drive responsive upper-body aiming and salvage reach gestures', () => {
  const neutralState = createPlayerLocomotionState(0);
  const neutral = stepPlayerLocomotion({
    state: neutralState,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    weaponDrawn: false,
    dt: 0.016,
  });

  const aimState = createPlayerLocomotionState(0);
  const aimed = stepPlayerLocomotion({
    state: aimState,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    weaponDrawn: false,
    aimFocused: true,
    dt: 0.016,
  });
  assert.ok(aimed.rightShoulderPitch < neutral.rightShoulderPitch - 0.1);
  assert.ok(aimed.rightElbowPitch < neutral.rightElbowPitch - 0.15);

  const removeState = createPlayerLocomotionState(0);
  const removing = stepPlayerLocomotion({
    state: removeState,
    rawSpeed: 0,
    sprintIntent: false,
    yaw: 0,
    grounded: true,
    inWater: false,
    mounted: false,
    attackTimer: 0,
    offAttackTimer: 0,
    combatHoldTimer: 0,
    weaponDrawn: false,
    removeBlockTimer: 0.12,
    dt: 0.016,
  });
  assert.ok(removing.rightShoulderPitch < neutral.rightShoulderPitch - 0.55);
  assert.ok(removing.leftShoulderPitch < neutral.leftShoulderPitch - 0.35);
});

test('cycleCameraMode and normalizeCameraMode follow Back -> Front -> FPP order', () => {
  assert.equal(normalizeCameraMode(undefined), 'tpp');
  assert.equal(normalizeCameraMode('invalid'), 'tpp');
  assert.equal(normalizeCameraMode('tpp'), 'tpp');
  assert.equal(normalizeCameraMode('front'), 'front');
  assert.equal(normalizeCameraMode('fpp'), 'fpp');

  assert.equal(cycleCameraMode('tpp'), 'front');
  assert.equal(cycleCameraMode('front'), 'fpp');
  assert.equal(cycleCameraMode('fpp'), 'tpp');
});

test('computeBackSwordPose stows on back by default, animates per state, and transfers to hand only when drawn', () => {
  const idle = computeBackSwordPose({
    gait: 'idle',
    walkBlend: 0,
    sprintBlend: 0,
    stridePhase: 0.4,
    smoothSpeed: 0,
    turnBank: 0,
    torsoPitch: 0.02,
    isDrawn: false,
    isWorking: false,
    isSwimming: false,
    isMountedOrSeated: false,
  });
  assert.equal(idle.carryState, 'back_idle');
  assert.equal(idle.visibleOnBack, true);
  assert.equal(idle.visibleInHand, false);

  const run = computeBackSwordPose({
    gait: 'sprint',
    walkBlend: 1,
    sprintBlend: 1,
    stridePhase: 1.2,
    smoothSpeed: 7.9,
    turnBank: 0.1,
    torsoPitch: 0.4,
    isDrawn: false,
    isWorking: false,
    isSwimming: false,
    isMountedOrSeated: false,
  });
  assert.equal(run.carryState, 'back_run');
  assert.equal(run.visibleOnBack, true);
  assert.ok(run.posZ < idle.posZ, 'sprint carry clears billowing cape');
  assert.ok(run.rotX > idle.rotX, 'sprint carry tilts slightly with forward lean');

  const work = computeBackSwordPose({
    gait: 'idle',
    walkBlend: 0,
    sprintBlend: 0,
    stridePhase: 0,
    smoothSpeed: 0,
    turnBank: 0,
    torsoPitch: 0.05,
    isDrawn: false,
    isWorking: true,
    isSwimming: false,
    isMountedOrSeated: false,
  });
  assert.equal(work.carryState, 'back_work');
  assert.equal(work.visibleOnBack, true);
  assert.equal(work.visibleInHand, false);
  assert.ok(work.posX > idle.posX, 'working carry shifts blade clear of right-hand tool swings');

  const swim = computeBackSwordPose({
    gait: 'swim',
    walkBlend: 0.8,
    sprintBlend: 0,
    stridePhase: 2.1,
    smoothSpeed: 3.4,
    turnBank: 0,
    torsoPitch: 0.8,
    isDrawn: false,
    isWorking: false,
    isSwimming: true,
    isMountedOrSeated: false,
  });
  assert.equal(swim.carryState, 'back_swim');
  assert.equal(swim.visibleOnBack, true);
  assert.ok(Math.abs(swim.rotZ) < Math.abs(idle.rotZ), 'swimming streamlines blade along spine');

  const drawn = computeBackSwordPose({
    gait: 'idle',
    walkBlend: 0,
    sprintBlend: 0,
    stridePhase: 0,
    smoothSpeed: 0,
    turnBank: 0,
    torsoPitch: 0.1,
    isDrawn: true,
    isWorking: false,
    isSwimming: false,
    isMountedOrSeated: false,
  });
  assert.equal(drawn.carryState, 'drawn');
  assert.equal(drawn.visibleOnBack, false);
  assert.equal(drawn.visibleInHand, true);
});

test('stepBackFollowCameraYaw smoothly swings Back camera behind player when moving left or right', () => {
  // Moving left (playerYaw = -pi/2, camera originally at yaw = 0 looking -Z): camera yaw turns positive toward +pi/2
  const leftTurn = stepBackFollowCameraYaw({
    cameraMode: 'tpp',
    camYaw: 0,
    playerYaw: -Math.PI / 2,
    isMoving: true,
    localMoveX: -1,
    localMoveZ: 0,
    manualLookActive: false,
    dt: 0.05,
  });
  assert.ok(leftTurn > 0, `expected camera yaw to rotate left toward +pi/2, got ${leftTurn}`);
  assert.ok(
    Math.abs(wrapAngleDiff(-Math.PI / 2 + Math.PI, leftTurn)) <
      Math.abs(wrapAngleDiff(-Math.PI / 2 + Math.PI, 0)),
    'left follow should reduce angle error behind player back',
  );

  // Moving right (playerYaw = +pi/2): camera yaw turns negative toward -pi/2
  const rightTurn = stepBackFollowCameraYaw({
    cameraMode: 'tpp',
    camYaw: 0,
    playerYaw: Math.PI / 2,
    isMoving: true,
    localMoveX: 1,
    localMoveZ: 0,
    manualLookActive: false,
    dt: 0.05,
  });
  assert.ok(rightTurn < 0, `expected camera yaw to rotate right toward -pi/2, got ${rightTurn}`);

  // Pure backpedal should not spin camera around
  const backpedal = stepBackFollowCameraYaw({
    cameraMode: 'tpp',
    camYaw: 0,
    playerYaw: 0,
    isMoving: true,
    localMoveX: 0,
    localMoveZ: 1,
    manualLookActive: false,
    dt: 0.05,
  });
  assert.equal(backpedal, 0);

  // Manual look pauses auto-follow cleanly
  const manual = stepBackFollowCameraYaw({
    cameraMode: 'tpp',
    camYaw: 0,
    playerYaw: -Math.PI / 2,
    isMoving: true,
    localMoveX: -1,
    localMoveZ: 0,
    manualLookActive: true,
    dt: 0.05,
  });
  assert.equal(manual, 0);

  // Front and FPP modes do not auto-follow
  assert.equal(
    stepBackFollowCameraYaw({
      cameraMode: 'front',
      camYaw: 0,
      playerYaw: -Math.PI / 2,
      isMoving: true,
      localMoveX: -1,
      localMoveZ: 0,
      manualLookActive: false,
      dt: 0.05,
    }),
    0,
  );
  assert.equal(
    stepBackFollowCameraYaw({
      cameraMode: 'fpp',
      camYaw: 0,
      playerYaw: -Math.PI / 2,
      isMoving: true,
      localMoveX: -1,
      localMoveZ: 0,
      manualLookActive: false,
      dt: 0.05,
    }),
    0,
  );
});
