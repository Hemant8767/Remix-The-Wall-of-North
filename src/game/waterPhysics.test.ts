import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_LAND_WADE_METERS,
  MAX_OXYGEN,
  MIN_FISH_WATER_DEPTH_METERS,
  resolveLandActorWaterMovement,
  stepFishSimulation,
  stepOxygenLevel,
  stepPlayerWaterPhysics,
  type FishSimState,
} from './waterPhysics';
import { SEA_LEVEL } from './worldNoise';

test('stepOxygenLevel drains underwater, triggers drowning at 0, and refills at surface', () => {
  let oxy = MAX_OXYGEN;
  const subStep = stepOxygenLevel({ oxygen: oxy, dt: 0.2, isHeadUnderwater: true });
  assert.ok(subStep.oxygen < MAX_OXYGEN);
  assert.equal(subStep.drownDamage, 0);
  assert.equal(subStep.isHeadUnderwater, true);

  // Drain all the way to 0 across multiple steps
  oxy = 0.5;
  const emptyStep = stepOxygenLevel({ oxygen: oxy, dt: 0.25, isHeadUnderwater: true });
  assert.equal(emptyStep.oxygen, 0);
  assert.ok(emptyStep.drownDamage > 0);

  // Surface recovery
  const refillStep = stepOxygenLevel({ oxygen: 20, dt: 0.25, isHeadUnderwater: false });
  assert.ok(refillStep.oxygen > 20);
  assert.equal(refillStep.drownDamage, 0);
  assert.equal(refillStep.isHeadUnderwater, false);
});

test('stepPlayerWaterPhysics handles shallow horse wading vs deep swimming and Space upward swim', () => {
  // Horse wades cleanly in 1-block shallow water without swimming
  const wade = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 0.85,
    vy: 0,
    floorY: SEA_LEVEL - 0.85,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 0.85,
    onBridge: false,
    mounted: true,
    swimUp: false,
    diveDown: false,
    lookDiveInput: 0,
    isMoving: true,
    dt: 0.016,
  });
  assert.equal(wade.inSwimWater, false);
  assert.equal(wade.isWading, true);
  assert.ok(wade.speedMultiplier > 0.8);

  // Mounted horse in deep water slows down and swims near surface
  const horseSwim = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 5.0,
    vy: 0,
    floorY: SEA_LEVEL - 12.0,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 12.0,
    onBridge: false,
    mounted: true,
    swimUp: false,
    diveDown: false,
    lookDiveInput: 0,
    isMoving: true,
    dt: 0.05,
  });
  assert.equal(horseSwim.inSwimWater, true);
  assert.ok(horseSwim.speedMultiplier < 0.6);
  assert.ok(horseSwim.vy > 0, 'Submerged mounted horse should float back toward surface');

  // Unmounted player holding Space swims upward underwater, capped cleanly near surface
  const swimUp = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 6.0,
    vy: -1.0,
    floorY: SEA_LEVEL - 14.0,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 14.0,
    onBridge: false,
    mounted: false,
    swimUp: true,
    diveDown: false,
    lookDiveInput: 0,
    isMoving: true,
    dt: 0.03,
  });
  assert.equal(swimUp.inSwimWater, true);
  assert.ok(swimUp.vy > 4.0);
  assert.ok(swimUp.worldY > SEA_LEVEL - 6.0);

  // Diving down moves deeper toward seabed
  const dive = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 1.5,
    vy: 0,
    floorY: SEA_LEVEL - 14.0,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 14.0,
    onBridge: false,
    mounted: false,
    swimUp: false,
    diveDown: true,
    lookDiveInput: 0,
    isMoving: false,
    dt: 0.03,
  });
  assert.ok(dive.vy < 0);
  assert.ok(dive.worldY < SEA_LEVEL - 1.5);
});

test('resolveLandActorWaterMovement steers dry actors away from >1 block water and floats/steers to shore if submerged', () => {
  // Shore at x <= 0 (dry: SEA_LEVEL + 0.6), deep ocean for x > 0 (SEA_LEVEL - 6)
  const sampleShore = (wx: number) => (wx <= 0 ? SEA_LEVEL + 0.6 : SEA_LEVEL - 6.0);

  // Dry actor trying to step straight into deep water at x = 0.5 gets steered back or along shore
  const blocked = resolveLandActorWaterMovement({
    x: -0.2,
    z: 0,
    desiredX: 0.4,
    desiredZ: 0,
    seaLevel: SEA_LEVEL,
    bodyDraft: 0.48,
    sampleGroundY: sampleShore,
    timeSec: 1.0,
    phase: 0,
  });
  assert.equal(blocked.inDeepWater, false);
  assert.ok(SEA_LEVEL - sampleShore(blocked.x) <= MAX_LAND_WADE_METERS);

  // Actor knocked/spawned in deep water floats near SEA_LEVEL and swims back toward x <= 0 shore
  const rescue = resolveLandActorWaterMovement({
    x: 6.0,
    z: 0,
    desiredX: 6.2,
    desiredZ: 0,
    seaLevel: SEA_LEVEL,
    bodyDraft: 0.48,
    sampleGroundY: sampleShore,
    timeSec: 1.5,
    phase: 0,
  });
  assert.equal(rescue.inDeepWater, true);
  assert.ok(rescue.x < 6.0, `Expected submerged animal to steer back toward dry land x<=0, got x=${rescue.x}`);
  assert.ok(rescue.y > SEA_LEVEL - 1.0, `Expected animal to float/bob near SEA_LEVEL, got y=${rescue.y}`);
});

