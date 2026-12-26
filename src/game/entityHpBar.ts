import * as THREE from 'three';
import type { AnimalKind } from './types';

export interface AnimalBaseStats {
  label: string;
  maxHp: number;
  barHeight: number;
}

export function getAnimalStats(kind: AnimalKind): AnimalBaseStats {
  switch (kind) {
    case 'cow':
      return { label: 'Cow', maxHp: 42, barHeight: 1.95 };
    case 'wolf':
      return { label: 'Wolf', maxHp: 42, barHeight: 1.35 };
    case 'boar':
      return { label: 'Boar', maxHp: 38, barHeight: 1.25 };
    case 'deer':
      return { label: 'Deer', maxHp: 32, barHeight: 2.35 };
    case 'dog':
      return { label: 'Hound', maxHp: 32, barHeight: 1.25 };
    case 'sheep':
      return { label: 'Sheep', maxHp: 28, barHeight: 1.45 };
    case 'fox':
      return { label: 'Fox', maxHp: 24, barHeight: 1.05 };
    case 'hawk':
      return { label: 'Hawk', maxHp: 22, barHeight: 6.75 };
    case 'cat':
      return { label: 'Cat', maxHp: 20, barHeight: 0.95 };
    case 'rabbit':
      return { label: 'Rabbit', maxHp: 16, barHeight: 0.9 };
  }
}

const fullHpMaterialCache = new Map<string, THREE.SpriteMaterial>();

function renderHpCanvas(
  canvas: HTMLCanvasElement,
  label: string,
  hp: number,
  maxHp: number,
  hostile: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const clamped = Math.max(0, Math.round(hp));
  const ratio = Math.max(0, Math.min(1, clamped / Math.max(1, maxHp)));

  // Rounded dark translucent backdrop
  ctx.fillStyle = 'rgba(12, 10, 9, 0.84)';
  ctx.beginPath();
  ctx.roundRect(1, 1, w - 2, h - 2, 6);
  ctx.fill();

  ctx.strokeStyle = hostile ? 'rgba(244, 63, 94, 0.7)' : 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Name + HP fraction
  ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(label, 7, 4, w - 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e7e5e4';
  ctx.fillText(`${clamped}/${maxHp}`, w - 7, 4);

  // Health bar track & fill
  const barX = 7;
  const barY = 19;
  const barW = w - 14;
  const barH = 6;
  ctx.fillStyle = 'rgba(41, 37, 36, 0.95)';
  ctx.fillRect(barX, barY, barW, barH);

  ctx.fillStyle = hostile
    ? '#f43f5e'
    : ratio > 0.55
      ? '#22c55e'
      : ratio > 0.25
        ? '#f59e0b'
        : '#ef4444';
  if (ratio > 0) {
    ctx.fillRect(barX, barY, Math.max(2, Math.round(barW * ratio)), barH);
  }
}

function getSharedFullHpMaterial(label: string, maxHp: number, hostile: boolean): THREE.SpriteMaterial {
  const key = `${label}|${maxHp}|${hostile ? 1 : 0}`;
  const cached = fullHpMaterialCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 30;
  renderHpCanvas(canvas, label, maxHp, maxHp, hostile);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.userData.shared = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  mat.userData.shared = true;
  fullHpMaterialCache.set(key, mat);
  return mat;
}

export function createEntityHpSprite(
  label: string,
  hp: number,
  maxHp: number,
  barHeight: number,
  hostile = false,
): THREE.Sprite {
  const roundedHp = Math.max(0, Math.round(hp));
  const mat =
    roundedHp >= maxHp
      ? getSharedFullHpMaterial(label, maxHp, hostile)
      : (() => {
          const canvas = document.createElement('canvas');
          canvas.width = 144;
          canvas.height = 30;
          renderHpCanvas(canvas, label, roundedHp, maxHp, hostile);
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          const m = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: true,
            depthWrite: false,
          });
          m.userData.dynamicCanvas = canvas;
          return m;
        })();

  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, barHeight, 0);
  sprite.scale.set(1.18, 0.25, 1);
  sprite.userData = {
    hpLabel: label,
    lastHp: roundedHp,
    maxHp,
    hostile,
  };
  return sprite;
}

export function updateEntityHpSprite(
  sprite: THREE.Sprite | undefined,
  label: string,
  hp: number,
  maxHp: number,
  hostile = false,
): void {
  if (!sprite) return;
  const roundedHp = Math.max(0, Math.round(hp));
  if (
    sprite.userData.lastHp === roundedHp &&
    sprite.userData.maxHp === maxHp &&
    sprite.userData.hostile === hostile
  ) {
    return;
  }

  sprite.userData.lastHp = roundedHp;
  sprite.userData.maxHp = maxHp;
  sprite.userData.hostile = hostile;
  sprite.userData.hpLabel = label;

  if (roundedHp >= maxHp) {
    const oldMat = sprite.material;
    if (!oldMat.userData?.shared) {
      oldMat.map?.dispose();
      oldMat.dispose();
    }
    sprite.material = getSharedFullHpMaterial(label, maxHp, hostile);
    return;
  }

  let mat = sprite.material;
  if (mat.userData?.shared || !mat.userData?.dynamicCanvas) {
    const canvas = document.createElement('canvas');
    canvas.width = 144;
    canvas.height = 30;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    mat.userData.dynamicCanvas = canvas;
    sprite.material = mat;
  }

  const canvas = mat.userData.dynamicCanvas as HTMLCanvasElement;
  renderHpCanvas(canvas, label, roundedHp, maxHp, hostile);
  if (mat.map) {
    mat.map.needsUpdate = true;
  }
}
