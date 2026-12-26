import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { BuildableKind, CaveBeastKind, DungeonRank, InteriorKind } from './types';
import type { FantasyCreatureKind, LandmarkKind } from './worldAtlasRules';
import { createHouseGroup, createRuinArchGroup, createWatchtowerGroup } from './models';

export interface DungeonGateVisual {
  group: THREE.Group;
  vortex: THREE.Mesh;
  runeRing: THREE.Mesh;
}

export interface DungeonChamberVisual {
  group: THREE.Group;
  exitPortal: THREE.Mesh;
  chestGroup: THREE.Group;
  chestLid: THREE.Mesh;
  runeRing: THREE.Mesh;
}

export interface InteriorSceneVisual {
  group: THREE.Group;
  exitDoorPos: { x: number; z: number };
  chestPos: { x: number; z: number } | null;
  workbenchPos: { x: number; z: number } | null;
  bedPos: { x: number; z: number } | null;
  stovePos: { x: number; z: number } | null;
  chestLid: THREE.Mesh | null;
}

export interface WindmillVisual {
  group: THREE.Group;
  bladeHub: THREE.Group;
}

export interface WaterwheelVisual {
  group: THREE.Group;
  wheel: THREE.Group;
}

export interface CaveWallBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export interface CaveOreSpot {
  kind: 'stone' | 'coal' | 'iron' | 'goldOre' | 'crystal' | 'mythril';
  x: number;
  z: number;
}

export interface CaveBeastSpawn {
  kind: CaveBeastKind;
  x: number;
  z: number;
}

export interface CaveSystemVisual {
  group: THREE.Group;
  exitPos: { x: number; z: number };
  colliders: CaveWallBox[];
  oreSpots: CaveOreSpot[];
  chestSpots: { x: number; z: number }[];
  gateAlcoves: { x: number; z: number; yaw: number }[];
  beastSpawns: CaveBeastSpawn[];
}

export interface BridgeBuildOptions {
  castShadow?: boolean;
  spanLength?: number;
  deckWidth?: number;
  heightOffsetFromWater?: number;
}

export function createBridgeGroup(options: boolean | BridgeBuildOptions = true): THREE.Group {
  const opts = typeof options === 'boolean' ? { castShadow: options } : options;
  const castShadow = opts.castShadow ?? true;
  const spanLength = Math.max(17.6, opts.spanLength ?? 17.6);
  const deckWidth = Math.max(4.6, opts.deckWidth ?? 5.2);
  const deckTopY = Math.max(1.88, opts.heightOffsetFromWater ?? 1.95);
  const halfSpan = spanLength * 0.5;
  const halfW = deckWidth * 0.5;

  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.86 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLength, 0.4, deckWidth), woodMat);
  deck.position.y = deckTopY - 0.2;
  deck.castShadow = castShadow;
  deck.receiveShadow = true;
  group.add(deck);

  // Stone approach ramps & bank abutments at both bridge ends
  for (const dir of [-1, 1] as const) {
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(2.6, deckTopY + 3.8, deckWidth + 0.35), stoneMat);
    abutment.position.set(dir * (halfSpan - 0.7), (deckTopY - 3.8) * 0.5, 0);
    abutment.receiveShadow = true;
    group.add(abutment);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, deckWidth - 0.15), woodMat);
    ramp.position.set(dir * (halfSpan + 1.25), deckTopY - 0.55, 0);
    ramp.rotation.z = dir * -0.22;
    ramp.receiveShadow = true;
    group.add(ramp);
  }

  // Sub-surface stone support piers spaced evenly across the channel
  const pierCount = Math.max(3, Math.round(spanLength / 6.8) + 1);
  const pierH = deckTopY + 5.6;
  for (let i = 0; i < pierCount; i++) {
    const frac = pierCount === 1 ? 0.5 : i / (pierCount - 1);
    const sx = -halfSpan + 1.4 + frac * (spanLength - 2.8);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, pierH, deckWidth + 0.2), stoneMat);
    pier.position.set(sx, deckTopY - 0.2 - pierH * 0.5, 0);
    group.add(pier);
  }

  // Timber railings & posts spanning full deck length
  const postStep = 4.0;
  const railZ = halfW - 0.25;
  for (const sz of [-railZ, railZ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(spanLength - 0.2, 0.18, 0.18), railMat);
    rail.position.set(0, deckTopY + 0.8, sz);
    group.add(rail);
    for (let px = -halfSpan + 0.8; px <= halfSpan - 0.79; px += postStep) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.1, 0.24), railMat);
      post.position.set(px, deckTopY + 0.35, sz);
      group.add(post);
    }
    const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.18, 0.28), railMat);
    endPost.position.set(halfSpan - 0.8, deckTopY + 0.38, sz);
    group.add(endPost);
  }
  return group;
}

export function createDesertHutGroup(castShadow = true): THREE.Group {
  // Large Detailed Desert Courtyard Villa (~8.4m wide x 7.2m deep)
  const group = new THREE.Group();
  const adobeMat = new THREE.MeshStandardMaterial({ color: 0xe7c697, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.86 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 7.6), trimMat);
  plinth.position.y = 0.22;

  const base = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 7.0), adobeMat);
  base.position.y = 2.35;
  base.castShadow = castShadow;
  base.receiveShadow = true;

  const upperRoom = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 4.2), adobeMat);
  upperRoom.position.set(-1.4, 5.2, -0.8);
  upperRoom.castShadow = castShadow;

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.48, 7.4), trimMat);
  parapet.position.y = 4.4;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    adobeMat,
  );
  dome.position.set(-1.4, 6.2, -0.8);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.35, 0.2), woodMat);
  door.position.set(0.6, 1.6, 3.52);

  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.14), glassMat);
  winL.position.set(-2.2, 2.4, 3.52);
  const winR = winL.clone();
  winR.position.x = 2.6;

  // Shaded Pergola Veranda
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 2.6), clothMat);
  canopy.position.set(0, 3.05, 4.6);
  canopy.rotation.x = 0.18;
  for (const px of [-3.0, 0, 3.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), woodMat);
    post.position.set(px, 1.6, 5.6);
    group.add(post);
  }

  group.add(plinth, base, upperRoom, parapet, dome, door, winL, winR, canopy);
  return group;
}

export function createDesertTempleGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9a86c, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.84 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.25 });

  for (let tier = 0; tier < 4; tier++) {
    const w = 12 - tier * 2.2;
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, w), tier % 2 === 0 ? sandMat : trimMat);
    step.position.y = 0.6 + tier * 1.2;
    step.castShadow = castShadow;
    step.receiveShadow = true;
    group.add(step);
  }

  for (const sx of [-3.6, 3.6]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.2, 1.8), sandMat);
    pylon.position.set(sx, 3.1, 4.8);
    pylon.castShadow = castShadow;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.1, 4), goldMat);
    cap.position.set(sx, 6.75, 4.8);
    cap.rotation.y = Math.PI / 4;
    group.add(pylon, cap);
  }

  const portal = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 3.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }),
  );
  portal.position.set(0, 1.6, 4.8);
  group.add(portal);
  return group;
}

export function createFountainGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.25 });

  const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.85, 8), stoneMat);
  outerRim.position.y = 0.42;
  outerRim.castShadow = castShadow;
  outerRim.receiveShadow = true;

  const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.65, 8), waterMat);
  waterPool.position.y = 0.56;

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 2.8, 8), trimMat);
  pedestal.position.y = 1.6;

  const upperBasin = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.2, 0.45, 8), stoneMat);
  upperBasin.position.y = 2.85;

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 8), stoneMat);
  spire.position.y = 3.9;

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
  finial.position.y = 5.05;

  group.add(outerRim, waterPool, pedestal, upperBasin, spire, finial);
  return group;
}

export function createMarketStallGroup(clothColor: number, castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.86 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 1.4), woodMat);
  counter.position.set(0, 0.52, 0);
  counter.castShadow = castShadow;

  for (const [px, pz] of [[-1.7, -0.6], [1.7, -0.6], [-1.7, 0.6], [1.7, 0.6]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.16), woodMat);
    post.position.set(px, 1.38, pz);
    group.add(post);
  }

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 2.3), clothMat);
  canopy.position.set(0, 2.85, 0.15);
  canopy.rotation.x = 0.2;
  canopy.castShadow = castShadow;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 2.32), trimMat);
  stripe.position.set(0, 2.86, 0.15);
  stripe.rotation.x = 0.2;

  // Goods crates on counter
  const crateA = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.35, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.85 }),
  );
  crateA.position.set(-0.9, 1.22, 0);
  const crateB = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.35, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.78 }),
  );
  crateB.position.set(0.8, 1.22, 0);

  group.add(counter, canopy, stripe, crateA, crateB);
  return group;
}

export function createGatehouseGroup(textures: ProceduralTextureSet, castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 });
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
  });

  // Wide 7m road opening between twin towers
  for (const sx of [-4.6, 4.6]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.6, 3.6), stoneMat);
    tower.position.set(sx, 3.8, 0);
    tower.castShadow = castShadow;
    tower.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.4, 4), roofMat);
    roof.position.set(sx, 8.8, 0);
    roof.rotation.y = Math.PI / 4;

    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.1), bannerMat);
    banner.position.set(sx, 4.6, 1.86);

    const torch = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), fireMat);
    torch.position.set(sx + (sx < 0 ? 1.7 : -1.7), 3.4, 1.6);

    group.add(tower, roof, banner, torch);
  }

  // Overhead Gate Bridge Archway (clear height 5.2m so horses ride right through)
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(8.0, 2.2, 2.8), stoneMat);
  archBeam.position.set(0, 6.2, 0);
  archBeam.castShadow = castShadow;

  const battlement = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.65, 3.1), stoneMat);
  battlement.position.set(0, 7.6, 0);

  group.add(archBeam, battlement);
  return group;
}

export function createStreetLanternGroup(sharedGlowMat?: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 });
  const glowMat =
    sharedGlowMat ??
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.6, 8), ironMat);
  post.position.y = 1.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.75), ironMat);
  arm.position.set(0, 3.55, 0.32);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.28), glowMat);
  lamp.position.set(0, 3.25, 0.62);

  group.add(post, arm, lamp);
  return group;
}

export function createIrrigationWheelGroup(castShadow = true): WaterwheelVisual {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.86 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.82,
    roughness: 0.15,
  });

  // Stone irrigation trough canal
  const canalWallL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 22), stoneMat);
  canalWallL.position.set(-1.1, 0.37, 0);
  const canalWallR = canalWallL.clone();
  canalWallR.position.x = 1.1;
  const waterBed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 22), waterMat);
  waterBed.position.set(0, 0.25, 0);

  // Wooden Wheel Supports
  const standL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.8, 0.45), woodMat);
  standL.position.set(-1.4, 1.4, 0);
  const standR = standL.clone();
  standR.position.x = 1.4;

  const wheel = new THREE.Group();
  wheel.position.set(0, 2.2, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.16, 8, 20), woodMat);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);

  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 0.18), woodMat);
    spoke.rotation.x = (i * Math.PI) / 4;
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 0.55), woodMat);
    const ang = (i * Math.PI) / 4;
    paddle.position.set(0, Math.cos(ang) * 1.9, Math.sin(ang) * 1.9);
    paddle.rotation.x = ang;
    paddle.castShadow = castShadow;
    wheel.add(spoke, paddle);
  }

  group.add(canalWallL, canalWallR, waterBed, standL, standR, wheel);
  return { group, wheel };
}

export function createScarecrowGroup(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.3, 6), woodMat);
  post.position.y = 1.15;
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 6), woodMat);
  cross.rotation.z = Math.PI / 2;
  cross.position.y = 1.65;
  const tunic = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.35), coatMat);
  tunic.position.y = 1.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), strawMat);
  head.position.y = 2.1;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.45, 8), hatMat);
  hat.position.y = 2.45;
  group.add(post, cross, tunic, head, hat);
  return group;
}

export function createShrineGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.28 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.3,
  });

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.55, 8), stoneMat);
  dais.position.y = 0.27;
  dais.castShadow = castShadow;

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 0.55), stoneMat);
  pillarL.position.set(-1.5, 2.0, 0);
  const pillarR = pillarL.clone();
  pillarR.position.x = 1.5;

  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 0.8), goldMat);
  beam.position.y = 3.75;

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), crystalMat);
  crystal.position.y = 1.75;

  group.add(dais, pillarL, pillarR, beam, crystal);
  return group;
}

export function createCampsiteGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.88, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
  });

  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.4, 4), clothMat);
  tent.position.set(-2.0, 1.2, -0.8);
  tent.rotation.y = Math.PI / 4;
  tent.castShadow = castShadow;

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    stone.position.set(1.2 + Math.cos(a) * 0.62, 0.16, 0.8 + Math.sin(a) * 0.62);
    group.add(stone);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.78, 6), fireMat);
  flame.position.set(1.2, 0.45, 0.8);

  const logBench = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 2.2, 8), woodMat);
  logBench.rotation.z = Math.PI / 2;
  logBench.position.set(1.2, 0.26, 2.2);

  group.add(tent, flame, logBench);
  return group;
}

