export const MAX_OXYGEN = 100;
export const OXYGEN_DRAIN_PER_SEC = 7.5; // ~13.3s underwater breath duration
export const OXYGEN_REFILL_PER_SEC = 32; // ~3.1s surface breath recovery
export const DROWNING_DAMAGE_PER_SEC = 10;

export const MAX_LAND_WADE_BLOCKS = 1;
export const MAX_LAND_WADE_METERS = 1.15; // 1 block deep max before animals/NPCs steer back
export const MIN_FISH_WATER_DEPTH_METERS = 2.15; // >= ~2 blocks deep required for fish

export type WaterZoneKind =
  | 'land'
  | 'river'
  | 'lake'
  | 'shallow_coast'
  | 'ocean'
  | 'deep_ocean';

export type FishVariant = 'river' | 'ocean' | 'tropical';

export interface OxygenStepResult {
  oxygen: number;
  drownDamage: number;
  isHeadUnderwater: boolean;
}

/**
 * Steps player oxygen/breath while underwater and refills cleanly at the water surface.
 */
export function stepOxygenLevel(params: {
  oxygen: number;
  dt: number;
  isHeadUnderwater: boolean;
}): OxygenStepResult {
  const safeDt = Math.max(0, Math.min(0.25, params.dt));
  if (!params.isHeadUnderwater) {
    return {
      oxygen: Math.min(MAX_OXYGEN, params.oxygen + OXYGEN_REFILL_PER_SEC * safeDt),
      drownDamage: 0,
      isHeadUnderwater: false,
    };
  }
  const nextOxygen = Math.max(0, params.oxygen - OXYGEN_DRAIN_PER_SEC * safeDt);
  const drownDamage = nextOxygen <= 0 ? DROWNING_DAMAGE_PER_SEC * safeDt : 0;
  return {
    oxygen: nextOxygen,
    drownDamage,
    isHeadUnderwater: true,
  };
}

export interface PlayerWaterStepInput {
  worldY: number;
  vy: number;
  floorY: number;
  ceilingY: number | null;
  seaLevel: number;
  waterDepth: number;
  onBridge: boolean;
  mounted: boolean;
  swimUp: boolean;
  diveDown: boolean;
  lookDiveInput: number; // +down, -up when moving
  isMoving: boolean;
  sprintSwim?: boolean;
  swimDirY?: number; // +1 looking/aiming up, -1 looking/aiming down during 3D swim
  shoreExitFloorY?: number | null; // shallow shore/dock floor ahead for clean exit
  dt: number;
}

export interface PlayerWaterStepResult {
  worldY: number;
  vy: number;
  grounded: boolean;
  inSwimWater: boolean;
  isWading: boolean;
  speedMultiplier: number;
}

/**
 * Computes Minecraft-style water movement & buoyancy for on-foot heroes and mounted horses:
 * - Horses wade smoothly in <= 1 block water and slow down + float near surface in deep water.
 * - On-foot heroes swim with true 3D directional movement, Space (ascend), Dive (C/Ctrl), Shift swim burst, and clean shore exit.
 */