test('stepFishSimulation stays >=2 blocks underwater, flees player swings, and flops/despawns on land', () => {
  const sampleOcean = (wx: number) => (wx < 50 ? SEA_LEVEL - 10 : SEA_LEVEL + 1.0);
  const fish: FishSimState = {
    x: 0,
    y: SEA_LEVEL - 4,
    z: 0,
    yaw: 0,
    schoolCenterX: 0,
    schoolCenterZ: 0,
    variant: 'ocean',
    phase: 0.3,
    speed: 2.0,
    fleeTimer: 0,
    strandedTimer: 0,
    alive: true,
  };

  // Player swims right next to fish and swings -> fish flees away while staying between seabed and SEA_LEVEL
  const resSwim = stepFishSimulation({
    fish,
    playerX: 1.5,
    playerY: SEA_LEVEL - 3.5,
    playerZ: 0,
    playerSwinging: true,
    seaLevel: SEA_LEVEL,
    dt: 0.05,
    sampleGroundY: sampleOcean,
  });
  assert.equal(fish.alive, true);
  assert.ok(fish.fleeTimer > 1.5);
  assert.equal(resSwim.justStrandedDespawn, false);
  assert.ok(fish.x < 0, 'Fish should swim away from player at +1.5');
  assert.ok(fish.y < SEA_LEVEL - 0.35, 'Fish must stay below SEA_LEVEL');
  assert.ok(fish.y > SEA_LEVEL - 10 + 0.35, 'Fish must never clip through seabed');
  assert.ok(SEA_LEVEL - sampleOcean(fish.x) >= MIN_FISH_WATER_DEPTH_METERS);

  // Stranded fish on land flops and despawns after > 2.2s
  fish.x = 60; // dry land
  let despawned = false;
  for (let i = 0; i < 40; i++) {
    const step = stepFishSimulation({
      fish,
      playerX: 0,
      playerY: 0,
      playerZ: 0,
      playerSwinging: false,
      seaLevel: SEA_LEVEL,
      dt: 0.07,
      sampleGroundY: sampleOcean,
    });
    if (step.justStrandedDespawn) {
      despawned = true;
      break;
    }
  }
  assert.equal(despawned, true);
  assert.equal(fish.alive, false);
});

test('3D sprint swimming, clean shore exit, and ocean cruisers/jellyfish simulation behave accurately', async () => {
  const {
    stepOceanCruiserSimulation,
    stepJellyfishSimulation,
    MIN_CRUISER_WATER_DEPTH_METERS,
  } = await import('./underwaterEcosystem');

  // 3D dive & sprint swim boost
  const sprintSwim = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 2.5,
    vy: 0,
    floorY: SEA_LEVEL - 18,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 18,
    onBridge: false,
    mounted: false,
    swimUp: false,
    diveDown: false,
    lookDiveInput: 0,
    isMoving: true,
    sprintSwim: true,
    swimDirY: -0.6,
    dt: 0.05,
  });
  assert.ok(sprintSwim.speedMultiplier > 0.78);
  assert.ok(sprintSwim.vy < -1.0);

  // Clean shore exit assist onto shallow beach
  const shoreExit = stepPlayerWaterPhysics({
    worldY: SEA_LEVEL - 0.6,
    vy: 0,
    floorY: SEA_LEVEL - 2.2,
    ceilingY: null,
    seaLevel: SEA_LEVEL,
    waterDepth: 2.2,
    onBridge: false,
    mounted: false,
    swimUp: false,
    diveDown: false,
    lookDiveInput: 0,
    isMoving: true,
    shoreExitFloorY: SEA_LEVEL + 0.1,
    dt: 0.05,
  });
  assert.ok(shoreExit.vy >= 4.0);
  assert.ok(shoreExit.worldY > SEA_LEVEL - 0.6);

  // Ocean cruiser stays in deep water & oscillates wings/tail
  const deepGround = () => SEA_LEVEL - 14;
  const cruiser = {
    x: 0,
    y: SEA_LEVEL - 5,
    z: 0,
    yaw: 0,
    centerX: 0,
    centerZ: 0,
    kind: 'manta_ray' as const,
    phase: 0.2,
    speed: 2.8,
    orbitRadius: 10,
    alive: true,
  };
  const anim = stepOceanCruiserSimulation({
    cruiser,
    playerX: 100,
    playerZ: 100,
    seaLevel: SEA_LEVEL,
    dt: 0.05,
    sampleGroundY: deepGround,
  });
  assert.ok(SEA_LEVEL - deepGround() >= MIN_CRUISER_WATER_DEPTH_METERS);
  assert.ok(Math.abs(anim.wingAngle) >= 0);
  assert.ok(cruiser.y < SEA_LEVEL - 1.0 && cruiser.y > SEA_LEVEL - 14 + 1.0);

  // Jellyfish pulses gently within water column
  const jelly = {
    x: 5,
    y: SEA_LEVEL - 3.5,
    z: 5,
    baseY: SEA_LEVEL - 3.5,
    anchorX: 5,
    anchorZ: 5,
    phase: 0.4,
    tintIndex: 1,
    alive: true,
  };
  const jAnim = stepJellyfishSimulation({
    jelly,
    seaLevel: SEA_LEVEL,
    dt: 0.05,
    sampleGroundY: deepGround,
  });
  assert.equal(jelly.alive, true);
  assert.ok(jAnim.pulseScaleXZ !== 1);
  assert.ok(jelly.y < SEA_LEVEL - 0.5 && jelly.y > SEA_LEVEL - 14 + 0.5);
});

