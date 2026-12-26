import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BASE_EXTRA_ROAD_SEGMENTS,
  BOAT_CRAFT_TIERS,
  CARRIAGE_SPAWN_SITES,
  EXTRA_SETTLEMENTS,
  FANTASY_CREATURE_STATS,
  FLOATING_ORIGIN_THRESHOLD,
  HORSE_STABLE_SITES,
  MERCHANT_SHIP_SPAWNS,
  OUTER_KINGDOMS,
  ROAD_SIGNPOST_SITES,
  SEA_LANES,
  WAYSTONE_DEFAULT_COST,
  WAYSTONE_TRAVEL_COOLDOWN_SEC,
  WORLD_COUNTRIES,
  buildValidatedDeepWaterLane,
  canAffordFastTravel,
  canCraftBoatTier,
  canOccupyWaterPosition,
  computeBoatCameraTarget,
  computeFloatingOriginShift,
  computeRowingOarAngles,
  computeVesselSeatWorldPos,
  findSafeDisembarkSpot,
  normalizeOwnedBoatTiers,
  portLocalToWorld,
  recoverStuckVessel,
  resolveBaseWaystones,
  resolveChunkFantasySpawns,
  resolveChunkFishingSkiffSite,
  resolveChunkLandmark,
  resolveChunkShipwreckSite,
  resolveCountryAt,
  resolveHarborApproachBuoys,
  resolveSafeVesselSpawnPoint,
  resolveShorelinePortPlacement,
  resolveSupplySpeedFactor,
  resolveWhistleSpawnPoint,
  sampleSeaLaneSpline,
  stepBoatPhysics,
  stepCarriagePhysics,
  stepFantasyCreatureAI,
  stepMerchantShipAlongLane,
  stepVesselSupplies,
  type CarriageState,
  type FantasyCreatureAIState,
  type VesselState,
} from './worldAtlasRules';
import { SEA_LEVEL } from './worldNoise';

function makeVessel(kind: 'rowboat' | 'ship', x = -300, z = 40): VesselState {
  return {
    id: `test_${kind}`,
    kind,
    name: kind === 'ship' ? 'Test Caravel' : 'Test Skiff',
    x,
    y: SEA_LEVEL + (kind === 'ship' ? 0.25 : 0.08),
    z,
    yaw: 0,
    speed: 0,
    pitch: 0,
    roll: 0,
    homeX: x,
    homeZ: z,
  };
}

test('resolveCountryAt maps coordinates deterministically to all four realms', () => {
  assert.equal(resolveCountryAt(0, 0).id, 'harsania');
  assert.equal(resolveCountryAt(-260, 40).id, 'maris_reach');
  assert.equal(resolveCountryAt(240, 210).id, 'sunscorch_sultanate');
  assert.equal(resolveCountryAt(-120, -240).id, 'frost_marches');
  assert.equal(WORLD_COUNTRIES.length, 4);
});

test('resolveBaseWaystones defines Harsania as free starter shrine and 11 regional nodes', () => {
  const nodes = resolveBaseWaystones();
  assert.equal(nodes.length, 12);
  const capital = nodes.find((n) => n.id === 'harsania');
  assert.ok(capital);
  assert.equal(capital.defaultUnlocked, true);
  assert.equal(capital.fastTravelCost, 0);

  const ports = nodes.filter((n) => n.isPort);
  assert.ok(ports.length >= 2);
  const saltwind = nodes.find((n) => n.id === 'saltwind_port');
  assert.ok(saltwind);
  assert.equal(saltwind.fastTravelCost, WAYSTONE_DEFAULT_COST);
  assert.equal(saltwind.defaultUnlocked, false);
});

test('expanded settlements, regional roads, and sea lanes are populated and valid', () => {
  assert.equal(EXTRA_SETTLEMENTS.length, 5);
  assert.ok(EXTRA_SETTLEMENTS.some((s) => s.kind === 'harbor' && s.isPort));
  assert.ok(EXTRA_SETTLEMENTS.some((s) => s.kind === 'hamlet'));
  assert.ok(EXTRA_SETTLEMENTS.some((s) => s.kind === 'outpost'));
  assert.equal(BASE_EXTRA_ROAD_SEGMENTS.length, 7);
  assert.ok(SEA_LANES.length >= 3);
  for (const lane of SEA_LANES) {
    assert.ok(lane.waypoints.length >= 2);
  }
});