export function createOreVeinGroup(
  kind: 'stone' | 'coal' | 'iron' | 'goldOre' | 'crystal' | 'mythril',
  castShadow = true,
): THREE.Group {
  const group = new THREE.Group();
  const rockColor =
    kind === 'crystal' || kind === 'mythril'
      ? 0x1e293b
      : kind === 'coal'
        ? 0x292524
        : 0x57534e;
  const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.88 });
  const oreColor =
    kind === 'iron'
      ? 0xd97706
      : kind === 'coal'
        ? 0x09090b
        : kind === 'goldOre'
          ? 0xfbbf24
          : kind === 'mythril'
            ? 0x06b6d4
            : kind === 'crystal'
              ? 0x38bdf8
              : 0x78716c;
  const oreEmissive =
    kind === 'crystal'
      ? 0x0284c7
      : kind === 'mythril'
        ? 0x0891b2
        : kind === 'goldOre'
          ? 0x78350f
          : 0x000000;
  const oreMat = new THREE.MeshStandardMaterial({
    color: oreColor,
    emissive: oreEmissive,
    emissiveIntensity: kind === 'crystal' || kind === 'mythril' ? 0.95 : kind === 'goldOre' ? 0.25 : 0,
    metalness: kind === 'iron' || kind === 'goldOre' ? 0.78 : 0.25,
    roughness: kind === 'iron' || kind === 'goldOre' ? 0.3 : 0.5,
  });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat);
  mainRock.position.y = 0.65;
  mainRock.scale.set(1.25, 0.85, 1.1);
  mainRock.castShadow = castShadow;
  group.add(mainRock);

  for (let i = 0; i < 4; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), oreMat);
    shard.position.set(
      (i - 1.5) * 0.36,
      0.92 + (i % 2) * 0.22,
      i % 2 === 0 ? -0.32 : 0.34,
    );
    shard.rotation.set(i * 0.6, i * 0.9, 0.3);
    group.add(shard);
  }
  return group;
}

export function createLootCrateGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.28 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.85), woodMat);
  box.position.y = 0.42;
  box.castShadow = castShadow;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.14, 0.89), ironMat);
  band.position.y = 0.52;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.08), ironMat);
  lock.position.set(0, 0.45, 0.45);
  group.add(box, band, lock);
  return group;
}

export function createWindmillGroup(textures: ProceduralTextureSet, castShadow = true): WindmillVisual {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.84 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, side: THREE.DoubleSide });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 8), stoneMat);
  plinth.position.y = 0.32;

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.85, 8.2, 8), stoneMat);
  tower.position.y = 4.4;
  tower.castShadow = castShadow;
  tower.receiveShadow = true;

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.35, 8), woodMat);
  deck.position.y = 4.2;

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.0, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.84 }),
  );
  door.position.set(0, 1.35, 2.7);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(2.35, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 }),
  );
  cap.position.y = 9.6;

  const bladeHub = new THREE.Group();
  bladeHub.position.set(0, 7.3, 2.15);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI) / 2 + 0.35;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 0.16), woodMat);
    arm.position.y = 1.9;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.0, 0.05), sailMat);
    sail.position.set(0.42, 2.1, 0);
    blade.add(arm, sail);
    bladeHub.add(blade);
  }

  group.add(plinth, tower, deck, door, cap, bladeHub);
  return { group, bladeHub };
}

export function createPlayerBuildGroup(
  kind: BuildableKind,
  textures: ProceduralTextureSet,
  castShadow = true,
): THREE.Group {
  if (kind === 'cabin') {
    const cabin = createHouseGroup('cottage', textures, castShadow);
    cabin.scale.setScalar(0.84);
    return cabin;
  }
  if (kind === 'watchtower') {
    return createWatchtowerGroup(textures, castShadow);
  }
  if (kind === 'shrine') {
    return createShrineGroup(castShadow);
  }
  if (kind === 'bridge') {
    return createBridgeGroup(castShadow);
  }
  if (kind === 'torch') {
    const group = new THREE.Group();
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.22, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 }),
    );
    post.position.y = 1.3;
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.18, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.7, roughness: 0.35 }),
    );
    cup.position.y = 2.68;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.58, 6),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf97316, emissiveIntensity: 1.7 }),
    );
    flame.position.y = 3.05;
    group.add(post, cup, flame);
    return group;
  }
  // campfire
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.72, 0.18, Math.sin(a) * 0.72);
    group.add(st);
  }
  const logs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }),
  );
  logs.rotation.z = Math.PI / 2;
  logs.position.y = 0.2;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.95, 6),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.65 }),
  );
  flame.position.y = 0.58;
  group.add(logs, flame);
  return group;
}

export function createDungeonGateGroup(
  rank: DungeonRank,
  textures: ProceduralTextureSet,
  castShadow = true,
): DungeonGateVisual {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, color: 0x475569, roughness: 0.88 });
  const portalColor =
    rank === 'god'
      ? 0xfef08a
      : rank === 'legendary'
        ? 0xf59e0b
        : rank === 'epic'
          ? 0xa855f7
          : rank === 'rare'
            ? 0x3b82f6
            : 0x38bdf8;
  const rimColor =
    rank === 'god'
      ? 0xf472b6
      : rank === 'legendary'
        ? 0xfef08a
        : rank === 'epic'
          ? 0xe9d5ff
          : rank === 'rare'
            ? 0xbfdbfe
            : 0xbae6fd;

  const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 3.2), stoneMat);
  base.position.y = 0.28;
  base.castShadow = castShadow;

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.4, 1.2), stoneMat);
  pillarL.position.set(-2.4, 2.9, 0);
  pillarL.castShadow = castShadow;

  const pillarR = pillarL.clone();
  pillarR.position.x = 2.4;

  const arch = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.05, 1.3), stoneMat);
  arch.position.y = 5.6;

  const vortex = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 24),
    new THREE.MeshBasicMaterial({
      color: portalColor,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    }),
  );
  vortex.position.set(0, 2.9, 0);

  const runeRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.12, 8, 28),
    new THREE.MeshStandardMaterial({
      color: rimColor,
      emissive: portalColor,
      emissiveIntensity: rank === 'god' ? 2.2 : rank === 'legendary' ? 1.85 : 1.4,
      metalness: 0.6,
      roughness: 0.25,
    }),
  );
  runeRing.position.set(0, 2.9, 0.04);

  const rankCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: rimColor,
      emissive: portalColor,
      emissiveIntensity: 1.6,
    }),
  );
  rankCrystal.position.set(0, 6.65, 0);

  group.add(base, pillarL, pillarR, arch, vortex, runeRing, rankCrystal);
  return { group, vortex, runeRing };
}

export function createDungeonChamberGroup(
  rank: DungeonRank,
  textures: ProceduralTextureSet,
  castShadow = true,
): DungeonChamberVisual {
  const group = new THREE.Group();
  const accentHex =
    rank === 'god'
      ? 0xfef08a
      : rank === 'legendary'
        ? 0xf59e0b
        : rank === 'epic'
          ? 0xa855f7
          : rank === 'rare'
            ? 0x3b82f6
            : 0x38bdf8;
  const floorMat = new THREE.MeshStandardMaterial({ map: textures.dungeonFloor, roughness: 0.85, metalness: 0.12 });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    color: 0x334155,
    roughness: 0.9,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  const floorGeo = new THREE.PlaneGeometry(30, 58, 30, 58);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'realmFloor';
  floor.position.set(0, 0, -14);
  floor.receiveShadow = castShadow;
  group.add(floor);

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(30, 9, 1.5), wallMat);
  wallBack.position.set(0, 4.5, -43);
  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(30, 9, 1.5), wallMat);
  wallFront.position.set(0, 4.5, 15);
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9, 58), wallMat);
  wallLeft.position.set(-15, 4.5, -14);
  const wallRight = wallLeft.clone();
  wallRight.position.x = 15;
  group.add(wallBack, wallFront, wallLeft, wallRight);

  for (let pz = 4; pz >= -36; pz -= 10) {
    for (const px of [-9, 9]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.6, 1.4), wallMat);
      col.position.set(px, 3.8, pz);
      col.castShadow = castShadow;
      const sconce = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat);
      sconce.position.set(px + (px < 0 ? 0.95 : -0.95), 3.4, pz);
      group.add(col, sconce);
    }
  }

  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 4.8, 32),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide }),
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.set(0, 0.04, -31);
  group.add(runeRing);

  const exitPortal = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  exitPortal.position.set(0, 2.2, 13.6);
  const exitFrame = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.14, 8, 24), crystalMat);
  exitFrame.position.set(0, 2.2, 13.6);
  group.add(exitPortal, exitFrame);

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0, -34);
  const chestBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.9, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 }),
  );
  chestBase.position.y = 0.45;
  const chestLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.36, 1.26),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.26 }),
  );
  chestLid.position.y = 1.05;
  chestGroup.add(chestBase, chestLid);
  chestGroup.visible = false;
  group.add(chestGroup);

  return { group, exitPortal, chestGroup, chestLid, runeRing };
}

