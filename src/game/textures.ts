import * as THREE from 'three';

export interface ProceduralTextureSet {
  villageGround: THREE.CanvasTexture;
  highlandGround: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  timberWall: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  dungeonFloor: THREE.CanvasTexture;
  waterSurface: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  pathCobble: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2Periodic(ix: number, iy: number, periodX: number, periodY: number, seed: number): number {
  const x = ((ix % periodX) + periodX) % periodX;
  const y = ((iy % periodY) + periodY) % periodY;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic seamlessly tileable value noise in [0, 1].
 * Wraps cleanly at u=0/1 and v=0/1 across any integer period.
 */
export function tileableValueNoise(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const gx = u * periodX;
  const gy = v * periodY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = smoothstep(gx - ix);
  const fy = smoothstep(gy - iy);

  const v00 = hash2Periodic(ix, iy, periodX, periodY, seed);
  const v10 = hash2Periodic(ix + 1, iy, periodX, periodY, seed);
  const v01 = hash2Periodic(ix, iy + 1, periodX, periodY, seed);
  const v11 = hash2Periodic(ix + 1, iy + 1, periodX, periodY, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

/**
 * Multi-octave seamlessly tileable fBM noise in [0, 1].
 */
export function tileableFbm2D(
  u: number,
  v: number,
  basePeriodX: number,
  basePeriodY: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = Math.max(1, Math.round(basePeriodX));
  let py = Math.max(1, Math.round(basePeriodY));
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, px, py, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function makeTerrainAlbedoAndPbr(
  size: number,
  mode: 'village' | 'highland',
): {
  albedo: HTMLCanvasElement;
  bump: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
} {
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const [roughness, rCtx] = makeCanvas(size);
  if (!aCtx || !bCtx || !rCtx) return { albedo, bump, roughness };

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const seed = mode === 'village' ? 3109 : 7417;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = tileableFbm2D(u, v, 4, 4, 4, seed);
      const mid = tileableFbm2D(u, v, 12, 12, 3, seed + 513);
      const micro = tileableValueNoise(u, v, 48, 48, seed + 1201);
      const grit = tileableValueNoise(u, v, 96, 96, seed + 2207);

      // Neutral high-value albedo so vertexColors (biomes, snow, desert, roads) & seasonal tint multiply crisply
      const bladeMask = mode === 'highland' ? Math.max(0, mid - 0.54) * 1.6 : 0;
      const patch = (macro - 0.5) * 0.24 + (mid - 0.5) * 0.16 + (micro - 0.5) * 0.1 + (grit - 0.5) * 0.06;
      const lum = Math.max(0.68, Math.min(1.0, 0.87 + patch));

      const warmShift = (macro - 0.5) * 12;
      const coolGrit = mode === 'village' ? (micro - 0.5) * 10 : -bladeMask * 10;
      const r = clampByte(lum * 255 + warmShift + coolGrit * 0.4);
      const g = clampByte(lum * 255 + warmShift * 0.5 + bladeMask * 14);
      const b = clampByte(lum * 255 - warmShift * 0.6 + coolGrit);

      const hVal = Math.max(0, Math.min(1, 0.5 + (mid - 0.5) * 0.55 + (micro - 0.5) * 0.3 + (grit - 0.5) * 0.2));
      const hByte = clampByte(hVal * 255);

      // Roughness variation: pebbles slightly smoother (0.76), loam/turf matte (0.97)
      const roughVal = Math.max(0.76, Math.min(0.98, 0.91 - (grit - 0.5) * 0.14 + (macro - 0.5) * 0.08));
      const rByte = clampByte(roughVal * 255);

      const idx = (y * size + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      bImg.data[idx] = hByte;
      bImg.data[idx + 1] = hByte;
      bImg.data[idx + 2] = hByte;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle wrapped pebbles / turf tufts for tactile close-up breakup
  const rand = makeSeededRand(mode === 'village' ? 11223 : 44556);
  const tuftCount = mode === 'village' ? 280 : 420;
  for (let i = 0; i < tuftCount; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const dark = rand() > 0.45;
    const len = 2 + rand() * 5;
    const ang = rand() * Math.PI * 2;
    const alpha = 0.09 + rand() * 0.12;
    aCtx.strokeStyle = dark ? `rgba(58,56,48,${alpha})` : `rgba(246,248,238,${alpha})`;
    aCtx.lineWidth = mode === 'village' ? 1.4 : 1.0;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -10 || px > size + 10 || py < -10 || py > size + 10) continue;
        aCtx.beginPath();
        aCtx.moveTo(px, py);
        aCtx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
        aCtx.stroke();
      }
    }
  }

  return { albedo, bump, roughness };
}

function makeRockMaps(size: number): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  if (!aCtx || !bCtx) return { albedo, bump };

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Stratified horizontal rock bands warped by periodic noise
      const warp = tileableFbm2D(u, v, 3, 3, 3, 601) * 0.14;
      const strata = Math.sin((v + warp) * Math.PI * 2 * 5) * 0.5 + 0.5;
      const block = tileableFbm2D(u, v, 6, 8, 4, 887);
      const grain = tileableValueNoise(u, v, 48, 48, 1777);

      // Sharp fracture lines along ridged noise
      const ridgeRaw = Math.abs(tileableFbm2D(u, v, 5, 5, 3, 1451) - 0.5) * 2;
      const crack = ridgeRaw < 0.085 ? (0.085 - ridgeRaw) / 0.085 : 0;

      const base = 0.68 + (strata - 0.5) * 0.16 + (block - 0.5) * 0.22 + (grain - 0.5) * 0.1 - crack * 0.28;
      const lum = Math.max(0.28, Math.min(0.95, base));
      const warm = (strata - 0.5) * 14 + (block - 0.5) * 8;
      const lichen = Math.max(0, block - 0.72) * 38;

      const idx = (y * size + x) * 4;
      aImg.data[idx] = clampByte(lum * 255 + warm);
      aImg.data[idx + 1] = clampByte(lum * 255 + warm * 0.5 + lichen * 0.35);
      aImg.data[idx + 2] = clampByte(lum * 255 - warm * 0.5 - lichen * 0.1);
      aImg.data[idx + 3] = 255;

      const hByte = clampByte(Math.max(0, Math.min(1, 0.52 + (block - 0.5) * 0.45 + (strata - 0.5) * 0.25 + (grain - 0.5) * 0.2 - crack * 0.55)) * 255);
      bImg.data[idx] = hByte;
      bImg.data[idx + 1] = hByte;
      bImg.data[idx + 2] = hByte;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  return { albedo, bump };
}

function makeBarkMaps(size: number): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  if (!aCtx || !bCtx) return { albedo, bump };

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Elongated vertical bark furrows warped slightly for organic grain
      const warpX = tileableFbm2D(u, v, 4, 2, 3, 2111) * 0.08;
      const ridge = Math.abs(tileableFbm2D(u + warpX, v, 18, 3, 4, 2333) - 0.5) * 2;
      const furrow = smoothstep(Math.min(1, ridge * 1.45));
      const plate = tileableValueNoise(u + warpX * 0.5, v, 12, 6, 2617);
      const micro = tileableValueNoise(u, v, 64, 16, 2909);

      // Neutral high-contrast bark grain so species material.color tints each trunk accurately
      const lum = Math.max(0.32, Math.min(0.98, 0.48 + furrow * 0.36 + (plate - 0.5) * 0.14 + (micro - 0.5) * 0.08));
      const moss = Math.max(0, plate - 0.74) * (1 - furrow) * 0.6;

      const idx = (y * size + x) * 4;
      aImg.data[idx] = clampByte(lum * 255 + (furrow - 0.5) * 10 - moss * 40);
      aImg.data[idx + 1] = clampByte(lum * 250 + moss * 35);
      aImg.data[idx + 2] = clampByte(lum * 238 - moss * 22);
      aImg.data[idx + 3] = 255;

      const hByte = clampByte(Math.max(0, Math.min(1, furrow * 0.72 + micro * 0.28)) * 255);
      bImg.data[idx] = hByte;
      bImg.data[idx + 1] = hByte;
      bImg.data[idx + 2] = hByte;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  return { albedo, bump };
}

function makeLeafClusterMaps(size: number): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  if (!aCtx || !bCtx) return { albedo, bump };