test('stepBoatPhysics accelerates, steers, emits wake, bobs at SEA_LEVEL, and never sinks', () => {
  const ship = makeVessel('ship', -420, 60);
  let lastWake = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepBoatPhysics({
      vessel: ship,
      throttle: 1,
      steer: 0.4,
      boost: true,
      dt: 0.05,
      elapsedSec: i * 0.05,
      sampleWaterDepth: () => 8.0,
      sampleOceanOrWater: () => true,
    });
    lastWake = res.wakeIntensity;
    assert.ok(ship.y > SEA_LEVEL - 0.1, 'ship must never sink below SEA_LEVEL');
  }
  assert.ok(ship.speed > 5.0);
  assert.ok(Math.abs(ship.yaw) > 0.2);
  assert.ok(lastWake > 0.4);
  assert.ok(Math.hypot(ship.x - -420, ship.z - 60) > 4.0);
});

test('stepBoatPhysics blocks vessels from clipping onto shallow reefs or dry land', () => {
  const boat = makeVessel('rowboat', -200, 20);
  boat.speed = 6.0;
  const startX = boat.x;
  const startZ = boat.z;
  const res = stepBoatPhysics({
    vessel: boat,
    throttle: 1,
    steer: 0,
    boost: false,
    dt: 0.05,
    elapsedSec: 1.0,
    sampleWaterDepth: (_x, z) => (z < 19 ? 0.1 : 2.5),
    sampleOceanOrWater: (_x, z) => z >= 19,
  });
  assert.equal(res.hitShore, true);
  assert.equal(boat.x, startX);
  assert.equal(boat.z, startZ);
  assert.ok(boat.speed <= 0, 'vessel should bounce gently off shore instead of plowing forward');
});

test('canAffordFastTravel enforces unlock, cooldown, and coin cost rules', () => {
  const nodes = resolveBaseWaystones();
  const saltwind = nodes.find((n) => n.id === 'saltwind_port')!;
  const unlockedNone = new Set<string>(['harsania']);
  const unlockedSaltwind = new Set<string>(['harsania', 'saltwind_port']);

  assert.equal(canAffordFastTravel(saltwind, unlockedNone, 50, 0).allowed, false);
  assert.equal(
    canAffordFastTravel(saltwind, unlockedSaltwind, 50, WAYSTONE_TRAVEL_COOLDOWN_SEC).allowed,
    false,
  );
  assert.equal(canAffordFastTravel(saltwind, unlockedSaltwind, 2, 0).allowed, false);
  assert.equal(canAffordFastTravel(saltwind, unlockedSaltwind, 10, 0).allowed, true);
});

test('findSafeDisembarkSpot prefers dry shoreline and falls back cleanly to water in open sea', () => {
  const shore = findSafeDisembarkSpot(-200, 20, 0, (x) => (x > -198 ? 0 : 3.5));
  assert.equal(shore.inWater, false);
  assert.ok(shore.x > -198);

  const openSea = findSafeDisembarkSpot(-600, 80, 0, () => 18.0);
  assert.equal(openSea.inWater, true);
});

test('resolveCountryAt reveals deterministic outer kingdoms beyond starter realms', () => {
  const outerIds = new Set(OUTER_KINGDOMS.map((k) => k.id));
  const seen = new Set<string>();
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      const wx = gx * 900;
      const wz = gz * 900;
      if (Math.hypot(wx, wz) <= 520) continue;
      const c1 = resolveCountryAt(wx, wz, 42);
      const c2 = resolveCountryAt(wx, wz, 42);
      assert.equal(c1.id, c2.id);
      assert.ok(outerIds.has(c1.id), `expected outer kingdom at (${wx},${wz}), got ${c1.id}`);
      seen.add(c1.id);
    }
  }
  assert.ok(seen.size >= 4, 'far exploration should uncover multiple distinct kingdoms');
});

test('computeFloatingOriginShift holds steady inside threshold and snaps to chunk boundaries outside', () => {
  const stay = computeFloatingOriginShift(500, -600, 0, 0, 80, FLOATING_ORIGIN_THRESHOLD);
  assert.equal(stay.shifted, false);
  assert.equal(stay.originX, 0);
  assert.equal(stay.originZ, 0);

  const shift = computeFloatingOriginShift(2525, -4120, 0, 0, 80, FLOATING_ORIGIN_THRESHOLD);
  assert.equal(shift.shifted, true);
  assert.equal(Math.abs(shift.originX % 80), 0);
  assert.equal(Math.abs(shift.originZ % 80), 0);
  assert.ok(Math.abs(2525 - shift.originX) <= 40);
  assert.ok(Math.abs(-4120 - shift.originZ) <= 40);

  // Hysteresis: staying near new origin must not re-shift
  const stable = computeFloatingOriginShift(2600, -4080, shift.originX, shift.originZ, 80, FLOATING_ORIGIN_THRESHOLD);
  assert.equal(stable.shifted, false);
});