export function createInteriorSceneGroup(
  kind: InteriorKind,
  textures: ProceduralTextureSet,
  castShadow = true,
): InteriorSceneVisual {
  const group = new THREE.Group();
  const isForge = kind === 'forge';
  const isShrine = kind === 'shrine';
  const isHall = kind === 'hall' || kind === 'elder';
  const isLarge = kind === 'tavern' || kind === 'barn' || isHall;

  const floorMat = new THREE.MeshStandardMaterial({
    map: isForge || isShrine || isHall ? textures.stoneWall : textures.woodFloor,
    roughness: 0.82,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: isForge || isShrine || isHall ? textures.stoneWall : textures.timberWall,
    roughness: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78472a, roughness: 0.8 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x93c5fd,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });

  const w = isLarge ? 18 : 14;
  const d = isLarge ? 15 : 12;

  const floorGeo = new THREE.PlaneGeometry(w, d, w, d);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'realmFloor';
  floor.receiveShadow = castShadow;
  group.add(floor);

  const wallH = 5.4;
  const backW = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 0.5), wallMat);
  backW.position.set(0, wallH / 2, -d / 2);
  const frontW = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 0.5), wallMat);
  frontW.position.set(0, wallH / 2, d / 2);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, d), wallMat);
  leftW.position.set(-w / 2, wallH / 2, 0);
  const rightW = leftW.clone();
  rightW.position.x = w / 2;
  group.add(backW, frontW, leftW, rightW);

  // Corner Support Timber Pillars + Exposed Ceiling Rafters & Hanging Chandeliers
  for (const [px, pz] of [[-w / 2 + 0.35, -d / 2 + 0.35], [w / 2 - 0.35, -d / 2 + 0.35], [-w / 2 + 0.35, d / 2 - 0.35], [w / 2 - 0.35, d / 2 - 0.35]]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, wallH, 0.55), darkWoodMat);
    col.position.set(px, wallH / 2, pz);
    group.add(col);
  }
  for (let rz = -d / 2 + 2.4; rz <= d / 2 - 2.4; rz += 3.6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.28, 0.34), darkWoodMat);
    beam.position.set(0, wallH - 0.25, rz);
    group.add(beam);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), ironMat);
    chain.position.set(0, wallH - 0.78, rz);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), lanternGlowMat);
    lantern.position.set(0, wallH - 1.32, rz);
    group.add(chain, lantern);
  }

  // Real Multi-Pane Sky-Lit Windows on Left, Right, and Back Walls
  const addWallWindow = (wx: number, wy: number, wz: number, rotY: number) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 0.18), darkWoodMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.25, 0.22), windowGlassMat);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.25), darkWoodMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.25), darkWoodMat);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.36), woodMat);
    sill.position.y = -0.82;
    wg.add(frame, glass, barV, barH, sill);
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    group.add(wg);
  };
  addWallWindow(-w / 2 + 0.26, 2.75, -1.8, Math.PI / 2);
  addWallWindow(-w / 2 + 0.26, 2.75, 2.2, Math.PI / 2);
  addWallWindow(w / 2 - 0.26, 2.75, -1.8, -Math.PI / 2);
  addWallWindow(w / 2 - 0.26, 2.75, 2.2, -Math.PI / 2);
  addWallWindow(-3.6, 2.85, -d / 2 + 0.26, 0);
  addWallWindow(3.6, 2.85, -d / 2 + 0.26, 0);

  // Woven Center Rug + Decorative Border
  const rugColor = isForge ? 0x7f1d1d : isHall ? 0x1e3a8a : isShrine ? 0x0f766e : 0x991b1b;
  const rugBorder = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.03, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.92 }),
  );
  rugBorder.position.set(0, 0.015, 0.2);
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.04, 4.0),
    new THREE.MeshStandardMaterial({ color: rugColor, roughness: 0.94 }),
  );
  rug.position.set(0, 0.025, 0.2);
  group.add(rugBorder, rug);

  // Inviting Illuminated Front Double Door & Step-Out Threshold Doormat
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.05, 0.34), darkWoodMat);
  doorFrame.position.set(0, 1.52, d / 2 - 0.25);
  const doorPanelL = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.75, 0.22), woodMat);
  doorPanelL.position.set(-0.55, 1.4, d / 2 - 0.28);
  const doorPanelR = doorPanelL.clone();
  doorPanelR.position.x = 0.55;
  const doormat = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.06, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.38, roughness: 0.8 }),
  );
  doormat.position.set(0, 0.03, d / 2 - 0.95);
  group.add(doorFrame, doorPanelL, doorPanelR, doormat);

  // Warm Stone Hearth / Cooking Furnace + Kettle + Stacked Firewood
  const hearth = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 3.2, 1.3),
    new THREE.MeshStandardMaterial({ map: textures.stoneWall, color: 0x57534e, roughness: 0.92 }),
  );
  hearth.position.set(0, 1.6, -d / 2 + 0.78);
  const hearthHood = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 2.4, 0.9),
    new THREE.MeshStandardMaterial({ map: textures.stoneWall, color: 0x44403c, roughness: 0.92 }),
  );
  hearthHood.position.set(0, 4.2, -d / 2 + 0.72);
  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.75, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.7 }),
  );
  embers.position.set(0, 0.55, -d / 2 + 1.28);
  const ironPot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 10), ironMat);
  ironPot.position.set(0, 1.05, -d / 2 + 1.35);
  group.add(hearth, hearthHood, embers, ironPot);

  for (let l = 0; l < 3; l++) {
    const firewood = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 6), woodMat);
    firewood.rotation.y = Math.PI / 2;
    firewood.position.set(1.9, 0.14 + l * 0.15, -d / 2 + 0.95);
    group.add(firewood);
  }

  // Potted Indoor Plants in Front Corners
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  for (const px of [-w / 2 + 1.1, w / 2 - 1.1]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 8), potMat);
    pot.position.set(px, 0.28, d / 2 - 1.1);
    const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), fernMat);
    fern.position.set(px, 0.78, d / 2 - 1.1);
    group.add(pot, fern);
  }

  // Helper: Minecraft-Style Crafting Table Mesh
  const buildCraftingTable = (tx: number, tz: number) => {
    const tg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 1.15), woodMat);
    body.position.y = 0.46;
    const topTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.14, 1.22),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }),
    );
    topTrim.position.y = 0.96;
    const gridMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    for (const offset of [-0.25, 0.25]) {
      const stripA = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.08), gridMat);
      stripA.position.set(0, 1.04, offset);
      const stripB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.1), gridMat);
      stripB.position.set(offset, 1.04, 0);
      tg.add(stripA, stripB);
    }
    const saw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.16), ironMat);
    saw.position.set(0.28, 1.06, 0.2);
    saw.rotation.y = 0.4;
    tg.add(body, topTrim, saw);
    tg.position.set(tx, 0, tz);
    group.add(tg);
  };

  // Helper: Functional Sleepable Home Bed Mesh
  const buildBed = (bx: number, bz: number, quiltColor: number) => {
    const bg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.46, 2.85), darkWoodMat);
    frame.position.y = 0.24;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 0.22), darkWoodMat);
    headboard.position.set(0, 0.58, -1.35);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.24, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 }),
    );
    mattress.position.set(0, 0.52, 0);
    const quilt = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.26, 1.85),
      new THREE.MeshStandardMaterial({ color: quiltColor, roughness: 0.86 }),
    );
    quilt.position.set(0, 0.55, 0.36);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.2, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }),
    );
    pillow.position.set(0, 0.68, -0.92);
    bg.add(frame, headboard, mattress, quilt, pillow);
    bg.position.set(bx, 0, bz);
    group.add(bg);
  };

  // Helper: Tall Bookshelf with Colored Books
  const buildBookshelf = (sx: number, sz: number, rotY = 0) => {
    const sg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 0.62), darkWoodMat);
    frame.position.y = 1.3;
    sg.add(frame);
    const bookColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xd97706, 0x7c3aed];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.48, 0.5),
          new THREE.MeshStandardMaterial({ color: bookColors[(row + col) % bookColors.length], roughness: 0.78 }),
        );
        bk.position.set(-0.8 + col * 0.4, 0.55 + row * 0.75, 0.1);
        sg.add(bk);
      }
    }
    sg.position.set(sx, 0, sz);
    sg.rotation.y = rotY;
    group.add(sg);
  };

  let workbenchPos: { x: number; z: number } | null = null;
  let chestPos: { x: number; z: number } | null = null;
  let bedPos: { x: number; z: number } | null = null;
  const stovePos: { x: number; z: number } = { x: 0, z: -d / 2 + 2.2 };
  let chestLid: THREE.Mesh | null = null;

  if (isForge) {
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.62), ironMat);
    anvil.position.set(-2.8, 0.39, -1.6);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }),
    );
    blade.position.set(-2.8, 0.82, -1.6);
    group.add(anvil, blade);

    buildCraftingTable(3.4, -2.2);
    buildBed(4.8, -3.5, 0xb91c1c);
    buildBookshelf(-4.2, -d / 2 + 0.55);
    workbenchPos = { x: 3.4, z: -2.2 };
    bedPos = { x: 4.8, z: -3.5 };
  } else if (kind === 'tavern') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.08, 0.95), darkWoodMat);
    bar.position.set(-3.6, 0.54, -3.5);
    group.add(bar);

    for (const bx of [-6.4, -5.6, -4.8]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 10), woodMat);
      barrel.position.set(bx, 0.5, -5.4);
      group.add(barrel);
    }

    for (const [tx, tz] of [[3.2, -1.4], [3.2, 2.2], [-3.6, 1.8]]) {
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.25), woodMat);
      table.position.set(tx, 0.78, tz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.76, 0.36), darkWoodMat);
      leg.position.set(tx, 0.38, tz);
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 }),
      );
      mug.position.set(tx + 0.32, 0.96, tz);
      const bread = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.18, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 }),
      );
      bread.position.set(tx - 0.28, 0.92, tz);
      group.add(table, leg, mug, bread);
    }
    buildCraftingTable(-3.6, -3.5);
    buildBed(6.2, -4.4, 0x0f766e);
    buildBookshelf(-6.8, 0, Math.PI / 2);
    workbenchPos = { x: -3.6, z: -3.5 };
    bedPos = { x: 6.2, z: -4.4 };
  } else if (isHall) {
    const councilTable = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 2.3), darkWoodMat);
    councilTable.position.set(0, 0.9, -0.6);
    const tLeg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.3), darkWoodMat);
    tLeg.position.set(0, 0.42, -0.6);
    group.add(councilTable, tLeg);

    for (const sx of [-6.0, 6.0]) {
      for (const sz of [-3.5, 1.8]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.2, 0.85), wallMat);
        pillar.position.set(sx, 2.6, sz);
        group.add(pillar);
      }
    }
    buildCraftingTable(4.4, -4.4);
    buildBed(-6.0, -4.8, 0x1e3a8a);
    buildBookshelf(-3.8, -d / 2 + 0.55);
    buildBookshelf(3.8, -d / 2 + 0.55);
    workbenchPos = { x: 4.4, z: -4.4 };
    bedPos = { x: -6.0, z: -4.8 };
  } else {
    // Cozy Minecraft-style Home (Cottage / Cabin / Barn)
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.3), woodMat);
    table.position.set(-3.2, 0.78, 0.6);
    const tLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.76, 0.36), darkWoodMat);
    tLeg.position.set(-3.2, 0.38, 0.6);
    const roastBread = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.2, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.86 }),
    );
    roastBread.position.set(-3.2, 0.94, 0.6);
    group.add(table, tLeg, roastBread);

    // Chairs beside dining table
    for (const cx of [-4.6, -1.8]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.65), darkWoodMat);
      seat.position.set(cx, 0.24, 0.6);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.65), darkWoodMat);
      back.position.set(cx + (cx < -3.2 ? -0.25 : 0.25), 0.72, 0.6);
      group.add(seat, back);
    }

    buildCraftingTable(-4.5, -2.8);
    buildBed(4.4, -3.2, 0x16a34a);
    buildBookshelf(-4.2, -d / 2 + 0.55);

    workbenchPos = { x: -4.5, z: -2.8 };
    bedPos = { x: 4.4, z: -3.2 };
  }

  // Storage Chest near front-right wall
  const cBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.7, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 }),
  );
  cBase.position.set(w / 2 - 2.0, 0.35, 2.0);
  chestLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.26, 0.96),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.3 }),
  );
  chestLid.position.set(w / 2 - 2.0, 0.8, 2.0);
  group.add(cBase, chestLid);
  chestPos = { x: w / 2 - 2.0, z: 2.0 };

  return {
    group,
    exitDoorPos: { x: 0, z: d / 2 - 0.95 },
    chestPos,
    workbenchPos,
    bedPos,
    stovePos,
    chestLid,
  };
}

export function createCaveEntranceGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94 });
  const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x3b3632, roughness: 0.95 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 1.7,
  });

  // Walk-through rocky hillside arch (open straight through so players enter the real 3D cave tunnel)
  const archTop = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), rockMat);
  archTop.position.set(0, 5.2, -0.8);
  archTop.scale.set(1.65, 0.58, 1.35);
  archTop.castShadow = castShadow;

  const boulderL = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), darkRockMat);
  boulderL.position.set(-4.2, 1.9, 0.0);
  boulderL.scale.set(1.0, 1.35, 1.15);
  boulderL.castShadow = castShadow;
  const boulderR = boulderL.clone();
  boulderR.position.x = 4.2;

  const backRimL = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), rockMat);
  backRimL.position.set(-3.8, 2.2, -2.5);
  backRimL.scale.set(1.0, 1.4, 1.0);
  const backRimR = backRimL.clone();
  backRimR.position.x = 3.8;

  // Mine timber support frame framing the open ramp mouth
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.1, 0.36), timberMat);
  postL.position.set(-2.45, 2.05, 1.55);
  const postR = postL.clone();
  postR.position.x = 2.45;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.38, 0.42), timberMat);
  beam.position.set(0, 4.1, 1.55);

  const lanternL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), lanternMat);
  lanternL.position.set(-2.1, 3.35, 1.72);
  const lanternR = lanternL.clone();
  lanternR.position.x = 2.1;

  group.add(archTop, boulderL, boulderR, backRimL, backRimR, postL, postR, beam, lanternL, lanternR);
  return group;
}