  aCtx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(9901);
  const leafCount = 96;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Inner shadowed leaves first, brighter sunlit outer leaves on top (neutral tone for species/season tinting)
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const rad = Math.pow(rand(), 0.62) * (size * 0.39);
    const theta = rand() * Math.PI * 2;
    const lx = cx + Math.cos(theta) * rad;
    const ly = cy + Math.sin(theta) * rad;
    const w = 16 + rand() * 20;
    const h = 9 + rand() * 12;
    const rot = theta + (rand() - 0.5) * 1.4;

    const shade = clampByte((0.52 + t * 0.42 + (rand() - 0.5) * 0.14) * 255);
    const edgeHi = Math.min(255, shade + 24);
    const innerSh = Math.max(60, shade - 36);

    aCtx.save();
    aCtx.translate(lx, ly);
    aCtx.rotate(rot);
    const grad = aCtx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
    grad.addColorStop(0, `rgba(${innerSh},${innerSh},${Math.max(40, innerSh - 8)},1)`);
    grad.addColorStop(0.65, `rgba(${shade},${shade},${shade},1)`);
    grad.addColorStop(1, `rgba(${edgeHi},${edgeHi},${edgeHi},1)`);
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    aCtx.fill();

    // Subtle midrib vein
    aCtx.strokeStyle = `rgba(${innerSh},${innerSh},${innerSh},0.45)`;
    aCtx.lineWidth = 1.1;
    aCtx.beginPath();
    aCtx.moveTo(-w * 0.38, 0);
    aCtx.lineTo(w * 0.32, 0);
    aCtx.stroke();
    aCtx.restore();