test('resolveChunkLandmark skips starter and wet chunks and generates deterministic outer landmarks', () => {
  assert.equal(resolveChunkLandmark(0, 0, 77, 'meadow', 0), null);
  assert.equal(resolveChunkLandmark(1, 1, 77, 'meadow', 0), null);
  assert.equal(resolveChunkLandmark(6, 5, 77, 'meadow', 0.5), null);

  let found = null;
  for (let cx = 3; cx <= 25 && !found; cx++) {
    for (let cz = -10; cz <= 10 && !found; cz++) {
      found = resolveChunkLandmark(cx, cz, 77, 'cherry_blossom', 0, 80);
    }
  }
  assert.ok(found, 'should find at least one outer landmark across sample chunks');
  assert.ok(found.halfWidth > 0 && found.halfDepth > 0);
  assert.equal(found.kind, 'sect_courtyard');
});

test('resolveChunkFantasySpawns respects starter exclusion and spawns landmark guardians', () => {
  assert.equal(resolveChunkFantasySpawns(0, 0, 99, 'meadow', 0, null).length, 0);
  let landmark = null;
  for (let cx = 4; cx <= 24 && !landmark; cx++) {
    landmark = resolveChunkLandmark(cx, 6, 99, 'obsidian', 0, 80);
  }
  assert.ok(landmark);
  const spawns = resolveChunkFantasySpawns(5, 6, 99, 'obsidian', 0, landmark, 80);
  assert.equal(spawns.length, 2);
  for (const sp of spawns) {
    assert.ok(sp.maxHp > 0 && sp.damage > 0 && sp.xpReward > 0);
  }
});

test('stepFantasyCreatureAI telegraphs windup before striking once and entering cooldown', () => {
  const ai: FantasyCreatureAIState = {
    phase: 'patrol',
    phaseTimer: 0,
    targetX: 0,
    targetZ: 0,
    patrolAngle: 0,
  };
  // Player inside attack range triggers windup telegraph without instant damage
  const r1 = stepFantasyCreatureAI({
    kind: 'rune_guardian',
    isBoss: false,
    x: 0,
    z: 0,
    yaw: 0,
    homeX: 0,
    homeZ: 0,
    playerX: 2.0,
    playerZ: 0,
    dt: 0.05,
    ai,
  });
  assert.equal(ai.phase, 'windup');
  assert.equal(r1.telegraphVisible, true);
  assert.equal(r1.dealDamage, false);

  // Advance until telegraph finishes while player stays inside radius
  let dealt = 0;
  const maxSteps = Math.ceil((FANTASY_CREATURE_STATS.rune_guardian.windupSec + 0.2) / 0.05);
  for (let i = 0; i < maxSteps; i++) {
    const r = stepFantasyCreatureAI({
      kind: 'rune_guardian',
      isBoss: false,
      x: 0,
      z: 0,
      yaw: 0,
      homeX: 0,
      homeZ: 0,
      playerX: 2.0,
      playerZ: 0,
      dt: 0.05,
      ai,
    });
    if (r.dealDamage) dealt += 1;
  }
  assert.equal(dealt, 1);
  assert.equal(ai.phase, 'cooldown');
});

test('travel network defines unique horse stables, road signposts, carriages, and merchant ship spawns', () => {
  assert.equal(HORSE_STABLE_SITES.length, 6);
  assert.equal(new Set(HORSE_STABLE_SITES.map((s) => s.id)).size, HORSE_STABLE_SITES.length);
  assert.ok(ROAD_SIGNPOST_SITES.length >= 10);
  assert.equal(new Set(ROAD_SIGNPOST_SITES.map((s) => s.id)).size, ROAD_SIGNPOST_SITES.length);
  assert.equal(CARRIAGE_SPAWN_SITES.length, 4);
  const laneIds = new Set(SEA_LANES.map((l) => l.id));
  for (const ms of MERCHANT_SHIP_SPAWNS) {
    assert.ok(laneIds.has(ms.laneId), `merchant ship ${ms.id} references unknown lane ${ms.laneId}`);
    assert.ok(ms.speed > 0 && ms.startT >= 0 && ms.startT <= 1);
  }
});