export function createCaveSystemGroup(
  seedInput: number,
  textures: ProceduralTextureSet,
  castShadow = true,
): CaveSystemVisual {
  const group = new THREE.Group();
  let seed = (seedInput * 2654435761) >>> 0 || 123456;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.dungeonFloor,
    color: 0x334155,
    roughness: 0.92,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    color: 0x292524,
    roughness: 0.94,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.96,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.35 });
  const shroomMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 1.35,
  });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const torchMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 1.65,
  });

  // Sprawling 116m x 116m underground cavern complex (1m grid for crisp mining craters)
  const floorGeo = new THREE.PlaneGeometry(116, 116, 116, 116);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'realmFloor';
  floor.receiveShadow = castShadow;
  group.add(floor);

  // High cavern ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(116, 116), roofMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 11.2;
  group.add(ceiling);

  const colliders: CaveWallBox[] = [];
  const addRockWall = (wx: number, wz: number, w: number, h: number, d: number, solid = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(wx, h / 2, wz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (solid) {
      colliders.push({ x: wx, z: wz, hw: w / 2, hd: d / 2 });
    }
  };

  // Outer perimeter cavern cliffs
  addRockWall(0, -56, 116, 11.5, 4, true);
  addRockWall(0, 56, 116, 11.5, 4, true);
  addRockWall(-56, 0, 4, 11.5, 116, true);
  addRockWall(56, 0, 4, 11.5, 116, true);

  // Interior partition rock ridges forming 4 big interconnected chambers + side tunnels
  // South Entrance Hall -> Central Hub (gap x in -9..9)
  addRockWall(-34, 24, 38, 11.2, 6, true);
  addRockWall(34, 24, 38, 11.2, 6, true);

  // Central Hub -> North Crystal Vault (gap x in -10..10)
  addRockWall(-34, -22, 38, 11.2, 6, true);
  addRockWall(34, -22, 38, 11.2, 6, true);

  // West & East Side Wings (gaps z in -7..7)
  addRockWall(-24, -38, 5, 11.2, 26, true);
  addRockWall(-24, 9, 5, 11.2, 22, true);
  addRockWall(24, -38, 5, 11.2, 26, true);
  addRockWall(24, 9, 5, 11.2, 22, true);

  // Sculpted stalagmite/stalactite rock pillars inside chambers
  const pillarCoords: ReadonlyArray<[number, number]> = [
    [-11, 34],
    [11, 34],
    [-12, 8],
    [12, 8],
    [-12, -10],
    [12, -10],
    [-39, -6],
    [-39, 10],
    [39, -6],
    [39, 10],
    [-12, -38],
    [12, -38],
  ];
  for (const [px, pz] of pillarCoords) {
    const rad = 1.65 + rand() * 0.5;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.8, rad * 1.15, 11.2, 7), wallMat);
    pil.position.set(px, 5.6, pz);
    pil.castShadow = castShadow;
    group.add(pil);
    colliders.push({ x: px, z: pz, hw: rad * 0.95, hd: rad * 0.95 });

    // Glowing cave mushroom / torch mounted on pillars
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), shroomMat);
    glow.position.set(px + (px < 0 ? rad : -rad), 2.2, pz);
    group.add(glow);
  }

  // Hanging ceiling stalactites & glowing mushroom clusters
  for (let i = 0; i < 36; i++) {
    const sx = (rand() - 0.5) * 98;
    const sz = (rand() - 0.5) * 98;
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.35 + rand() * 0.5, 2.2 + rand() * 2.4, 5), wallMat);
    stal.rotation.x = Math.PI;
    stal.position.set(sx, 10.2, sz);
    group.add(stal);
  }
  for (let i = 0; i < 24; i++) {
    const mx = (rand() - 0.5) * 92;
    const mz = (rand() - 0.5) * 92;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.28, 7), shroomMat);
    cap.position.set(mx, 0.45, mz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 6), wallMat);
    stem.position.set(mx, 0.18, mz);
    group.add(stem, cap);
  }

  // Old Minecart Track & Timber Arches leading from Cave Exit (0, 44) into Central Hub (0, 0)
  for (const rx of [-0.65, 0.65]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 52), ironMat);
    rail.position.set(rx, 0.05, 19);
    group.add(rail);
  }
  for (let rz = -4; rz <= 44; rz += 2.2) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.22), woodMat);
    tie.position.set(0, 0.03, rz);
    group.add(tie);
  }
  for (const az of [38, 24, 10, -22]) {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 0.4), woodMat);
    postL.position.set(-3.6, 2.6, az);
    const postR = postL.clone();
    postR.position.x = 3.6;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.42, 0.45), woodMat);
    lintel.position.set(0, 5.2, az);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), torchMat);
    flame.position.set(3.2, 3.3, az);
    group.add(postL, postR, lintel, flame);
  }

  // Magma Fissure Pool in the Deep East Chamber (x: 42, z: -38)
  const magmaPool = new THREE.Mesh(new THREE.CircleGeometry(5.5, 14), magmaMat);
  magmaPool.rotation.x = -Math.PI / 2;
  magmaPool.position.set(41, 0.04, -38);
  group.add(magmaPool);

  // Glowing Exit Arch back to Surface at (0, 48)
  const exitArch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.28, 8, 20, Math.PI), woodMat);
  exitArch.position.set(0, 1.4, 49.5);
  const exitLight = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
  );
  exitLight.position.set(0, 2.1, 50.2);
  group.add(exitArch, exitLight);

  // Rich Underground Ore Veins (Stone, Coal, Iron, Gold, Mana Crystal, Mythril)
  const oreSpots: CaveOreSpot[] = [
    { kind: 'coal', x: -7, z: 38 },
    { kind: 'stone', x: 7, z: 39 },
    { kind: 'iron', x: -16, z: 33 },
    { kind: 'coal', x: 16, z: 32 },
    { kind: 'iron', x: -8, z: 14 },
    { kind: 'coal', x: 8, z: 13 },
    { kind: 'goldOre', x: -16, z: -2 },
    { kind: 'iron', x: 15, z: 1 },
    { kind: 'crystal', x: -5, z: -15 },
    { kind: 'goldOre', x: 16, z: -15 },
    // West Abyssal Hall
    { kind: 'coal', x: -34, z: 14 },
    { kind: 'iron', x: -46, z: 6 },
    { kind: 'crystal', x: -45, z: -12 },
    { kind: 'mythril', x: -46, z: -38 },
    { kind: 'goldOre', x: -34, z: -42 },
    // East Magma & Gold Hall
    { kind: 'iron', x: 34, z: 14 },
    { kind: 'goldOre', x: 46, z: 4 },
    { kind: 'goldOre', x: 47, z: -14 },
    { kind: 'mythril', x: 34, z: -44 },
    { kind: 'crystal', x: 47, z: -46 },
    // North Deep Crystal Vault
    { kind: 'crystal', x: -17, z: -32 },
    { kind: 'crystal', x: 17, z: -32 },
    { kind: 'mythril', x: -6, z: -46 },
    { kind: 'mythril', x: 6, z: -46 },
    { kind: 'goldOre', x: 0, z: -31 },
  ];

  // Hidden Rare Chest Alcoves (only spawned occasionally in caves)
  const chestSpots = [
    { x: -48, z: -47 },
    { x: 48, z: 38 },
  ];

  // Deep Cave Alcoves where Dungeon Gates materialize with cave spawn rates
  const gateAlcoves = [
    { x: 0, z: -48, yaw: 0 },
    { x: -44, z: -2, yaw: Math.PI / 2 },
    { x: 44, z: -2, yaw: -Math.PI / 2 },
    { x: -44, z: -22, yaw: Math.PI / 2 },
  ];

  // Cave Beast Patrol Spawns
  const beastSpawns: CaveBeastSpawn[] = [
    { kind: 'bat', x: 0, z: 16 },
    { kind: 'caveWolf', x: -10, z: 2 },
    { kind: 'crawler', x: 10, z: -6 },
    { kind: 'bat', x: -38, z: 2 },
    { kind: 'caveWolf', x: -40, z: -34 },
    { kind: 'crawler', x: 40, z: 0 },
    { kind: 'golem', x: 38, z: -34 },
    { kind: 'golem', x: 0, z: -36 },
    { kind: 'caveWolf', x: -14, z: -40 },
  ];

  return {
    group,
    exitPos: { x: 0, z: 47.5 },
    colliders,
    oreSpots,
    chestSpots,
    gateAlcoves,
    beastSpawns,
  };
}

export function createSkillBookPedestalGroup(colorHex: number): {
  group: THREE.Group;
  bookMesh: THREE.Group;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.4,
    roughness: 0.4,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.95), stoneMat);
  base.position.y = 0.125;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.55), stoneMat);
  pillar.position.y = 0.65;
  const ring = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.74), trimMat);
  ring.position.y = 1.1;
  group.add(base, pillar, ring);

  const bookMesh = new THREE.Group();
  bookMesh.position.y = 1.55;
  const coverMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.25,
  });
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
  const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.44), coverMat);
  leftCover.position.set(-0.15, 0, 0);
  leftCover.rotation.z = 0.22;
  const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.44), coverMat);
  rightCover.position.set(0.15, 0, 0);
  rightCover.rotation.z = -0.22;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.38), pagesMat);
  pages.position.y = 0.03;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), trimMat);
  orb.position.y = 0.36;
  bookMesh.add(leftCover, rightCover, pages, orb);

  group.add(bookMesh);
  return { group, bookMesh };
}

let _sharedFoundationBoxGeo: THREE.BoxGeometry | null = null;
let _sharedFoundationCylGeo: THREE.CylinderGeometry | null = null;
let _sharedFoundationStoneMat: THREE.MeshStandardMaterial | null = null;
let _sharedFoundationSandMat: THREE.MeshStandardMaterial | null = null;

/**
 * Adds a solid downward stone foundation skirt beneath a structure (from y = 0.14 down to -dropDepth)
 * so corners over sloped terrain or riverbanks never float in mid-air.
 */
export function attachStoneFoundation(
  group: THREE.Object3D,
  width: number,
  depth: number,
  dropDepth: number,
  options?: {
    cylindrical?: boolean;
    desertTint?: boolean;
    receiveShadow?: boolean;
  },
): void {
  const safeDrop = Math.max(0.65, dropDepth);
  const totalH = safeDrop + 0.18;
  const isDesert = Boolean(options?.desertTint);

  if (isDesert) {
    if (!_sharedFoundationSandMat) {
      _sharedFoundationSandMat = new THREE.MeshStandardMaterial({ color: 0xb47f45, roughness: 0.94 });
      _sharedFoundationSandMat.userData.shared = true;
    }
  } else if (!_sharedFoundationStoneMat) {
    _sharedFoundationStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94 });
    _sharedFoundationStoneMat.userData.shared = true;
  }
  const mat = isDesert ? _sharedFoundationSandMat! : _sharedFoundationStoneMat!;

  let mesh: THREE.Mesh;
  if (options?.cylindrical) {
    if (!_sharedFoundationCylGeo) {
      _sharedFoundationCylGeo = new THREE.CylinderGeometry(0.5, 0.54, 1, 10);
      _sharedFoundationCylGeo.userData.shared = true;
    }
    mesh = new THREE.Mesh(_sharedFoundationCylGeo, mat);
    mesh.scale.set(width, totalH, depth);
  } else {
    if (!_sharedFoundationBoxGeo) {
      _sharedFoundationBoxGeo = new THREE.BoxGeometry(1, 1, 1);
      _sharedFoundationBoxGeo.userData.shared = true;
    }
    mesh = new THREE.Mesh(_sharedFoundationBoxGeo, mat);
    mesh.scale.set(width, totalH, depth);
  }
  mesh.position.set(0, 0.14 - totalH * 0.5, 0);
  mesh.receiveShadow = options?.receiveShadow ?? true;
  group.add(mesh);
}

/**
 * Builds the wooden Harsania Village Daily Bounty Board with pitched roof cap,
 * pinned parchment notices, red wax seals, and a glowing post lantern.
 * Front face with posters faces +Z in local space.
 */
export function createBountyBoardGroup(castShadow = true): THREE.Group {
  const group = new THREE.Group();
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e2a, roughness: 0.86 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5f3422, roughness: 0.92 });
  const corkMat = new THREE.MeshStandardMaterial({ color: 0x9b7245, roughness: 0.94 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3136, roughness: 0.55, metalness: 0.65 });
  const parchmentMats = [
    new THREE.MeshStandardMaterial({ color: 0xf5e6c4, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xefe0b9, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0xf8ecd0, roughness: 0.88 }),
  ];
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 });
  const sealRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const sealGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 });
  const lanternGlowMat = getSharedTravelAssets().lanternMat;

  // Base stone plinth feet
  const footGeo = new THREE.BoxGeometry(0.46, 0.22, 0.46);
  for (const px of [-1.25, 1.25]) {
    const foot = new THREE.Mesh(footGeo, ironMat);
    foot.position.set(px, 0.11, 0);
    foot.castShadow = castShadow;
    foot.receiveShadow = castShadow;
    group.add(foot);
  }

  // Two vertical timber posts
  const postGeo = new THREE.BoxGeometry(0.24, 2.75, 0.24);
  for (const px of [-1.25, 1.25]) {
    const post = new THREE.Mesh(postGeo, darkWoodMat);
    post.position.set(px, 1.48, 0);
    post.castShadow = castShadow;
    post.receiveShadow = castShadow;
    group.add(post);
  }

  // Main wooden backing frame
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.56, 0.14), woodMat);
  frameBack.position.set(0, 1.85, 0);
  frameBack.castShadow = castShadow;
  frameBack.receiveShadow = castShadow;
  group.add(frameBack);

  // Inner cork board (both sides slightly proud so it looks solid from behind too)
  const corkFront = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.28, 0.04), corkMat);
  corkFront.position.set(0, 1.85, 0.08);
  group.add(corkFront);

  const corkBack = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.28, 0.04), corkMat);
  corkBack.position.set(0, 1.85, -0.08);
  group.add(corkBack);

  // Bottom ledge rail
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.1, 0.3), darkWoodMat);
  ledge.position.set(0, 1.07, 0.04);
  ledge.castShadow = castShadow;
  group.add(ledge);

  // Top header plaque
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 0.1), darkWoodMat);
  headerBar.position.set(0, 2.66, 0.12);
  group.add(headerBar);

  const headerEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), sealGoldMat);
  headerEmblem.position.set(0, 2.66, 0.18);
  headerEmblem.rotation.z = Math.PI / 4;
  group.add(headerEmblem);

  // Pitched shingle roof awning
  const roofSlopeGeo = new THREE.BoxGeometry(3.05, 0.1, 0.62);
  const roofFront = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofFront.position.set(0, 2.94, 0.23);
  roofFront.rotation.x = 0.42;
  roofFront.castShadow = castShadow;
  group.add(roofFront);

  const roofBack = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofBack.position.set(0, 2.94, -0.23);
  roofBack.rotation.x = -0.42;
  roofBack.castShadow = castShadow;
  group.add(roofBack);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.16), darkWoodMat);
  ridge.position.set(0, 3.08, 0);
  group.add(ridge);

  // 4 Pinned parchment bounty notices on the front face
  const noticeSpecs: ReadonlyArray<[number, number, number, number, number, boolean]> = [
    [-0.68, 2.08, 0.06, 0.46, 0.56, true],
    [-0.12, 2.12, -0.05, 0.44, 0.52, false],
    [0.52, 2.05, 0.04, 0.48, 0.58, true],
    [-0.36, 1.48, -0.03, 0.52, 0.42, false],
  ];
  noticeSpecs.forEach(([nx, ny, rot, w, h, isRedSeal], idx) => {
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.025),
      parchmentMats[idx % parchmentMats.length],
    );
    paper.position.set(nx, ny, 0.115);
    paper.rotation.z = rot;
    group.add(paper);

    const headerLine = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.04, 0.015), inkMat);
    headerLine.position.set(nx, ny + h * 0.25, 0.132);
    headerLine.rotation.z = rot;
    group.add(headerLine);

    const bodyLine1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.025, 0.012), inkMat);
    bodyLine1.position.set(nx, ny + h * 0.05, 0.132);
    bodyLine1.rotation.z = rot;
    group.add(bodyLine1);

    const bodyLine2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.025, 0.012), inkMat);
    bodyLine2.position.set(nx - w * 0.08, ny - h * 0.1, 0.132);
    bodyLine2.rotation.z = rot;
    group.add(bodyLine2);

    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.022, 8),
      isRedSeal ? sealRedMat : sealGoldMat,
    );
    seal.rotation.x = Math.PI / 2;
    seal.position.set(nx, ny + h * 0.39, 0.132);
    group.add(seal);
  });

  // Hanging lantern on the right post for clear night visibility (emissive only, zero point-light cost)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), ironMat);
  arm.position.set(1.52, 2.52, 0.14);
  group.add(arm);

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), ironMat);
  chain.position.set(1.68, 2.41, 0.14);
  group.add(chain);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
  lanternCap.position.set(1.68, 2.31, 0.14);
  group.add(lanternCap);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.24, 6), lanternGlowMat);
  lanternGlass.position.set(1.68, 2.15, 0.14);
  group.add(lanternGlass);

  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 6), ironMat);
  lanternBase.position.set(1.68, 2.02, 0.14);
  group.add(lanternBase);

  return group;
}