export function stepPlayerWaterPhysics(input: PlayerWaterStepInput): PlayerWaterStepResult {
  const dt = Math.max(0, Math.min(0.1, input.dt));
  const depth = input.onBridge ? 0 : Math.max(0, input.waterDepth);
  const inSwimWater = depth > MAX_LAND_WADE_METERS;
  const isWading = depth > 0.18 && !inSwimWater;

  if (!inSwimWater) {
    const speedMultiplier = isWading ? (input.mounted ? 0.88 : 0.78) : 1.0;
    return {
      worldY: input.worldY,
      vy: input.vy,
      grounded: true,
      inSwimWater: false,
      isWading,
      speedMultiplier,
    };
  }

  // Deep water (> 1 block)
  const surfaceTargetY = input.mounted ? input.seaLevel - 0.72 : input.seaLevel - 0.56;
  let nextVy = input.vy;
  const boostFactor = input.sprintSwim ? 1.42 : 1.0;
  const aimDirY = input.swimDirY ?? (Math.abs(input.lookDiveInput) > 0.22 ? -input.lookDiveInput : 0);

  if (input.mounted) {
    // Warhorses swim near the surface and slow down in deeper water
    const desiredY = input.swimUp ? input.seaLevel - 0.32 : surfaceTargetY;
    nextVy += (desiredY - input.worldY) * 10.5 * dt;
    nextVy *= Math.exp(-6.0 * dt);
  } else if (input.swimUp) {
    if (input.worldY < input.seaLevel + 0.18) {
      nextVy = Math.max(nextVy, 5.6 * (input.sprintSwim ? 1.15 : 1.0));
    } else {
      nextVy = Math.min(nextVy, 0.85);
    }
  } else if (input.diveDown) {
    nextVy = Math.min(nextVy, -4.6 * (input.sprintSwim ? 1.2 : 1.0));
  } else if (input.isMoving && Math.abs(aimDirY) > 0.18) {
    // True 3D directional swim following pitch when diving below or rising from depth
    const targetSwimVy = aimDirY * 5.0 * boostFactor;
    if (input.worldY >= surfaceTargetY - 0.18 && targetSwimVy > 0) {
      // Keep surface cruising level instead of hopping awkwardly above waves
      nextVy += (surfaceTargetY - input.worldY) * 8.5 * dt;
      nextVy *= Math.exp(-6.0 * dt);
    } else {
      nextVy += (targetSwimVy - nextVy) * Math.min(1, 5.8 * dt);
    }
  } else if (input.worldY > surfaceTargetY - 0.42) {
    // Near surface: buoy cleanly so hero floats at breathing height with subtle bob
    nextVy += (surfaceTargetY - input.worldY) * 9.0 * dt;
    nextVy *= Math.exp(-6.2 * dt);
  } else {
    // Submerged at mid-depth: gentle neutral hover drag for exploring reefs & trenches
    nextVy += -0.28 * dt;
    nextVy *= Math.exp(-5.4 * dt);
  }

  // Clean shore / dock / ladder exit assist when moving onto shallow ground ahead
  let shoreCanLift = false;
  if (
    !input.mounted &&
    input.shoreExitFloorY !== undefined &&
    input.shoreExitFloorY !== null &&
    input.shoreExitFloorY >= input.seaLevel - MAX_LAND_WADE_METERS &&
    (input.isMoving || input.swimUp) &&
    input.worldY >= input.shoreExitFloorY - 1.25
  ) {
    shoreCanLift = true;
    nextVy = Math.max(nextVy, 4.2);
  }

  let nextY = input.worldY + nextVy * dt;
  const maxSwimY = shoreCanLift
    ? Math.max(input.seaLevel + 0.35, (input.shoreExitFloorY ?? input.seaLevel) + 0.12)
    : input.mounted
      ? input.seaLevel - 0.2
      : input.seaLevel + 0.28;
  if (nextY > maxSwimY) {
    nextY = maxSwimY;
    if (nextVy > 0) nextVy = 0;
  }
  if (input.ceilingY !== null && nextVy > 0 && nextY + 1.82 > input.ceilingY) {
    nextY = Math.max(input.floorY, input.ceilingY - 1.82);
    nextVy = 0;
  }
  if (nextY <= input.floorY) {
    nextY = input.floorY;
    nextVy = 0;
  }

  const baseSpeedMult = input.mounted ? 0.52 : input.worldY < input.seaLevel - 1.2 ? 0.56 : 0.64;
  return {
    worldY: nextY,
    vy: nextVy,
    grounded: true,
    inSwimWater: true,
    isWading: false,
    speedMultiplier: input.mounted ? baseSpeedMult : baseSpeedMult * boostFactor,
  };
}

export interface LandActorWaterStepInput {
  x: number;
  z: number;
  desiredX: number;
  desiredZ: number;
  seaLevel: number;
  bodyDraft: number; // ~0.48 for animals, ~0.62 for humanoids/horses
  sampleGroundY: (wx: number, wz: number) => number;
  isOnBridge?: (wx: number, wz: number) => boolean;
  timeSec: number;
  phase?: number;
}