test('stepCarriagePhysics rolls wheels, aligns to slopes, and prevents driving into deep water', () => {
  const carriage: CarriageState = {
    id: 'test_carriage',
    name: 'Test Cart',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    pitch: 0,
    roll: 0,
    wheelAngle: 0,
    bumpPhase: 0,
    homeX: 0,
    homeZ: 0,
  };
  let waterBlocked = false;
  for (let i = 0; i < 30; i++) {
    stepCarriagePhysics({
      carriage,
      throttle: 1,
      steer: 0.2,
      boost: false,
      dt: 0.04,
      sampleGroundY: (_x, z) => -z * 0.05,
      sampleWaterDepth: () => 0,
    });
  }
  assert.ok(carriage.speed > 3, 'throttle should accelerate carriage');
  assert.ok(carriage.wheelAngle > 1, 'carriage wheels should rotate with travel distance');
  assert.ok(carriage.z < -1, 'yaw 0 moves carriage forward along -Z');
  assert.ok(carriage.pitch > 0, 'uphill along -Z should pitch carriage nose upward');

  // Hitting deep water reverses momentum softly and stops forward entry
  const prevZ = carriage.z;
  const hit = stepCarriagePhysics({
    carriage,
    throttle: 1,
    steer: 0,
    boost: false,
    dt: 0.04,
    sampleGroundY: () => 0,
    sampleWaterDepth: () => 2.5,
  });
  waterBlocked = hit.hitWater;
  assert.equal(waterBlocked, true);
  assert.equal(carriage.z, prevZ);
  assert.ok(carriage.speed < 0);
});

test('stepMerchantShipAlongLane patrols and reverses direction cleanly at lane endpoints', () => {
  const ship = makeVessel('ship', 0, 0);
  const lane = [
    { x: -100, z: 0 },
    { x: 0, z: 0 },
    { x: 100, z: 0 },
  ];
  let progress = 0.96;
  let direction: 1 | -1 = 1;
  for (let i = 0; i < 40; i++) {
    const res = stepMerchantShipAlongLane({
      vessel: ship,
      waypoints: lane,
      progress,
      direction,
      speed: 20,
      dt: 0.05,
      elapsedSec: i * 0.05,
    });
    progress = res.progress;
    direction = res.direction;
  }
  assert.equal(direction, -1, 'merchant ship should reverse at the end of a shipping lane');
  assert.ok(progress < 1 && progress >= 0);
  assert.ok(ship.x >= -100 && ship.x <= 100);
});

test('computeRowingOarAngles rests when stopped and strokes asymmetrically while turning', () => {
  const idle = computeRowingOarAngles(1.2, 0, 0);
  assert.equal(idle.oarLeftYaw, 0);
  assert.equal(idle.oarRightYaw, 0);
  assert.equal(idle.strokeDip, 0);

  const straight = computeRowingOarAngles(Math.PI * 0.5, 6.0, 0);
  assert.ok(Math.abs(straight.oarLeftYaw) > 0.3);
  assert.ok(Math.abs(straight.oarLeftYaw + straight.oarRightYaw) < 1e-6);

  const turning = computeRowingOarAngles(Math.PI * 0.5, 6.0, 0.8);
  assert.ok(Math.abs(turning.oarLeftYaw) > Math.abs(turning.oarRightYaw), 'steering should favor outer oar stroke');
});

test('resolveWhistleSpawnPoint places horse behind-right of player at summon distance', () => {
  const p = resolveWhistleSpawnPoint(100, 200, 0);
  const dist = Math.hypot(p.x - 100, p.z - 200);
  assert.ok(dist > 13 && dist < 16, `expected ~14.6m summon offset, got ${dist}`);
});

test('canOccupyWaterPosition uses multi-point draft probe and blocks angled ship near shallow reef', () => {
  // Shallow reef to the north (-4.8m bow offset of a ship pointing north/yaw=0)
  const reefDepth = (x: number, z: number) => (z < -3.0 && Math.abs(x) < 2.5 ? 0.8 : 6.0);
  const blocked = canOccupyWaterPosition(0, 0, 0, true, 1.95, reefDepth, () => true);
  assert.equal(blocked, false, 'ship bow entering shallow reef must be blocked');

  const clear = canOccupyWaterPosition(10, 0, 0, true, 1.95, reefDepth, () => true);
  assert.equal(clear, true, 'ship clear of shallow reef in deep water should be allowed');
});