// ============================================================================
// Seeded Outer-Realm Kingdom Landmarks (Shared Materials Where Practical)
// ============================================================================

interface SharedLandmarkAssets {
  darkStoneMat: THREE.MeshStandardMaterial;
  paleStoneMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  jadeMat: THREE.MeshStandardMaterial;
  obsidianMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  runeGlowMat: THREE.MeshStandardMaterial;
  pillarGeo: THREE.CylinderGeometry;
  wallSlabGeo: THREE.BoxGeometry;
  merlonGeo: THREE.BoxGeometry;
  obeliskGeo: THREE.ConeGeometry;
}

let cachedLandmarkAssets: SharedLandmarkAssets | null = null;

function markShared<T extends THREE.Object3D | THREE.BufferGeometry | THREE.Material>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

function getSharedLandmarkAssets(): SharedLandmarkAssets {
  if (cachedLandmarkAssets) return cachedLandmarkAssets;
  cachedLandmarkAssets = {
    darkStoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.08 })),
    paleStoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.82 })),
    goldMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.35, metalness: 0.72 })),
    jadeMat: markShared(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48, metalness: 0.14 })),
    obsidianMat: markShared(new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.62, metalness: 0.25 })),
    woodMat: markShared(new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.86 })),
    runeGlowMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x0d9488,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      }),
    ),
    pillarGeo: markShared(new THREE.CylinderGeometry(0.42, 0.52, 4.4, 7)),
    wallSlabGeo: markShared(new THREE.BoxGeometry(8.8, 3.2, 0.95)),
    merlonGeo: markShared(new THREE.BoxGeometry(1.1, 0.75, 1.05)),
    obeliskGeo: markShared(new THREE.ConeGeometry(0.65, 5.2, 4)),
  };
  return cachedLandmarkAssets;
}

export function createKingdomLandmarkGroup(
  kind: LandmarkKind,
  textures: ProceduralTextureSet,
  accentHex: string,
  castShadow = true,
): THREE.Group {
  const assets = getSharedLandmarkAssets();
  const group = new THREE.Group();
  const bannerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  const addBanner = (x: number, y: number, z: number, height = 3.2) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, height + 1.2, 6), assets.obsidianMat);
    pole.position.set(x, (height + 1.2) * 0.5, z);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.85), bannerMat);
    cloth.position.set(x + 0.5, y, z);
    group.add(pole, cloth);
  };

  if (kind === 'border_fortress') {
    const keep = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.8, 7.6), assets.darkStoneMat);
    keep.position.y = 2.9;
    keep.castShadow = castShadow;
    keep.receiveShadow = castShadow;
    group.add(keep);

    for (const [cx, cz] of [
      [-4.1, -4.1],
      [4.1, -4.1],
      [-4.1, 4.1],
      [4.1, 4.1],
    ]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 7.2, 8), assets.darkStoneMat);
      turret.position.set(cx, 3.6, cz);
      turret.castShadow = castShadow;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 8), assets.obsidianMat);
      cap.position.set(cx, 8.2, cz);
      group.add(turret, cap);
    }
    for (let i = -3; i <= 3; i += 2) {
      const m1 = new THREE.Mesh(assets.merlonGeo, assets.darkStoneMat);
      m1.position.set(i, 6.1, 3.4);
      const m2 = new THREE.Mesh(assets.merlonGeo, assets.darkStoneMat);
      m2.position.set(i, 6.1, -3.4);
      group.add(m1, m2);
    }
    addBanner(0, 4.4, 4.05, 4.2);
  } else if (kind === 'ancient_ruin') {
    const arch = createRuinArchGroup(textures, castShadow);
    group.add(arch);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const r = 4.6;
      const p = new THREE.Mesh(assets.pillarGeo, assets.paleStoneMat);
      const brokenScale = i % 2 === 0 ? 1.0 : 0.62;
      p.scale.set(1, brokenScale, 1);
      p.position.set(Math.cos(ang) * r, 2.2 * brokenScale, Math.sin(ang) * r);
      p.castShadow = castShadow;
      group.add(p);
    }
    const core = new THREE.Mesh(assets.obeliskGeo, assets.obsidianMat);
    core.position.set(0, 2.6, 0);
    core.castShadow = castShadow;
    const rune = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 6, 20), assets.runeGlowMat);
    rune.rotation.x = Math.PI / 2;
    rune.position.y = 0.28;
    group.add(core, rune);
    addBanner(-3.4, 3.2, 3.2, 3.0);
  } else if (kind === 'sect_courtyard') {
    // Stepped courtyard plinth + jade pagoda pavilion + torii entrance gate
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 9.6), assets.paleStoneMat);
    plinth.position.y = 0.25;
    plinth.receiveShadow = castShadow;
    group.add(plinth);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 4.8), assets.woodMat);
    hall.position.set(0, 2.2, -1.2);
    hall.castShadow = castShadow;
    group.add(hall);

    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.9, 1.9, 4), assets.jadeMat);
    roof1.rotation.y = Math.PI / 4;
    roof1.position.set(0, 4.65, -1.2);
    roof1.castShadow = castShadow;
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.5, 4), assets.jadeMat);
    roof2.rotation.y = Math.PI / 4;
    roof2.position.set(0, 6.2, -1.2);
    group.add(roof1, roof2);

    // Front vermilion torii gate pillars + curved double lintel
    const toriiMat = new THREE.MeshStandardMaterial({ color: 0xc8332b, roughness: 0.62, metalness: 0.08 });
    for (const gx of [-2.4, 2.4]) {
      const gp = new THREE.Mesh(assets.pillarGeo, toriiMat);
      gp.scale.set(0.62, 0.92, 0.62);
      gp.position.set(gx, 2.05, 4.0);
      gp.castShadow = castShadow;
      group.add(gp);
    }
    const subLintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.42), toriiMat);
    subLintel.position.set(0, 3.35, 4.0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.72), assets.obsidianMat);
    lintel.position.set(0, 4.05, 4.0);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), assets.goldMat);
    emblem.position.set(0, 3.7, 4.22);
    group.add(subLintel, lintel, emblem);
    addBanner(3.8, 2.8, 3.2, 2.8);
  } else if (kind === 'sunken_shrine') {
    const baseShrine = createShrineGroup(castShadow);
    group.add(baseShrine);
    const poolRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.35, 8, 24), assets.darkStoneMat);
    poolRing.rotation.x = Math.PI / 2;
    poolRing.position.y = 0.25;
    group.add(poolRing);

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const ob = new THREE.Mesh(assets.obeliskGeo, assets.jadeMat);
      ob.scale.set(0.75, 0.9, 0.75);
      ob.position.set(Math.cos(ang) * 3.8, 2.3, Math.sin(ang) * 3.8);
      ob.castShadow = castShadow;
      group.add(ob);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), assets.runeGlowMat);
    crystal.position.set(0, 3.9, 0);
    group.add(crystal);
  } else if (kind === 'merchant_citadel') {
    const temple = createDesertTempleGroup(castShadow);
    group.add(temple);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), assets.goldMat);
    dome.position.set(0, 5.2, 0);
    dome.castShadow = castShadow;
    group.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 6), assets.goldMat);
    spire.position.set(0, 8.2, 0);
    group.add(spire);
    addBanner(-4.8, 3.6, 4.2, 3.6);
    addBanner(4.8, 3.6, 4.2, 3.6);
  } else {
    // watchtower_keep
    const tower = createWatchtowerGroup(textures, castShadow);
    group.add(tower);
    const sideWall = new THREE.Mesh(assets.wallSlabGeo, assets.darkStoneMat);
    sideWall.scale.set(0.58, 0.75, 0.85);
    sideWall.position.set(3.2, 1.2, 0);
    sideWall.castShadow = castShadow;
    group.add(sideWall);
    addBanner(-2.6, 4.8, 2.2, 4.5);
  }

  return group;
}

// ============================================================================
// Shared-Geometry Fantasy Creatures & Telegraphed Field Bosses
// ============================================================================

export interface FantasyCreatureRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  orbGroup?: THREE.Group;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  hitFlashMats: THREE.MeshStandardMaterial[];
  baseColors: number[];
}

interface SharedCreatureAssets {
  wispCoreGeo: THREE.OctahedronGeometry;
  wispShardGeo: THREE.TetrahedronGeometry;
  guardTorsoGeo: THREE.BoxGeometry;
  guardShoulderGeo: THREE.BoxGeometry;
  guardLegGeo: THREE.BoxGeometry;
  stalkerBodyGeo: THREE.BoxGeometry;
  stalkerHeadGeo: THREE.ConeGeometry;
  beastBodyGeo: THREE.BoxGeometry;
  beastHornGeo: THREE.ConeGeometry;
  crownGeo: THREE.ConeGeometry;
  eyeGeo: THREE.SphereGeometry;
  telegraphGeo: THREE.RingGeometry;
  wispMat: THREE.MeshStandardMaterial;
  wispShardMat: THREE.MeshStandardMaterial;
  runeStoneMat: THREE.MeshStandardMaterial;
  runeCoreMat: THREE.MeshStandardMaterial;
  stalkerMat: THREE.MeshStandardMaterial;
  stalkerEyeMat: THREE.MeshStandardMaterial;
  beastMat: THREE.MeshStandardMaterial;
  hornMat: THREE.MeshStandardMaterial;
  bossCrownMat: THREE.MeshStandardMaterial;
}

let cachedCreatureAssets: SharedCreatureAssets | null = null;

function getSharedCreatureAssets(): SharedCreatureAssets {
  if (cachedCreatureAssets) return cachedCreatureAssets;
  const tg = new THREE.RingGeometry(0.76, 1.0, 24);
  tg.rotateX(-Math.PI / 2);
  cachedCreatureAssets = {
    wispCoreGeo: markShared(new THREE.OctahedronGeometry(0.46, 0)),
    wispShardGeo: markShared(new THREE.TetrahedronGeometry(0.22, 0)),
    guardTorsoGeo: markShared(new THREE.BoxGeometry(1.15, 1.45, 0.78)),
    guardShoulderGeo: markShared(new THREE.BoxGeometry(0.48, 0.56, 0.68)),
    guardLegGeo: markShared(new THREE.BoxGeometry(0.38, 0.92, 0.44)),
    stalkerBodyGeo: markShared(new THREE.BoxGeometry(0.72, 0.62, 1.55)),
    stalkerHeadGeo: markShared(new THREE.ConeGeometry(0.34, 0.78, 6)),
    beastBodyGeo: markShared(new THREE.BoxGeometry(1.25, 1.05, 1.95)),
    beastHornGeo: markShared(new THREE.ConeGeometry(0.18, 0.95, 6)),
    crownGeo: markShared(new THREE.ConeGeometry(0.38, 0.55, 5)),
    eyeGeo: markShared(new THREE.SphereGeometry(0.08, 6, 6)),
    telegraphGeo: markShared(tg),
    wispMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 1.05,
        roughness: 0.18,
      }),
    ),
    wispShardMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x0891b2,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      }),
    ),
    runeStoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.18 })),
    runeCoreMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      }),
    ),
    stalkerMat: markShared(new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.65, metalness: 0.2 })),
    stalkerEyeMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x7c3aed,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      }),
    ),
    beastMat: markShared(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 })),
    hornMat: markShared(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })),
    bossCrownMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.8,
      }),
    ),
  };
  return cachedCreatureAssets;
}