export interface LandActorWaterStepResult {
  x: number;
  z: number;
  y: number;
  inDeepWater: boolean;
  speedScale: number;
  steeredYaw: number | null;
}

const SHORE_PROBE_ANGLES = 8;

/**
 * Finds the best dry/shallow direction around (x, z) when an animal or NPC is already in deep water.
 */
export function findNearestDryShoreDirection(
  x: number,
  z: number,
  seaLevel: number,
  sampleGroundY: (wx: number, wz: number) => number,
  isOnBridge?: (wx: number, wz: number) => boolean,
): { dx: number; dz: number } | null {
  let bestDx = 0;
  let bestDz = 0;
  let bestScore = -Infinity;

  for (let i = 0; i < SHORE_PROBE_ANGLES; i++) {
    const a = (i / SHORE_PROBE_ANGLES) * Math.PI * 2;
    const ux = Math.sin(a);
    const uz = Math.cos(a);
    for (const dist of [4, 10, 20, 34]) {
      const px = x + ux * dist;
      const pz = z + uz * dist;
      if (isOnBridge?.(px, pz)) {
        const score = 100 - dist;
        if (score > bestScore) {
          bestScore = score;
          bestDx = ux;
          bestDz = uz;
        }
        break;
      }
      const depth = Math.max(0, seaLevel - sampleGroundY(px, pz));
      if (depth <= MAX_LAND_WADE_METERS) {
        const score = 90 - dist - depth * 6;
        if (score > bestScore) {
          bestScore = score;
          bestDx = ux;
          bestDz = uz;
        }
        break;
      }
      const falloffScore = -depth - dist * 0.15;
      if (falloffScore > bestScore) {
        bestScore = falloffScore;
        bestDx = ux;
        bestDz = uz;
      }
    }
  }

  const len = Math.hypot(bestDx, bestDz);
  if (len < 1e-5) return null;
  return { dx: bestDx / len, dz: bestDz / len };
}

/**
 * Resolves land-animal & NPC movement against water depth:
 * - Blocks/steers land actors away from entering water > 1 block deep.
 * - If knocked/spawned in deep water, floats & bobs at SEA_LEVEL, swims slowly, and steers to shore.
 */