test('stepBoatPhysics slides smoothly along obstacles instead of clipping or dead-stopping', () => {
  const ship = makeVessel('ship', 0.8, 0);
  ship.yaw = 0.55; // angled diagonally toward wall at x = -3.4
  ship.speed = 6.0;
  const startZ = ship.z;
  const startX = ship.x;
  const res = stepBoatPhysics({
    vessel: ship,
    throttle: 1,
    steer: 0,
    boost: false,
    dt: 0.08,
    elapsedSec: 1.0,
    sampleWaterDepth: () => 8.0,
    sampleOceanOrWater: () => true,
    isObstacleBlocked: (x, _z, r) => x - r < -3.4,
  });
  assert.equal(res.hitShore, true, 'deflection should report shore/obstacle contact');
  assert.ok(ship.x >= startX - 0.05, 'vessel must not clip through pier/seawall obstacle along X');
  assert.ok(ship.z < startZ, 'vessel angled along a pier should slide cleanly along open Z axis');
});

test('sampleSeaLaneSpline produces smooth curved waypoints', () => {
  const pts = [
    { x: 0, z: 0 },
    { x: 50, z: 40 },
    { x: 100, z: 0 },
  ];
  const mid = sampleSeaLaneSpline(pts, 0.5);
  assert.ok(Math.abs(mid.x - 50) < 1e-4);
  assert.ok(mid.z > 30, 'spline midpoint should smoothly follow the curve apex');
  assert.ok(Math.hypot(mid.dx, mid.dz) > 10, 'spline derivative should be non-zero along lane');
});

test('buildValidatedDeepWaterLane rejects dry-land waypoints and traces contiguous deep water', () => {
  // Deep northern ocean strip z < -60, dry land elsewhere
  const depthFn = (_x: number, z: number) => (z < -60 ? 7.5 : 0);
  const landLane = [
    { x: -100, z: 20 },
    { x: -50, z: 30 },
    { x: 0, z: 25 },
  ];
  const validated = buildValidatedDeepWaterLane(landLane, depthFn, 2.6);
  assert.ok(validated.length >= 2, 'fallback tracer should locate deep-water ocean corridor');
  for (const pt of validated) {
    assert.ok(depthFn(pt.x, pt.z) >= 2.6, `traced waypoint (${pt.x},${pt.z}) must stay in deep water`);
  }
});

test('resolveHarborApproachBuoys places port/starboard gate buoys only in safe depth', () => {
  const buoys = resolveHarborApproachBuoys(0, 0, -1, 0, (_x, z) => (z < 0 ? 0.4 : 4.5));
  assert.ok(buoys.length >= 1);
  for (const b of buoys) {
    assert.equal(b.side, 'port', 'shallow starboard side should be omitted');
  }
});

test('stepMerchantShipAlongLane reverses safely if shallow water lies ahead', () => {
  const ship = makeVessel('ship', 0, 0);
  const lane = [
    { x: 0, z: 0 },
    { x: 100, z: 0 },
  ];
  const res = stepMerchantShipAlongLane({
    vessel: ship,
    waypoints: lane,
    progress: 0.4,
    direction: 1,
    speed: 12,
    dt: 0.05,
    elapsedSec: 2.0,
    sampleWaterDepth: (x) => (x > 35 ? 0.5 : 8.0),
    sampleOceanOrWater: (x) => x <= 35,
  });
  assert.equal(res.direction, -1, 'merchant ship should reverse before touching shallow water');
  assert.equal(res.progress, 0.4, 'merchant ship should not advance into shallow water');
});

test('resolveSafeVesselSpawnPoint nudges shallow/blocked hulls into clear water and supports skiff river depth', () => {
  const oceanDepth = (x: number) => (x < 0 ? 0.2 : 3.5);
  const resShip = resolveSafeVesselSpawnPoint({
    x: -4,
    z: 0,
    yaw: 0,
    kind: 'ship',
    vesselClass: 'sloop',
    sampleWaterDepth: oceanDepth,
    sampleOceanOrWater: (x) => oceanDepth(x) > 0.1,
  });
  assert.equal(resShip.nudged, true);
  assert.ok(resShip.x > 0, 'ship should be nudged east into deeper water');

  const riverDepth = (x: number) => (Math.abs(x - 5) < 2.2 ? 0.45 : 0.1);
  const resSkiff = resolveSafeVesselSpawnPoint({
    x: 0,
    z: 0,
    yaw: 0,
    kind: 'rowboat',
    vesselClass: 'skiff',
    sampleWaterDepth: riverDepth,
    sampleOceanOrWater: (x) => riverDepth(x) > 0.1,
  });
  assert.equal(resSkiff.nudged, true);
  assert.ok(riverDepth(resSkiff.x) >= 0.42, 'skiff should relax to safe shallow river channel');
});