export function createFantasyCreatureRig(
  kind: FantasyCreatureKind,
  isBoss: boolean,
  castShadow = false,
): FantasyCreatureRig {
  const a = getSharedCreatureAssets();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  let orbGroup: THREE.Group | undefined;

  if (kind === 'mana_wisp') {
    const core = new THREE.Mesh(a.wispCoreGeo, a.wispMat);
    core.position.y = 1.45;
    bodyPivot.add(core);
    orbGroup = new THREE.Group();
    orbGroup.position.y = 1.45;
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(a.wispShardGeo, a.wispShardMat);
      shard.position.set(Math.cos(ang) * 0.78, Math.sin(ang * 2) * 0.14, Math.sin(ang) * 0.78);
      orbGroup.add(shard);
    }
    bodyPivot.add(orbGroup);
  } else if (kind === 'rune_guardian') {
    const torso = new THREE.Mesh(a.guardTorsoGeo, a.runeStoneMat);
    torso.position.y = 1.55;
    torso.castShadow = castShadow;
    const core = new THREE.Mesh(a.wispCoreGeo, a.runeCoreMat);
    core.scale.set(0.68, 0.72, 0.45);
    core.position.set(0, 1.58, 0.34);
    const shL = new THREE.Mesh(a.guardShoulderGeo, a.runeStoneMat);
    shL.position.set(-0.92, 1.98, 0);
    const shR = new THREE.Mesh(a.guardShoulderGeo, a.runeStoneMat);
    shR.position.set(0.92, 1.98, 0);
    const legL = new THREE.Mesh(a.guardLegGeo, a.runeStoneMat);
    legL.position.set(-0.34, 0.48, 0);
    const legR = new THREE.Mesh(a.guardLegGeo, a.runeStoneMat);
    legR.position.set(0.34, 0.48, 0);
    const head = new THREE.Mesh(a.guardShoulderGeo, a.runeStoneMat);
    head.scale.set(0.95, 0.72, 0.65);
    head.position.set(0, 2.52, 0.04);
    bodyPivot.add(torso, core, shL, shR, legL, legR, head);
  } else if (kind === 'shadow_stalker') {
    const body = new THREE.Mesh(a.stalkerBodyGeo, a.stalkerMat);
    body.position.y = 0.88;
    body.castShadow = castShadow;
    const head = new THREE.Mesh(a.stalkerHeadGeo, a.stalkerMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.12, 1.02);
    const eyeL = new THREE.Mesh(a.eyeGeo, a.stalkerEyeMat);
    eyeL.position.set(-0.14, 1.18, 0.94);
    const eyeR = new THREE.Mesh(a.eyeGeo, a.stalkerEyeMat);
    eyeR.position.set(0.14, 1.18, 0.94);
    for (const [lx, lz] of [
      [-0.24, -0.52],
      [0.24, -0.52],
      [-0.24, 0.52],
      [0.24, 0.52],
    ]) {
      const leg = new THREE.Mesh(a.guardLegGeo, a.stalkerMat);
      leg.scale.set(0.42, 0.68, 0.42);
      leg.position.set(lx, 0.34, lz);
      bodyPivot.add(leg);
    }
    const earL = new THREE.Mesh(a.wispShardGeo, a.stalkerMat);
    earL.position.set(-0.2, 1.42, 0.68);
    const earR = new THREE.Mesh(a.wispShardGeo, a.stalkerMat);
    earR.position.set(0.2, 1.42, 0.68);
    bodyPivot.add(body, head, eyeL, eyeR, earL, earR);
  } else {
    // horned_dire_beast
    const body = new THREE.Mesh(a.beastBodyGeo, a.beastMat);
    body.position.y = 1.05;
    body.castShadow = castShadow;
    const head = new THREE.Mesh(a.guardShoulderGeo, a.beastMat);
    head.scale.set(1.5, 1.25, 1.15);
    head.position.set(0, 1.38, 1.18);
    const hornL = new THREE.Mesh(a.beastHornGeo, a.hornMat);
    hornL.position.set(-0.46, 1.88, 1.25);
    hornL.rotation.z = 0.52;
    hornL.rotation.x = 0.42;
    const hornR = new THREE.Mesh(a.beastHornGeo, a.hornMat);
    hornR.position.set(0.46, 1.88, 1.25);
    hornR.rotation.z = -0.52;
    hornR.rotation.x = 0.42;
    for (const [lx, lz] of [
      [-0.45, -0.68],
      [0.45, -0.68],
      [-0.45, 0.68],
      [0.45, 0.68],
    ]) {
      const leg = new THREE.Mesh(a.guardLegGeo, a.beastMat);
      leg.scale.set(0.75, 0.72, 0.75);
      leg.position.set(lx, 0.34, lz);
      bodyPivot.add(leg);
    }
    const eyeL = new THREE.Mesh(a.eyeGeo, a.bossCrownMat);
    eyeL.position.set(-0.2, 1.45, 1.56);
    const eyeR = new THREE.Mesh(a.eyeGeo, a.bossCrownMat);
    eyeR.position.set(0.2, 1.45, 1.56);
    bodyPivot.add(body, head, hornL, hornR, eyeL, eyeR);
  }

  if (isBoss) {
    bodyPivot.scale.setScalar(1.38);
    const crown = new THREE.Mesh(a.crownGeo, a.bossCrownMat);
    crown.position.set(0, kind === 'mana_wisp' ? 2.25 : kind === 'rune_guardian' ? 3.05 : 2.1, 0.15);
    bodyPivot.add(crown);
  }

  const telegraphMat = new THREE.MeshBasicMaterial({
    color: isBoss ? 0xef4444 : 0xf97316,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(a.telegraphGeo, telegraphMat);
  telegraphRing.visible = false;

  return {
    root,
    bodyPivot,
    orbGroup,
    telegraphRing,
    telegraphMat,
    hitFlashMats: [],
    baseColors: [],
  };
}

// ============================================================================
// Shared Travel Network Landmarks & Vehicles (Stables, Signposts, Ports, Cart)
// ============================================================================

interface SharedTravelAssets {
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  thatchMat: THREE.MeshStandardMaterial;
  hayMat: THREE.MeshStandardMaterial;
  canvasMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  waterTroughMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  crateMat: THREE.MeshStandardMaterial;
  postGeo: THREE.BoxGeometry;
  railGeo: THREE.BoxGeometry;
  wheelRimGeo: THREE.TorusGeometry;
  wheelSpokeGeo: THREE.BoxGeometry;
  crateGeo: THREE.BoxGeometry;
  bollardGeo: THREE.CylinderGeometry;
  signBoardGeo: THREE.BoxGeometry;
  lanternBoxGeo: THREE.BoxGeometry;
}

let cachedTravelAssets: SharedTravelAssets | null = null;

function getSharedTravelAssets(): SharedTravelAssets {
  if (cachedTravelAssets) return cachedTravelAssets;
  cachedTravelAssets = {
    woodMat: markShared(new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.88 })),
    darkWoodMat: markShared(new THREE.MeshStandardMaterial({ color: 0x4b311c, roughness: 0.9 })),
    thatchMat: markShared(new THREE.MeshStandardMaterial({ color: 0xb6914b, roughness: 0.95 })),
    hayMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd9b355, roughness: 0.96 })),
    canvasMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.88, side: THREE.DoubleSide })),
    ironMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.72 })),
    waterTroughMat: markShared(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.1 })),
    lanternMat: markShared(
      Object.assign(
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.05,
          roughness: 0.3,
        }),
        { userData: { shared: true, dynamicLantern: true } },
      ),
    ),
    crateMat: markShared(new THREE.MeshStandardMaterial({ color: 0x9c6e44, roughness: 0.86 })),
    postGeo: markShared(new THREE.BoxGeometry(0.24, 3.0, 0.24)),
    railGeo: markShared(new THREE.BoxGeometry(4.2, 0.14, 0.14)),
    wheelRimGeo: markShared(new THREE.TorusGeometry(0.56, 0.065, 6, 16)),
    wheelSpokeGeo: markShared(new THREE.BoxGeometry(0.06, 1.08, 0.05)),
    crateGeo: markShared(new THREE.BoxGeometry(0.85, 0.72, 0.85)),
    bollardGeo: markShared(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 7)),
    signBoardGeo: markShared(new THREE.BoxGeometry(1.15, 0.24, 0.08)),
    lanternBoxGeo: markShared(new THREE.BoxGeometry(0.22, 0.26, 0.22)),
  };
  return cachedTravelAssets;
}

export function createHorseStableGroup(castShadow = true): THREE.Group {
  const a = getSharedTravelAssets();
  const group = new THREE.Group();

  // Back timber wall + side walls + pitched thatch shelter roof
  const backWall = new THREE.Mesh(markShared(new THREE.BoxGeometry(7.2, 2.7, 0.35)), a.woodMat);
  backWall.position.set(0, 1.35, -2.4);
  backWall.castShadow = castShadow;
  backWall.receiveShadow = true;
  group.add(backWall);

  for (const sx of [-3.5, 3.5]) {
    const side = new THREE.Mesh(markShared(new THREE.BoxGeometry(0.32, 2.45, 3.8)), a.woodMat);
    side.position.set(sx, 1.22, -0.65);
    side.castShadow = castShadow;
    group.add(side);
  }
  for (const px of [-3.4, 0, 3.4]) {
    const post = new THREE.Mesh(a.postGeo, a.darkWoodMat);
    post.position.set(px, 1.5, 1.15);
    post.castShadow = castShadow;
    group.add(post);
  }
  const roof = new THREE.Mesh(markShared(new THREE.BoxGeometry(8.2, 0.32, 4.9)), a.thatchMat);
  roof.position.set(0, 3.05, -0.65);
  roof.rotation.x = 0.24;
  roof.castShadow = castShadow;
  group.add(roof);

  // Hay bales & water trough inside/front
  const hayGeo = markShared(new THREE.BoxGeometry(1.25, 0.65, 0.85));
  const hay1 = new THREE.Mesh(hayGeo, a.hayMat);
  hay1.position.set(-2.2, 0.33, -1.5);
  const hay2 = new THREE.Mesh(hayGeo, a.hayMat);
  hay2.position.set(-1.5, 0.33, -1.65);
  hay2.rotation.y = 0.3;
  group.add(hay1, hay2);

  const troughBody = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.7, 0.56, 0.68)), a.darkWoodMat);
  troughBody.position.set(2.0, 0.28, 1.65);
  const troughWater = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.48, 0.08, 0.48)), a.waterTroughMat);
  troughWater.position.set(2.0, 0.54, 1.65);
  group.add(troughBody, troughWater);

  // Fenced paddock extending forward/side
  for (const fx of [-3.5, 0, 3.5]) {
    const fPost = new THREE.Mesh(a.postGeo, a.darkWoodMat);
    fPost.scale.set(0.75, 0.45, 0.75);
    fPost.position.set(fx, 0.68, 3.85);
    group.add(fPost);
  }
  const fenceFront = new THREE.Mesh(a.railGeo, a.woodMat);
  fenceFront.scale.set(0.84, 1, 1);
  fenceFront.position.set(-1.75, 0.92, 3.85);
  const fenceFrontTop = new THREE.Mesh(a.railGeo, a.woodMat);
  fenceFrontTop.scale.set(0.84, 1, 1);
  fenceFrontTop.position.set(-1.75, 0.55, 3.85);
  group.add(fenceFront, fenceFrontTop);

  // Hitching lantern hanging from front right beam (emissive only, zero light overhead)
  const lantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  lantern.position.set(3.4, 2.55, 1.45);
  group.add(lantern);

  return group;
}

export function createRoadSignpostGroup(hasLantern = true): THREE.Group {
  const a = getSharedTravelAssets();
  const group = new THREE.Group();
  const pole = new THREE.Mesh(a.postGeo, a.darkWoodMat);
  pole.scale.set(0.55, 0.92, 0.55);
  pole.position.y = 1.38;
  group.add(pole);

  const arm1 = new THREE.Mesh(a.signBoardGeo, a.woodMat);
  arm1.position.set(0.45, 2.25, 0);
  arm1.rotation.y = 0.25;
  const arm2 = new THREE.Mesh(a.signBoardGeo, a.woodMat);
  arm2.position.set(-0.38, 1.9, 0.08);
  arm2.rotation.y = -0.7;
  group.add(arm1, arm2);

  if (hasLantern) {
    const hook = new THREE.Mesh(markShared(new THREE.BoxGeometry(0.48, 0.06, 0.06)), a.ironMat);
    hook.position.set(0.24, 2.68, 0);
    const lantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
    lantern.scale.setScalar(0.85);
    lantern.position.set(0.42, 2.48, 0);
    group.add(hook, lantern);
  }
  return group;
}