    const bShade = clampByte((0.35 + t * 0.62) * 255);
    bCtx.save();
    bCtx.translate(lx, ly);
    bCtx.rotate(rot);
    bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    bCtx.beginPath();
    bCtx.ellipse(0, 0, w * 0.48, h * 0.48, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  return { albedo, bump };
}

function makeWoodPlankCanvas(
  size: number,
  baseRGB: [number, number, number],
  plankCount: number,
  seedInit: number,
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const plankH = size / plankCount;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const pIdx = Math.floor(y / plankH);
    const localY = (y % plankH) / plankH;
    const seam = localY < 0.055 || localY > 0.945 ? 0.52 : 1.0;
    const pTone = 0.88 + hash2Periodic(pIdx, 0, plankCount, 1, seedInit) * 0.24;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = Math.sin((v * plankCount * 5 + tileableFbm2D(u, v, 3, 6, 3, seedInit + pIdx * 17) * 3.2) * Math.PI) * 0.5 + 0.5;
      const fiber = tileableValueNoise(u, v, 8, 48, seedInit + 77);
      const jointU = (u + (pIdx % 2) * 0.5) % 1;
      const endJoint = jointU < 0.014 ? 0.56 : 1.0;
      const mult = seam * endJoint * pTone * (0.86 + grain * 0.14 + (fiber - 0.5) * 0.08);

      const idx = (y * size + x) * 4;
      img.data[idx] = clampByte(baseRGB[0] * mult);
      img.data[idx + 1] = clampByte(baseRGB[1] * mult);
      img.data[idx + 2] = clampByte(baseRGB[2] * mult);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeBrickGridCanvas(
  size: number,
  baseHex: string,
  mortarHex: string,
  accentHex: string,
  rows: number,
  cols: number,
  seedInit = 9187,
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);

  const cellW = size / cols;
  const cellH = size / rows;
  const rand = makeSeededRand(seedInit);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cellW + offset + 1.8;
      const by = r * cellH + 1.8;
      const bw = cellW - 3.6;
      const bh = cellH - 3.6;

      ctx.fillStyle = rand() > 0.38 ? baseHex : accentHex;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle bevel top/left highlight & bottom/right shadow
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, by, bw, 2.2);
      ctx.fillRect(bx, by, 2.2, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(bx, by + bh - 2.4, bw, 2.4);
      ctx.fillRect(bx + bw - 2.4, by, 2.4, bh);

      // Mineral grain speckles per brick
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(bx + rand() * bw, by + rand() * bh, 1.5 + rand() * 3, 1.5 + rand() * 2.5);
      }
    }
  }
  return canvas;
}

function makePathCobbleCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;
  ctx.fillStyle = '#5c5347';
  ctx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(5521);
  const cols = 6;
  const rows = 6;
  const cellW = size / cols;
  const cellH = size / rows;
  for (let r = 0; r < rows; r++) {
    const ox = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const cx = c * cellW + ox + cellW * 0.5 + (rand() - 0.5) * 4;
      const cy = r * cellH + cellH * 0.5 + (rand() - 0.5) * 4;
      const rw = cellW * (0.4 + rand() * 0.08);
      const rh = cellH * (0.37 + rand() * 0.09);
      const lum = clampByte(140 + rand() * 48);
      const warm = clampByte(rand() * 14);
      ctx.fillStyle = `rgb(${Math.min(255, lum + warm)},${lum},${Math.max(0, lum - 10)})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, (rand() - 0.5) * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(28,24,20,0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  return canvas;
}

function makeWaterCausticCanvas(size: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = Math.abs(tileableFbm2D(u, v, 5, 5, 3, 4111) - 0.5) * 2;
      const n2 = Math.abs(tileableFbm2D(u + 0.37, v + 0.21, 7, 7, 2, 4391) - 0.5) * 2;
      const caustic = Math.pow(1 - Math.min(1, n1 * 2.2), 2.5) * 0.65 + Math.pow(1 - Math.min(1, n2 * 2.4), 2.8) * 0.45;
      const swell = Math.sin((v * 4 + tileableValueNoise(u, v, 4, 4, 4703) * 0.8) * Math.PI * 2) * 0.5 + 0.5;
      const glow = Math.min(1, caustic * 0.72 + swell * 0.16);
      const idx = (y * size + x) * 4;
      img.data[idx] = clampByte(14 + glow * 135);
      img.data[idx + 1] = clampByte(152 + glow * 85);
      img.data[idx + 2] = clampByte(220 + glow * 34);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeContactShadowCanvas(): HTMLCanvasElement {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(8, 8, 6, 0.58)');
  grad.addColorStop(0.55, 'rgba(8, 8, 6, 0.25)');
  grad.addColorStop(1, 'rgba(8, 8, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  const configureColor = (tex: THREE.CanvasTexture, repX: number, repY: number) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  };

  const configureLinear = (tex: THREE.CanvasTexture, repX: number, repY: number) => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  };

  const villageMaps = makeTerrainAlbedoAndPbr(256, 'village');
  const highlandMaps = makeTerrainAlbedoAndPbr(256, 'highland');
  const rockMaps = makeRockMaps(256);
  const barkMaps = makeBarkMaps(256);
  const leafMaps = makeLeafClusterMaps(256);

  const villageGround = configureColor(new THREE.CanvasTexture(villageMaps.albedo), 10, 10);
  const highlandGround = configureColor(new THREE.CanvasTexture(highlandMaps.albedo), 10, 10);
  const groundBump = configureLinear(new THREE.CanvasTexture(highlandMaps.bump), 10, 10);
  const groundRoughness = configureLinear(new THREE.CanvasTexture(highlandMaps.roughness), 10, 10);

  const rockAlbedo = configureColor(new THREE.CanvasTexture(rockMaps.albedo), 1, 1);
  const rockBump = configureLinear(new THREE.CanvasTexture(rockMaps.bump), 1, 1);

  const barkAlbedo = configureColor(new THREE.CanvasTexture(barkMaps.albedo), 1, 2);
  const barkBump = configureLinear(new THREE.CanvasTexture(barkMaps.bump), 1, 2);

  const leafCluster = configureColor(new THREE.CanvasTexture(leafMaps.albedo), 1, 1);
  leafCluster.wrapS = THREE.ClampToEdgeWrapping;
  leafCluster.wrapT = THREE.ClampToEdgeWrapping;
  const leafBump = configureLinear(new THREE.CanvasTexture(leafMaps.bump), 1, 1);
  leafBump.wrapS = THREE.ClampToEdgeWrapping;
  leafBump.wrapT = THREE.ClampToEdgeWrapping;

  const timberWall = configureColor(new THREE.CanvasTexture(makeWoodPlankCanvas(256, [212, 200, 184], 7, 3001)), 2, 2);
  const stoneWall = configureColor(new THREE.CanvasTexture(makeBrickGridCanvas(256, '#635e58', '#292524', '#78716c', 6, 4, 9187)), 2, 2);
  const woodFloor = configureColor(new THREE.CanvasTexture(makeWoodPlankCanvas(256, [128, 76, 40], 8, 5113)), 4, 4);
  const dungeonFloor = configureColor(new THREE.CanvasTexture(makeBrickGridCanvas(256, '#232a3e', '#0b0f1a', '#303954', 4, 4, 8117)), 5, 5);
  const waterSurface = configureColor(new THREE.CanvasTexture(makeWaterCausticCanvas(256)), 6, 10);
  const pathCobble = configureColor(new THREE.CanvasTexture(makePathCobbleCanvas(256)), 4, 4);

  const contactShadow = new THREE.CanvasTexture(makeContactShadowCanvas());
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    villageGround,
    highlandGround,
    contactShadow,
    timberWall,
    stoneWall,
    woodFloor,
    dungeonFloor,
    waterSurface,
    groundBump,
    groundRoughness,
    rockAlbedo,
    rockBump,
    barkAlbedo,
    barkBump,
    leafCluster,
    leafBump,
    pathCobble,
    dispose: () => {
      villageGround.dispose();
      highlandGround.dispose();
      contactShadow.dispose();
      timberWall.dispose();
      stoneWall.dispose();
      woodFloor.dispose();
      dungeonFloor.dispose();
      waterSurface.dispose();
      groundBump.dispose();
      groundRoughness.dispose();
      rockAlbedo.dispose();
      rockBump.dispose();
      barkAlbedo.dispose();
      barkBump.dispose();
      leafCluster.dispose();
      leafBump.dispose();
      pathCobble.dispose();
    },
  };
}