test('recoverStuckVessel nudges trapped hulls outward and falls back to home berth when encircled', () => {
  const stuck = makeVessel('ship', -6, 0);
  stuck.homeX = 25;
  stuck.homeZ = 0;
  stuck.speed = 3.2;

  const openRight = (x: number) => (x > 10 ? 4.5 : 0.3);
  const res1 = recoverStuckVessel(stuck, openRight, (x) => openRight(x) > 0.1);
  assert.equal(res1.recovered, true);
  assert.equal(res1.usedHomeBerth, false);
  assert.equal(stuck.speed, 0);
  assert.ok(openRight(stuck.x) >= 1.85);

  const encircled = makeVessel('ship', -100, -100);
  encircled.homeX = 50;
  encircled.homeZ = 50;
  const homePool = (x: number, z: number) => (Math.hypot(x - 50, z - 50) < 12 ? 4.5 : 0.2);
  const res2 = recoverStuckVessel(encircled, homePool, (x, z) => homePool(x, z) > 0.1);
  assert.equal(res2.recovered, true);
  assert.equal(res2.usedHomeBerth, true);
  assert.ok(Math.hypot(encircled.x - 50, encircled.z - 50) < 12);
});

test('computeVesselSeatWorldPos rotates bench and helm offsets accurately with vessel yaw', () => {
  const sloop = makeVessel('ship', 10, 20);
  sloop.vesselClass = 'sloop';
  sloop.y = SEA_LEVEL + 0.25;
  sloop.yaw = Math.PI / 2;
  sloop.pitch = 0;
  sloop.roll = 0;
  const seat = computeVesselSeatWorldPos(sloop);
  // Default sloop local seat is (0, 2.66, 3.05). Rotated +90deg around Y: +Z maps to +X.
  assert.ok(Math.abs(seat.x - (10 + 3.05)) < 1e-3);
  assert.ok(Math.abs(seat.z - 20) < 1e-3);
  assert.ok(Math.abs(seat.y - (sloop.y + 2.66)) < 1e-3);
  assert.ok(Math.abs(seat.yaw - (sloop.yaw + Math.PI)) < 1e-3);
});

test('computeBoatCameraTarget scales pullback, FOV boost, and clamped horizon roll by vessel class', () => {
  const skiffCam = computeBoatCameraTarget('skiff', 0, 0);
  const sloopCam = computeBoatCameraTarget('sloop', 0, 0);
  const galleonCam = computeBoatCameraTarget('galleon', 0, 0);
  assert.ok(skiffCam.camDist < sloopCam.camDist && sloopCam.camDist < galleonCam.camDist);
  assert.ok(skiffCam.lookHeight < sloopCam.lookHeight && sloopCam.lookHeight < galleonCam.lookHeight);

  const fastTurn = computeBoatCameraTarget('sloop', 15.2, 1);
  assert.ok(fastTurn.fovBoost > 0);
  assert.ok(fastTurn.camDist > sloopCam.camDist);
  assert.ok(Math.abs(fastTurn.horizonRoll) > 0 && Math.abs(fastTurn.horizonRoll) <= 0.032);
});

test('stepBoatPhysics gives distinct agility and top speed across skiff, sloop, and galleon', () => {
  const openWater = () => 6.0;
  const skiff = makeVessel('rowboat', 0, 0);
  skiff.vesselClass = 'skiff';
  const sloop = makeVessel('ship', 0, 0);
  sloop.vesselClass = 'sloop';
  const galleon = makeVessel('ship', 0, 0);
  galleon.vesselClass = 'galleon';

  for (let i = 0; i < 60; i++) {
    stepBoatPhysics({ vessel: skiff, throttle: 1, steer: 1, boost: false, dt: 0.05, elapsedSec: i * 0.05, sampleWaterDepth: openWater, sampleOceanOrWater: () => true });
    stepBoatPhysics({ vessel: sloop, throttle: 1, steer: 1, boost: false, dt: 0.05, elapsedSec: i * 0.05, sampleWaterDepth: openWater, sampleOceanOrWater: () => true });
    stepBoatPhysics({ vessel: galleon, throttle: 1, steer: 1, boost: false, dt: 0.05, elapsedSec: i * 0.05, sampleWaterDepth: openWater, sampleOceanOrWater: () => true });
  }
  assert.ok(skiff.yaw > sloop.yaw && sloop.yaw > galleon.yaw, 'skiff should turn faster than sloop, and sloop faster than galleon');
  assert.ok(sloop.speed > galleon.speed, 'coastal sloop should outrun heavier galleon');
});