export function createPortPropsGroup(): THREE.Group {
  const a = getSharedTravelAssets();
  const group = new THREE.Group();
  const ropeMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.94 }));
  const barrelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x6f4523, roughness: 0.88 }));
  const barrelGeo = markShared(new THREE.CylinderGeometry(0.32, 0.34, 0.78, 8));
  const ropeGeo = markShared(new THREE.TorusGeometry(0.24, 0.06, 6, 10));

  const b1 = new THREE.Mesh(a.bollardGeo, a.darkWoodMat);
  b1.position.set(-1.8, 0.48, -1.6);
  const b2 = new THREE.Mesh(a.bollardGeo, a.darkWoodMat);
  b2.position.set(1.8, 0.48, -1.6);
  const r1 = new THREE.Mesh(ropeGeo, ropeMat);
  r1.rotation.x = Math.PI / 2;
  r1.position.set(-1.8, 0.35, -1.6);
  const c1 = new THREE.Mesh(a.crateGeo, a.crateMat);
  c1.position.set(0.2, 0.36, -0.4);
  c1.rotation.y = 0.22;
  const c2 = new THREE.Mesh(a.crateGeo, a.crateMat);
  c2.scale.setScalar(0.82);
  c2.position.set(-0.7, 0.3, 0.15);
  c2.rotation.y = -0.35;
  const c3 = new THREE.Mesh(a.crateGeo, a.crateMat);
  c3.scale.setScalar(0.68);
  c3.position.set(0.25, 0.96, -0.38);
  const bar1 = new THREE.Mesh(barrelGeo, barrelMat);
  bar1.position.set(-1.15, 0.39, -0.8);
  const bar2 = new THREE.Mesh(barrelGeo, barrelMat);
  bar2.position.set(-0.52, 0.39, -1.05);
  const post = new THREE.Mesh(a.postGeo, a.darkWoodMat);
  post.scale.set(0.55, 0.95, 0.55);
  post.position.set(1.9, 1.4, -0.2);
  const arm = new THREE.Mesh(markShared(new THREE.BoxGeometry(0.6, 0.08, 0.08)), a.ironMat);
  arm.position.set(1.62, 2.75, -0.2);
  const lantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  lantern.position.set(1.36, 2.52, -0.2);
  group.add(b1, b2, r1, c1, c2, c3, bar1, bar2, post, arm, lantern);
  return group;
}

export interface CarriageRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  bodyPivot: THREE.Group;
}

export function createCarriageGroup(castShadow = true): CarriageRig {
  const a = getSharedTravelAssets();
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Wooden wagon bed & sideboards (nose/hitch faces -Z)
  const bed = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.95, 0.24, 3.65)), a.darkWoodMat);
  bed.position.set(0, 0.72, 0);
  bed.castShadow = castShadow;
  bed.receiveShadow = true;
  bodyPivot.add(bed);

  const sideGeo = markShared(new THREE.BoxGeometry(0.14, 0.68, 3.5));
  const sideL = new THREE.Mesh(sideGeo, a.woodMat);
  sideL.position.set(-0.92, 1.15, 0);
  const sideR = new THREE.Mesh(sideGeo, a.woodMat);
  sideR.position.set(0.92, 1.15, 0);
  const backPanel = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.92, 0.72, 0.16)), a.woodMat);
  backPanel.position.set(0, 1.16, 1.72);
  bodyPivot.add(sideL, sideR, backPanel);

  // Driver front bench & passenger rear bench
  const benchGeo = markShared(new THREE.BoxGeometry(1.78, 0.14, 0.56));
  const driverBench = new THREE.Mesh(benchGeo, a.woodMat);
  driverBench.position.set(0, 1.24, -1.12);
  const rearBench = new THREE.Mesh(benchGeo, a.woodMat);
  rearBench.position.set(0, 1.18, 0.85);
  bodyPivot.add(driverBench, rearBench);

  // Canvas wagon canopy covering passenger half
  const canopy = new THREE.Mesh(
    markShared(new THREE.CylinderGeometry(1.06, 1.06, 2.55, 10, 1, true, 0, Math.PI)),
    a.canvasMat,
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 1.56, 0.52);
  canopy.castShadow = castShadow;
  bodyPivot.add(canopy);

  // Hitch shafts extending forward (-Z) for horse attachment
  const shaftGeo = markShared(new THREE.BoxGeometry(0.1, 0.1, 2.6));
  const shaftL = new THREE.Mesh(shaftGeo, a.darkWoodMat);
  shaftL.position.set(-0.56, 0.78, -2.95);
  const shaftR = new THREE.Mesh(shaftGeo, a.darkWoodMat);
  shaftR.position.set(0.56, 0.78, -2.95);
  const yoke = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.24, 0.1, 0.12)), a.ironMat);
  yoke.position.set(0, 0.78, -4.15);
  bodyPivot.add(shaftL, shaftR, yoke);

  // Warm front coach lantern (emissive only)
  const coachLantern = new THREE.Mesh(a.lanternBoxGeo, a.lanternMat);
  coachLantern.scale.setScalar(0.8);
  coachLantern.position.set(0.96, 1.62, -1.45);
  bodyPivot.add(coachLantern);

  // 4 Rotating spoked wheels
  const wheels: THREE.Group[] = [];
  const wheelPositions: ReadonlyArray<[number, number, number]> = [
    [-1.08, 0.56, -1.15],
    [1.08, 0.56, -1.15],
    [-1.08, 0.56, 1.15],
    [1.08, 0.56, 1.15],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const wp = new THREE.Group();
    wp.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(a.wheelRimGeo, a.darkWoodMat);
    rim.rotation.y = Math.PI / 2;
    const sp1 = new THREE.Mesh(a.wheelSpokeGeo, a.woodMat);
    const sp2 = new THREE.Mesh(a.wheelSpokeGeo, a.woodMat);
    sp2.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(a.bollardGeo, a.ironMat);
    hub.scale.set(0.65, 0.24, 0.65);
    hub.rotation.z = Math.PI / 2;
    wp.add(rim, sp1, sp2, hub);
    group.add(wp);
    wheels.push(wp);
  }

  return { group, wheels, bodyPivot };
}

export interface GrandHarborRig {
  group: THREE.Group;
  beaconPivot: THREE.Group;
  beaconMat: THREE.MeshBasicMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  craneArmPivot: THREE.Group;
  flags: THREE.Mesh[];
  /** Local-space dockmaster booth center for [E] Shipwright / Dockmaster interaction */
  dockmasterLocalPos: { x: number; z: number };
  /** Local-space seawall & landmark collider footprints to keep ships/boats from clipping */
  boxColliders: ReadonlyArray<{ lx: number; lz: number; hx: number; hz: number }>;
  circleColliders: ReadonlyArray<{ lx: number; lz: number; r: number }>;
}

let cachedHarborAssets: {
  stoneMat: THREE.MeshStandardMaterial;
  cobbleMat: THREE.MeshStandardMaterial;
  darkStoneMat: THREE.MeshStandardMaterial;
  whitewashMat: THREE.MeshStandardMaterial;
  crimsonMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  azureMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  barrelMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  beaconGlassMat: THREE.MeshStandardMaterial;
  barrelGeo: THREE.CylinderGeometry;
  ropeGeo: THREE.TorusGeometry;
  copingGeo: THREE.BoxGeometry;
  lanternPostGeo: THREE.CylinderGeometry;
  lanternArmGeo: THREE.BoxGeometry;
  flagGeo: THREE.PlaneGeometry;
} | null = null;

function getSharedHarborAssets() {
  if (cachedHarborAssets) return cachedHarborAssets;
  cachedHarborAssets = {
    stoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 })),
    cobbleMat: markShared(new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88, metalness: 0.04 })),
    darkStoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.94, metalness: 0.08 })),
    whitewashMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 })),
    crimsonMat: markShared(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 })),
    copperMat: markShared(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.55 })),
    azureMat: markShared(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.74, side: THREE.DoubleSide })),
    goldMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.75 })),
    barrelMat: markShared(new THREE.MeshStandardMaterial({ color: 0x6f4523, roughness: 0.88 })),
    ropeMat: markShared(new THREE.MeshStandardMaterial({ color: 0xc8ad7f, roughness: 0.95 })),
    lanternMat: markShared(
      Object.assign(
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.35,
          roughness: 0.25,
        }),
        { userData: { shared: true, dynamicLantern: true } },
      ),
    ),
    beaconGlassMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfbbf24,
        emissiveIntensity: 2.0,
        roughness: 0.15,
      }),
    ),
    barrelGeo: markShared(new THREE.CylinderGeometry(0.34, 0.36, 0.82, 8)),
    ropeGeo: markShared(new THREE.TorusGeometry(0.28, 0.07, 6, 10)),
    copingGeo: markShared(new THREE.BoxGeometry(1.15, 0.24, 1.85)),
    lanternPostGeo: markShared(new THREE.CylinderGeometry(0.08, 0.12, 3.3, 6)),
    lanternArmGeo: markShared(new THREE.BoxGeometry(0.75, 0.1, 0.1)),
    flagGeo: markShared(new THREE.PlaneGeometry(2.2, 0.85)),
  };
  return cachedHarborAssets;
}

/**
 * Grand layered coastal harbor complex inspired by Water 7, Novigrad, and Sea of Thieves.
 * Oriented so local -X faces seaward (toward deep water & pier) and +X connects inland to roads/stables.
 * Origin sits at WATER_LEVEL; stone quay foundations extend deep to y = -10.5 so nothing floats.
 */