export function resolveLandActorWaterMovement(
  input: LandActorWaterStepInput,
): LandActorWaterStepResult {
  const depthAt = (wx: number, wz: number): number => {
    if (input.isOnBridge?.(wx, wz)) return 0;
    return Math.max(0, input.seaLevel - input.sampleGroundY(wx, wz));
  };

  const curDepth = depthAt(input.x, input.z);
  const stepDx = input.desiredX - input.x;
  const stepDz = input.desiredZ - input.z;
  const stepLen = Math.hypot(stepDx, stepDz);

  // Case 1: Already knocked or spawned into deep water (> 1 block) -> float/bob & swim toward nearest shore
  if (curDepth > MAX_LAND_WADE_METERS) {
    const shoreDir = findNearestDryShoreDirection(
      input.x,
      input.z,
      input.seaLevel,
      input.sampleGroundY,
      input.isOnBridge,
    );
    const swimDist = Math.max(stepLen, 0.025) * 0.44;
    let outX = input.x;
    let outZ = input.z;
    let yaw: number | null = null;

    if (shoreDir) {
      outX = input.x + shoreDir.dx * swimDist;
      outZ = input.z + shoreDir.dz * swimDist;
      yaw = Math.atan2(shoreDir.dx, shoreDir.dz);
    }

    const floorY = input.sampleGroundY(outX, outZ);
    const bob = Math.sin(input.timeSec * 4.2 + (input.phase ?? 0)) * 0.08;
    const floatY = Math.max(floorY + 0.02, input.seaLevel - input.bodyDraft + bob);

    return {
      x: outX,
      z: outZ,
      y: floatY,
      inDeepWater: true,
      speedScale: 0.44,
      steeredYaw: yaw,
    };
  }

  // Case 2: On dry or shallow (<= 1 block) ground — check candidate move ahead
  const nextDepth = depthAt(input.desiredX, input.desiredZ);
  // Look slightly ahead too so fast actors steer smoothly before plunging off a steep ledge
  const lookAheadScale = stepLen > 1e-4 ? 1.8 / stepLen : 0;
  const aheadX = input.x + stepDx * Math.max(1, lookAheadScale);
  const aheadZ = input.z + stepDz * Math.max(1, lookAheadScale);
  const aheadDepth = stepLen > 1e-4 ? depthAt(aheadX, aheadZ) : curDepth;

  if (nextDepth <= MAX_LAND_WADE_METERS && aheadDepth <= MAX_LAND_WADE_METERS) {
    const groundY = input.sampleGroundY(input.desiredX, input.desiredZ);
    return {
      x: input.desiredX,
      z: input.desiredZ,
      y: groundY + 0.02,
      inDeepWater: false,
      speedScale: nextDepth > 0.2 ? 0.8 : 1.0,
      steeredYaw: stepLen > 1e-4 ? Math.atan2(stepDx, stepDz) : null,
    };
  }

  // Steer tangentially or back onto dry land instead of entering deep water
  if (stepLen > 1e-4) {
    const ux = stepDx / stepLen;
    const uz = stepDz / stepLen;
    const candidates: ReadonlyArray<readonly [number, number]> = [
      [-uz, ux], // 90 deg left along shoreline
      [uz, -ux], // 90 deg right along shoreline
      [ux * 0.5 - uz * 0.866, uz * 0.5 + ux * 0.866],
      [ux * 0.5 + uz * 0.866, uz * 0.5 - ux * 0.866],
      [-ux, -uz], // turn back toward land
    ];

    for (const [cx, cz] of candidates) {
      const tx = input.x + cx * stepLen;
      const tz = input.z + cz * stepLen;
      const probeX = input.x + cx * Math.max(stepLen, 1.5);
      const probeZ = input.z + cz * Math.max(stepLen, 1.5);
      if (depthAt(tx, tz) <= MAX_LAND_WADE_METERS && depthAt(probeX, probeZ) <= MAX_LAND_WADE_METERS) {
        return {
          x: tx,
          z: tz,
          y: input.sampleGroundY(tx, tz) + 0.02,
          inDeepWater: false,
          speedScale: 0.9,
          steeredYaw: Math.atan2(cx, cz),
        };
      }
    }
  }

  return {
    x: input.x,
    z: input.z,
    y: input.sampleGroundY(input.x, input.z) + 0.02,
    inDeepWater: false,
    speedScale: 0,
    steeredYaw: null,
  };
}

export interface FishSimState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  schoolCenterX: number;
  schoolCenterZ: number;
  variant: FishVariant;
  phase: number;
  speed: number;
  fleeTimer: number;
  strandedTimer: number;
  alive: boolean;
}

export interface FishStepInput {
  fish: FishSimState;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerSwinging: boolean;
  seaLevel: number;
  dt: number;
  sampleGroundY: (wx: number, wz: number) => number;
}

/**
 * Steps a single fish cleanly inside water >= 2 blocks deep:
 * - Never clips through the seabed or jumps above SEA_LEVEL.
 * - Flees briefly when player swims near or swings nearby.
 * - Flops and despawns if stranded above water/on dry land.
 */