test('outer world discovery and floating-origin precision remain deterministic and bounded at ±50,000m', () => {
  const seed = 424242;
  const farX = 50000;
  const farZ = -50000;
  const c1 = resolveCountryAt(farX, farZ, seed);
  const c2 = resolveCountryAt(farX, farZ, seed);
  assert.equal(c1.id, c2.id);
  assert.equal(c1.centerX, c2.centerX);
  assert.equal(c1.centerZ, c2.centerZ);

  const shift = computeFloatingOriginShift(farX, farZ, 0, 0, 108);
  assert.equal(shift.shifted, true);
  assert.ok(Math.abs(farX - shift.originX) <= 54, 'shifted render X stays within half a chunk of 0');
  assert.ok(Math.abs(farZ - shift.originZ) <= 54, 'shifted render Z stays within half a chunk of 0');
  assert.equal(Math.abs(shift.originX % 108), 0);
  assert.equal(Math.abs(shift.originZ % 108), 0);

  // Deterministically locate an outer landmark far past any starter array bounds
  let foundLandmark = false;
  for (let cx = 460; cx < 490 && !foundLandmark; cx++) {
    const lm = resolveChunkLandmark(cx, -460, seed, 'meadow', 0, 108);
    if (lm) {
      foundLandmark = true;
      const lm2 = resolveChunkLandmark(cx, -460, seed, 'meadow', 0, 108);
      assert.deepEqual(lm, lm2);
    }
  }
  assert.ok(foundLandmark, 'procedural landmarks should continue spawning at cx >= 460 (~50km)');
});

test('resolveChunkShipwreckSite strictly rejects deep open ocean and grounds wrecks on coasts/sandbars/reefs', () => {
  // Pure deep ocean (14m everywhere) must NEVER spawn a shipwreck
  for (let cx = 2; cx < 18; cx++) {
    const deep = resolveChunkShipwreckSite({
      cx,
      cz: -3,
      worldSeed: 91234,
      chunkSize: 108,
      sampleWaterDepth: () => 14.0,
      sampleOceanFactor: () => 0.9,
    });
    assert.equal(deep, null, 'mid-ocean chunks must not spawn shipwrecks');
  }

  // Coastal shelf sloping from dry shore into shallow reef produces deterministic grounded wreck
  let found = null;
  for (let cx = 2; cx < 24 && !found; cx++) {
    found = resolveChunkShipwreckSite({
      cx,
      cz: -2,
      worldSeed: 91234,
      chunkSize: 108,
      sampleWaterDepth: (wx) => {
        const local = Math.abs(((wx % 108) + 108) % 108 - 54);
        return Math.max(0, 0.2 + local * 0.08);
      },
      sampleOceanFactor: () => 0.45,
    });
  }
  assert.ok(found, 'coastal/reef shelf should deterministically spawn a shipwreck');
  assert.ok(found.seabedY <= SEA_LEVEL - 0.25 && found.seabedY >= SEA_LEVEL - 3.2);
  assert.ok(['cove', 'sandbar', 'reef'].includes(found.variant));
});

test('resolveChunkFishingSkiffSite stays within calm coastal depths', () => {
  let found = null;
  for (let cx = 2; cx < 20 && !found; cx++) {
    found = resolveChunkFishingSkiffSite({
      cx,
      cz: 2,
      worldSeed: 55112,
      chunkSize: 108,
      sampleWaterDepth: () => 2.6,
      sampleOceanFactor: () => 0.4,
    });
  }
  assert.ok(found);
  const deep = resolveChunkFishingSkiffSite({
    cx: 3,
    cz: 2,
    worldSeed: 55112,
    chunkSize: 108,
    sampleWaterDepth: () => 15.0,
    sampleOceanFactor: () => 0.9,
  });
  assert.equal(deep, null);
});