export function createGrandHarborComplexGroup(castShadow = true): GrandHarborRig {
  const a = getSharedTravelAssets();
  const h = getSharedHarborAssets();
  const group = new THREE.Group();
  const flags: THREE.Mesh[] = [];

  // 1. Stone seawall & wide cobbled quay promenade (deep seabed foundation y = -10.5 .. +0.72)
  const quayBase = new THREE.Mesh(markShared(new THREE.BoxGeometry(10.5, 11.2, 26)), h.stoneMat);
  quayBase.position.set(4.5, -4.88, 0);
  quayBase.receiveShadow = true;
  quayBase.castShadow = castShadow;
  group.add(quayBase);

  const quayDeck = new THREE.Mesh(markShared(new THREE.BoxGeometry(11.1, 0.3, 26.6)), h.cobbleMat);
  quayDeck.position.set(4.5, 0.72, 0);
  quayDeck.receiveShadow = true;
  group.add(quayDeck);

  // Inland cobbled promenade ramp connecting straight into the main road network (+X)
  const promenade = new THREE.Mesh(markShared(new THREE.BoxGeometry(14, 2.4, 7.2)), h.cobbleMat);
  promenade.position.set(15.5, -0.35, 0);
  promenade.receiveShadow = true;
  group.add(promenade);

  // 2. Instanced quay coping stones, mooring bollards, barrels, crates, & harbor lanterns (low draw calls!)
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);

  const copingCount = 13;
  const copingInst = new THREE.InstancedMesh(h.copingGeo, h.darkStoneMat, copingCount);
  for (let i = 0; i < copingCount; i++) {
    tmpPos.set(-0.72, 0.88, -12 + i * 2);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    copingInst.setMatrixAt(i, tmpMat);
  }
  copingInst.instanceMatrix.needsUpdate = true;
  group.add(copingInst);

  const bollardCoords: ReadonlyArray<[number, number]> = [
    [-0.15, -10.5],
    [-0.15, -6.5],
    [-0.15, -2.5],
    [-0.15, 3.0],
    [-0.15, 7.5],
    [-0.15, 11.2],
  ];
  const bollardInst = new THREE.InstancedMesh(a.bollardGeo, a.darkWoodMat, bollardCoords.length);
  const ropeInst = new THREE.InstancedMesh(h.ropeGeo, h.ropeMat, bollardCoords.length);
  const rotFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  for (let i = 0; i < bollardCoords.length; i++) {
    const [bx, bz] = bollardCoords[i];
    tmpPos.set(bx, 1.32, bz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    bollardInst.setMatrixAt(i, tmpMat);
    tmpPos.set(bx, 1.15, bz);
    tmpMat.compose(tmpPos, rotFlat, tmpScale);
    ropeInst.setMatrixAt(i, tmpMat);
  }
  bollardInst.instanceMatrix.needsUpdate = true;
  ropeInst.instanceMatrix.needsUpdate = true;
  group.add(bollardInst, ropeInst);

  const crateCoords: ReadonlyArray<[number, number, number, number, number]> = [
    [2.8, 1.24, 5.4, 0.95, 0.18],
    [3.8, 1.24, 5.6, 0.85, -0.25],
    [3.2, 2.02, 5.5, 0.72, 0.4],
    [2.6, 1.24, -4.6, 0.9, -0.15],
    [3.5, 1.24, -5.2, 0.78, 0.55],
    [6.4, 1.24, -7.8, 1.0, 0.08],
    [6.5, 2.04, -7.8, 0.74, -0.32],
    [2.1, 1.24, 9.6, 0.88, 0.3],
  ];
  const crateInst = new THREE.InstancedMesh(a.crateGeo, a.crateMat, crateCoords.length);
  const eul = new THREE.Euler();
  for (let i = 0; i < crateCoords.length; i++) {
    const [cx, cy, cz, sc, ry] = crateCoords[i];
    tmpPos.set(cx, cy, cz);
    eul.set(0, ry, 0);
    tmpQuat.setFromEuler(eul);
    tmpScale.setScalar(sc);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    crateInst.setMatrixAt(i, tmpMat);
  }
  crateInst.instanceMatrix.needsUpdate = true;
  group.add(crateInst);

  const barrelCoords: ReadonlyArray<[number, number, number]> = [
    [1.8, 1.28, 4.4],
    [1.9, 1.28, 5.2],
    [2.3, 1.28, 4.7],
    [1.7, 1.28, -5.6],
    [2.4, 1.28, -5.7],
    [5.8, 1.28, 8.6],
    [6.5, 1.28, 8.8],
  ];
  const barrelInst = new THREE.InstancedMesh(h.barrelGeo, h.barrelMat, barrelCoords.length);
  tmpQuat.identity();
  tmpScale.setScalar(1);
  for (let i = 0; i < barrelCoords.length; i++) {
    const [bx, by, bz] = barrelCoords[i];
    tmpPos.set(bx, by, bz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    barrelInst.setMatrixAt(i, tmpMat);
  }
  barrelInst.instanceMatrix.needsUpdate = true;
  group.add(barrelInst);

  // Warm hanging harbor lantern posts along the quay edge
  const lanternCoords: ReadonlyArray<[number, number]> = [
    [0.5, -9.2],
    [0.5, -2.8],
    [0.5, 3.6],
    [0.5, 10.0],
    [8.2, -3.5],
    [8.2, 3.5],
  ];
  const lPostInst = new THREE.InstancedMesh(h.lanternPostGeo, a.darkWoodMat, lanternCoords.length);
  const lArmInst = new THREE.InstancedMesh(h.lanternArmGeo, a.ironMat, lanternCoords.length);
  const lBulbInst = new THREE.InstancedMesh(a.lanternBoxGeo, h.lanternMat, lanternCoords.length);
  for (let i = 0; i < lanternCoords.length; i++) {
    const [lx, lz] = lanternCoords[i];
    tmpPos.set(lx, 2.52, lz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    lPostInst.setMatrixAt(i, tmpMat);
    tmpPos.set(lx - 0.34, 4.12, lz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    lArmInst.setMatrixAt(i, tmpMat);
    tmpPos.set(lx - 0.65, 3.86, lz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    lBulbInst.setMatrixAt(i, tmpMat);
  }
  lPostInst.instanceMatrix.needsUpdate = true;
  lArmInst.instanceMatrix.needsUpdate = true;
  lBulbInst.instanceMatrix.needsUpdate = true;
  group.add(lPostInst, lArmInst, lBulbInst);

  // 3. Tall Harbor Lighthouse / Signal Tower with rotating beacon visible from sea
  const lhX = 6.2;
  const lhZ = -10.8;
  const lhBase = new THREE.Mesh(markShared(new THREE.CylinderGeometry(2.8, 3.3, 2.2, 10)), h.darkStoneMat);
  lhBase.position.set(lhX, 1.85, lhZ);
  lhBase.castShadow = castShadow;
  const lhLower = new THREE.Mesh(markShared(new THREE.CylinderGeometry(2.05, 2.55, 6.2, 10)), h.whitewashMat);
  lhLower.position.set(lhX, 5.9, lhZ);
  lhLower.castShadow = castShadow;
  const lhStripe1 = new THREE.Mesh(markShared(new THREE.CylinderGeometry(1.88, 2.02, 1.8, 10)), h.crimsonMat);
  lhStripe1.position.set(lhX, 9.6, lhZ);
  const lhUpper = new THREE.Mesh(markShared(new THREE.CylinderGeometry(1.55, 1.86, 4.6, 10)), h.whitewashMat);
  lhUpper.position.set(lhX, 12.6, lhZ);
  lhUpper.castShadow = castShadow;
  const gallery = new THREE.Mesh(markShared(new THREE.CylinderGeometry(2.35, 1.75, 0.45, 10)), h.darkStoneMat);
  gallery.position.set(lhX, 15.0, lhZ);
  const rail = new THREE.Mesh(markShared(new THREE.TorusGeometry(2.22, 0.08, 6, 12)), a.ironMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(lhX, 15.85, lhZ);
  const lanternRoom = new THREE.Mesh(markShared(new THREE.CylinderGeometry(1.32, 1.32, 2.1, 8)), h.beaconGlassMat);
  lanternRoom.position.set(lhX, 16.25, lhZ);
  const cupola = new THREE.Mesh(markShared(new THREE.ConeGeometry(1.85, 2.6, 10)), h.copperMat);
  cupola.position.set(lhX, 18.5, lhZ);
  const spire = new THREE.Mesh(markShared(new THREE.CylinderGeometry(0.06, 0.1, 1.8, 6)), h.goldMat);
  spire.position.set(lhX, 20.5, lhZ);
  group.add(lhBase, lhLower, lhStripe1, lhUpper, gallery, rail, lanternRoom, cupola, spire);

  // Rotating volumetric golden beacon beam (single non-shadow translucent double cone)
  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(lhX, 16.25, lhZ);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = markShared(new THREE.ConeGeometry(3.2, 26, 8, 1, true));
  const beamA = new THREE.Mesh(beamGeo, beaconMat);
  beamA.rotation.z = Math.PI / 2;
  beamA.position.x = -13;
  const beamB = new THREE.Mesh(beamGeo, beaconMat);
  beamB.rotation.z = -Math.PI / 2;
  beamB.position.x = 13;
  beaconPivot.add(beamA, beamB);
  group.add(beaconPivot);

  // 4. Wooden Harbor Cargo Crane overhanging the deep-water ship berth
  const crX = 2.0;
  const crZ = 3.2;
  const craneBase = new THREE.Mesh(markShared(new THREE.BoxGeometry(2.1, 0.85, 2.1)), h.darkStoneMat);
  craneBase.position.set(crX, 1.25, crZ);
  const craneMast = new THREE.Mesh(markShared(new THREE.BoxGeometry(0.55, 6.4, 0.55)), a.darkWoodMat);
  craneMast.position.set(crX, 4.6, crZ);
  craneMast.castShadow = castShadow;
  const craneArmPivot = new THREE.Group();
  craneArmPivot.position.set(crX, 6.9, crZ);
  const jib = new THREE.Mesh(markShared(new THREE.BoxGeometry(5.6, 0.34, 0.34)), a.woodMat);
  jib.position.set(-2.3, 0.65, 0);
  jib.rotation.z = -0.24;
  const hoistRope = new THREE.Mesh(markShared(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 5)), h.ropeMat);
  hoistRope.position.set(-4.6, -0.3, 0);
  const slingCrate = new THREE.Mesh(a.crateGeo, a.crateMat);
  slingCrate.scale.setScalar(1.05);
  slingCrate.position.set(-4.6, -2.05, 0);
  craneArmPivot.add(jib, hoistRope, slingCrate);
  group.add(craneBase, craneMast, craneArmPivot);

  // 5. Separate lower floating rowboat slipway & timber steps (south/north flank -Z = -5.6)
  const slipDeck = new THREE.Mesh(markShared(new THREE.BoxGeometry(6.8, 0.24, 3.1)), a.woodMat);
  slipDeck.position.set(-3.6, 0.14, -5.6);
  slipDeck.receiveShadow = true;
  const slipStep1 = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.1, 0.24, 2.6)), a.darkWoodMat);
  slipStep1.position.set(-0.6, 0.48, -5.6);
  const slipStep2 = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.1, 0.24, 2.6)), a.darkWoodMat);
  slipStep2.position.set(-1.3, 0.3, -5.6);
  const slipPileGeo = markShared(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 6));
  const sp1 = new THREE.Mesh(slipPileGeo, a.darkWoodMat);
  sp1.position.set(-6.8, -1.35, -7.0);
  const sp2 = new THREE.Mesh(slipPileGeo, a.darkWoodMat);
  sp2.position.set(-6.8, -1.35, -4.2);
  group.add(slipDeck, slipStep1, slipStep2, sp1, sp2);

  // 6. Dockmaster / Shipwright Booth right on the quay beside the pier head
  const dmX = 3.6;
  const dmZ = -1.6;
  const boothDesk = new THREE.Mesh(markShared(new THREE.BoxGeometry(2.6, 1.05, 1.2)), a.woodMat);
  boothDesk.position.set(dmX, 1.38, dmZ);
  const dmPostGeo = markShared(new THREE.BoxGeometry(0.14, 2.5, 0.14));
  const dp1 = new THREE.Mesh(dmPostGeo, a.darkWoodMat);
  dp1.position.set(dmX - 1.15, 2.1, dmZ - 0.5);
  const dp2 = new THREE.Mesh(dmPostGeo, a.darkWoodMat);
  dp2.position.set(dmX + 1.15, 2.1, dmZ - 0.5);
  const dp3 = new THREE.Mesh(dmPostGeo, a.darkWoodMat);
  dp3.position.set(dmX - 1.15, 2.1, dmZ + 0.5);
  const dp4 = new THREE.Mesh(dmPostGeo, a.darkWoodMat);
  dp4.position.set(dmX + 1.15, 2.1, dmZ + 0.5);
  const canopy = new THREE.Mesh(markShared(new THREE.BoxGeometry(3.2, 0.18, 2.1)), h.azureMat);
  canopy.position.set(dmX, 3.35, dmZ);
  canopy.rotation.z = -0.14;
  const signTrim = new THREE.Mesh(markShared(new THREE.BoxGeometry(1.9, 0.28, 0.12)), h.goldMat);
  signTrim.position.set(dmX, 3.12, dmZ + 0.95);
  const dmLantern = new THREE.Mesh(a.lanternBoxGeo, h.lanternMat);
  dmLantern.position.set(dmX - 1.2, 2.95, dmZ + 0.55);
  group.add(boothDesk, dp1, dp2, dp3, dp4, canopy, signTrim, dmLantern);

  // 7. Tall harbor flagpoles with fluttering pennants
  const flagLocations: ReadonlyArray<[number, number, boolean]> = [
    [0.8, 11.4, true],
    [0.8, -11.4, false],
    [8.2, 10.6, true],
  ];
  const poleGeo = markShared(new THREE.CylinderGeometry(0.08, 0.12, 7.6, 6));
  for (let i = 0; i < flagLocations.length; i++) {
    const [fx, fz, isAzure] = flagLocations[i];
    const pole = new THREE.Mesh(poleGeo, a.darkWoodMat);
    pole.position.set(fx, 4.6, fz);
    const finial = new THREE.Mesh(markShared(new THREE.SphereGeometry(0.18, 6, 6)), h.goldMat);
    finial.position.set(fx, 8.45, fz);
    const flag = new THREE.Mesh(h.flagGeo, isAzure ? h.azureMat : h.crimsonMat);
    flag.position.set(fx + 1.1, 7.75, fz);
    group.add(pole, finial, flag);
    flags.push(flag);
  }

  return {
    group,
    beaconPivot,
    beaconMat,
    lanternMat: h.lanternMat,
    craneArmPivot,
    flags,
    dockmasterLocalPos: { x: dmX, z: dmZ + 1.6 },
    boxColliders: [
      { lx: 4.5, lz: 0, hx: 5.5, hz: 13.2 }, // stone seawall & quay
      { lx: 2.0, lz: 3.2, hx: 1.2, hz: 1.2 }, // cargo crane base
      { lx: 3.6, lz: -1.6, hx: 1.5, hz: 0.9 }, // dockmaster booth
    ],
    circleColliders: [{ lx: lhX, lz: lhZ, r: 3.3 }], // lighthouse tower
  };
}

/**
 * Floating harbor channel buoy marking deep-water sea-lane entry gates.
 */
export function createChannelBuoyGroup(side: 'port' | 'starboard'): THREE.Group {
  const h = getSharedHarborAssets();
  const group = new THREE.Group();
  const bodyMat = side === 'port' ? h.crimsonMat : h.copperMat;
  const base = new THREE.Mesh(markShared(new THREE.CylinderGeometry(0.62, 0.78, 0.55, 8)), h.darkStoneMat);
  base.position.y = 0.08;
  const cone = new THREE.Mesh(markShared(new THREE.ConeGeometry(0.56, 1.45, 8)), bodyMat);
  cone.position.y = 1.05;
  const lamp = new THREE.Mesh(markShared(new THREE.BoxGeometry(0.32, 0.36, 0.32)), h.lanternMat);
  lamp.position.y = 1.95;
  group.add(base, cone, lamp);
  return group;
}

export function setSharedWorldLanternIntensity(emissiveIntensity: number): void {
  if (cachedTravelAssets) {
    cachedTravelAssets.lanternMat.emissiveIntensity = emissiveIntensity;
  }
  if (cachedHarborAssets) {
    cachedHarborAssets.lanternMat.emissiveIntensity = emissiveIntensity;
  }
}