export function stepFishSimulation(input: FishStepInput): {
  flopRoll: number;
  justStrandedDespawn: boolean;
} {
  const { fish } = input;
  if (!fish.alive) return { flopRoll: 0, justStrandedDespawn: false };

  const dt = Math.max(0.001, Math.min(0.08, input.dt));
  const curGroundY = input.sampleGroundY(fish.x, fish.z);
  const curDepth = input.seaLevel - curGroundY;

  // Stranded check: if terrain changed or fish was pushed onto shallow dry ground (< 0.55m depth) or above SEA_LEVEL
  if (curDepth < 0.55 || fish.y > input.seaLevel - 0.1) {
    fish.strandedTimer += dt;
    fish.y = Math.max(curGroundY + 0.14, Math.min(input.seaLevel - 0.12, fish.y - 2.5 * dt));
    const flopJump = Math.abs(Math.sin(fish.strandedTimer * 14)) * 0.16;
    fish.y = curGroundY + 0.14 + flopJump;
    if (fish.strandedTimer >= 2.2) {
      fish.alive = false;
      return { flopRoll: 0, justStrandedDespawn: true };
    }
    return { flopRoll: Math.sin(fish.strandedTimer * 22) * 1.15, justStrandedDespawn: false };
  }

  fish.strandedTimer = 0;

  // Flee check when player swims right up or swings weapon nearby
  const distPlayer = Math.hypot(input.playerX - fish.x, input.playerZ - fish.z);
  const triggerRadius = input.playerSwinging ? 6.8 : 4.2;
  if (distPlayer < triggerRadius && input.playerY <= input.seaLevel + 1.2) {
    fish.fleeTimer = Math.max(fish.fleeTimer, 2.4);
  }
  if (fish.fleeTimer > 0) {
    fish.fleeTimer = Math.max(0, fish.fleeTimer - dt);
  }

  let targetDx: number;
  let targetDz: number;
  const swimSpd = fish.fleeTimer > 0 ? fish.speed * 2.2 : fish.speed;

  if (fish.fleeTimer > 0 && distPlayer > 0.05) {
    targetDx = (fish.x - input.playerX) / distPlayer;
    targetDz = (fish.z - input.playerZ) / distPlayer;
  } else {
    // Smooth school/river cruise around schoolCenter
    fish.phase += dt * (fish.variant === 'river' ? 0.85 : 0.65);
    const orbitR = fish.variant === 'river' ? 4.2 : 7.5;
    const goalX = fish.schoolCenterX + Math.sin(fish.phase) * orbitR;
    const goalZ = fish.schoolCenterZ + Math.cos(fish.phase * 0.78) * orbitR;
    const gx = goalX - fish.x;
    const gz = goalZ - fish.z;
    const gLen = Math.hypot(gx, gz) || 1;
    targetDx = gx / gLen;
    targetDz = gz / gLen;
  }

  const nextX = fish.x + targetDx * swimSpd * dt;
  const nextZ = fish.z + targetDz * swimSpd * dt;
  const nextGroundY = input.sampleGroundY(nextX, nextZ);
  const nextDepth = input.seaLevel - nextGroundY;

  if (nextDepth >= MIN_FISH_WATER_DEPTH_METERS) {
    fish.x = nextX;
    fish.z = nextZ;
    fish.yaw = Math.atan2(targetDx, targetDz);

    // Clamp cleanly to mid-depth between seabed and below SEA_LEVEL
    const minSafeY = nextGroundY + 0.55;
    const maxSafeY = input.seaLevel - 0.52;
    const midDepthY =
      minSafeY < maxSafeY
        ? minSafeY + (maxSafeY - minSafeY) * (fish.variant === 'river' ? 0.58 : 0.52) +
          Math.sin(fish.phase * 1.9) * Math.min(0.45, (maxSafeY - minSafeY) * 0.25)
        : (minSafeY + maxSafeY) * 0.5;
    fish.y = Math.max(minSafeY, Math.min(maxSafeY, fish.y + (midDepthY - fish.y) * Math.min(1, dt * 3.5)));
  } else {
    // Bounce direction back into deeper water around anchor
    const toAnchorX = fish.schoolCenterX - fish.x;
    const toAnchorZ = fish.schoolCenterZ - fish.z;
    const aLen = Math.hypot(toAnchorX, toAnchorZ);
    if (aLen > 0.2) {
      fish.x += (toAnchorX / aLen) * swimSpd * 0.65 * dt;
      fish.z += (toAnchorZ / aLen) * swimSpd * 0.65 * dt;
      fish.yaw = Math.atan2(toAnchorX, toAnchorZ);
    } else {
      fish.yaw += Math.PI * 0.75;
    }
    fish.y = Math.max(curGroundY + 0.55, Math.min(input.seaLevel - 0.45, fish.y));
  }

  return { flopRoll: 0, justStrandedDespawn: false };
}