test('stepVesselSupplies drains gently offshore, refills at ports, and never stalls vessels', () => {
  const offshore = stepVesselSupplies({
    supplies: 20.02,
    isMoving: true,
    isShip: true,
    nearPort: false,
    dt: 0.1,
  });
  assert.ok(offshore.supplies < 20);
  assert.equal(offshore.crossedLow, true);

  const refill = stepVesselSupplies({
    supplies: 40,
    isMoving: false,
    isShip: true,
    nearPort: true,
    dt: 0.1,
  });
  assert.ok(refill.supplies > 40);
  assert.equal(resolveSupplySpeedFactor(100), 1.0);
  assert.equal(resolveSupplySpeedFactor(0), 0.78);
});

test('resolveShorelinePortPlacement rejects deep open sea and inland sites and anchors cleanly to coasts', () => {
  const openSea = resolveShorelinePortPlacement({
    targetX: 0,
    targetZ: 0,
    sampleWaterDepth: () => 18.0,
  });
  assert.equal(openSea, null, 'open mid-sea must never spawn a detached port');

  const inland = resolveShorelinePortPlacement({
    targetX: 0,
    targetZ: 0,
    sampleWaterDepth: () => 0,
  });
  assert.equal(inland, null, 'pure dry inland must never spawn a port');

  const coastlines: Array<{ name: string; depth: (x: number, z: number) => number; expectX: number; expectZ: number }> = [
    { name: 'west', depth: (x) => (x < 0 ? Math.min(10, -x * 0.16) : 0), expectX: -1, expectZ: 0 },
    { name: 'east', depth: (x) => (x > 0 ? Math.min(10, x * 0.16) : 0), expectX: 1, expectZ: 0 },
    { name: 'north', depth: (_x, z) => (z < 0 ? Math.min(10, -z * 0.16) : 0), expectX: 0, expectZ: -1 },
    { name: 'south', depth: (_x, z) => (z > 0 ? Math.min(10, z * 0.16) : 0), expectX: 0, expectZ: 1 },
  ];

  for (const coast of coastlines) {
    const placement = resolveShorelinePortPlacement({
      targetX: 0,
      targetZ: 0,
      sampleWaterDepth: coast.depth,
    });
    assert.ok(placement && placement.valid && placement.anchoredToLand, `expected valid placement for ${coast.name} coast`);
    assert.ok(coast.depth(placement.pierTipX, placement.pierTipZ) >= 1.05, `${coast.name} pier tip must reach safe draft depth`);
    assert.ok(coast.depth(placement.shipBerthX, placement.shipBerthZ) >= 1.85, `${coast.name} ship berth must sit in navigable depth`);
    assert.equal(coast.depth(placement.roadEndX, placement.roadEndZ), 0, `${coast.name} road end must connect onto dry land`);

    const localSea = portLocalToWorld(placement.quayX, placement.quayZ, placement.quayYaw, -1, 0);
    const dx = localSea.x - placement.quayX;
    const dz = localSea.z - placement.quayZ;
    assert.ok(
      dx * coast.expectX + dz * coast.expectZ > 0.9,
      `${coast.name} coast quayYaw must align local -X seaward`,
    );
  }
});

test('normalizeOwnedBoatTiers defaults older or corrupt saves safely and deduplicates valid tiers', () => {
  assert.deepEqual(normalizeOwnedBoatTiers(undefined), ['raft_skiff']);
  assert.deepEqual(normalizeOwnedBoatTiers('bad_value'), ['raft_skiff']);
  assert.deepEqual(
    normalizeOwnedBoatTiers(['invalid_hull', 'adventure_sloop', 'adventure_sloop', 'coastal_rowboat']),
    ['raft_skiff', 'adventure_sloop', 'coastal_rowboat'],
  );
});

test('canCraftBoatTier validates ownership and material requirements across BOAT_CRAFT_TIERS', () => {
  const sloop = BOAT_CRAFT_TIERS.find((t) => t.id === 'adventure_sloop')!;
  const skiff = BOAT_CRAFT_TIERS.find((t) => t.id === 'raft_skiff')!;

  const already = canCraftBoatTier(skiff, {}, ['raft_skiff']);
  assert.equal(already.alreadyOwned, true);
  assert.equal(already.allowed, false);

  const missing = canCraftBoatTier(sloop, { wood: 5, iron: 1 }, ['raft_skiff']);
  assert.equal(missing.allowed, false);
  assert.equal(missing.alreadyOwned, false);
  assert.ok(missing.missing.length >= 2);

  const ready = canCraftBoatTier(sloop, { wood: 12, iron: 4, hide: 3, stone: 2 }, ['raft_skiff']);
  assert.equal(ready.allowed, true);
  assert.equal(ready.missing.length, 0);
});



