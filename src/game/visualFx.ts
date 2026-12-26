import * as THREE from 'three';
import {
  computeParticleBurstVelocities,
  getSkillTierFxPalette,
  type ActiveCastSkillSpec,
  type FloatingTextKind,
} from './combatFxRules';
import type { SkillTier } from './types';

interface ActiveParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  swirlSpeed: number;
  age: number;
  life: number;
  baseScale: number;
}

interface ActiveRing {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startRadius: number;
  endRadius: number;
  riseSpeed: number;
}

interface ActiveFloatingText {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  bannerMode: boolean;
  age: number;
  life: number;
  vy: number;
  baseScaleX: number;
  baseScaleY: number;
}

interface ActiveWeaponTrail {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  spinSpeed: number;
  baseScale: number;
}

const DEFAULT_MAX_PARTICLES = 120;
const MAX_RINGS = 12;
const MAX_TRAILS = 10;
const MAX_TEXTS = 32;

const TEXT_COLORS: Record<FloatingTextKind, { fill: string; stroke: string; scale: number; life: number; vy: number }> = {
  damage: { fill: '#f8fafc', stroke: '#450a0a', scale: 0.72, life: 0.95, vy: 1.65 },
  crit: { fill: '#facc15', stroke: '#451a03', scale: 0.88, life: 1.1, vy: 1.85 },
  storm: { fill: '#7dd3fc', stroke: '#0c4a6e', scale: 0.85, life: 1.05, vy: 1.8 },
  heal: { fill: '#6ee7b7', stroke: '#022c22', scale: 0.78, life: 1.05, vy: 1.6 },
  xp: { fill: '#93c5fd', stroke: '#1e3a8a', scale: 0.74, life: 1.05, vy: 1.5 },
  awakening: { fill: '#fef08a', stroke: '#3b0764', scale: 0.68, life: 1.45, vy: 1.65 },
  skillCast: { fill: '#fde047', stroke: '#451a03', scale: 0.66, life: 1.35, vy: 1.75 },
};

function drawFloatingTextCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  fillColor: string,
  strokeColor: string,
  bannerMode: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (bannerMode) {
    ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
    ctx.beginPath();
    ctx.roundRect(10, 12, w - 20, h - 24, 12);
    ctx.fill();
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.font = bannerMode
    ? '900 26px system-ui, -apple-system, sans-serif'
    : '900 32px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = bannerMode ? 6 : 7;
  ctx.strokeStyle = strokeColor;
  ctx.strokeText(text, w / 2, h / 2, w - 30);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, w / 2, h / 2, w - 30);
}

export class WorldVisualFxManager {
  public readonly group = new THREE.Group();

  private readonly shardGeo = new THREE.OctahedronGeometry(0.14, 0);
  private readonly ringGeo = new THREE.TorusGeometry(1, 0.055, 8, 32);
  private readonly trailGeo = new THREE.RingGeometry(0.86, 1.56, 24, 1, -Math.PI * 0.48, Math.PI * 0.98);

  private readonly particles: ActiveParticle[] = [];
  private readonly particlePool: THREE.Mesh[] = [];
  private readonly rings: ActiveRing[] = [];
  private readonly ringPool: THREE.Mesh[] = [];
  private readonly trails: ActiveWeaponTrail[] = [];
  private readonly trailPool: THREE.Mesh[] = [];
  private readonly texts: ActiveFloatingText[] = [];
  private readonly textPoolBanner: ActiveFloatingText[] = [];
  private readonly textPoolCompact: ActiveFloatingText[] = [];
  private maxParticles = DEFAULT_MAX_PARTICLES;

  constructor() {
    this.group.name = 'worldVisualFx';
    this.trailGeo.rotateX(-Math.PI / 2);
  }

  public setMaxParticles(limit: number): void {
    const safeLimit = Math.max(24, Math.min(DEFAULT_MAX_PARTICLES, Math.floor(limit)));
    this.maxParticles = safeLimit;
    while (this.particles.length > this.maxParticles) {
      const oldest = this.particles.shift();
      if (oldest) this.removeParticleEntry(oldest);
    }
  }

  public getActiveCounts(): { particles: number; rings: number; texts: number } {
    return {
      particles: this.particles.length,
      rings: this.rings.length,
      texts: this.texts.length,
    };
  }

  public spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    kind: FloatingTextKind,
    customColor?: { fill: string; stroke: string },
  ): void {
    const cfg = TEXT_COLORS[kind];
    const bannerMode = kind === 'awakening' || kind === 'skillCast';

    while (this.texts.length >= MAX_TEXTS) {
      const oldest = this.texts.shift();
      if (oldest) this.removeTextEntry(oldest);
    }

    const entry = this.acquireTextEntry(bannerMode);
    drawFloatingTextCanvas(
      entry.canvas,
      text,
      customColor?.fill ?? cfg.fill,
      customColor?.stroke ?? cfg.stroke,
      bannerMode,
    );
    entry.tex.needsUpdate = true;
    const mat = entry.sprite.material;
    mat.opacity = 1;

    const aspect = entry.canvas.width / entry.canvas.height;
    const baseScaleY = bannerMode ? 0.54 * cfg.scale : 0.42 * cfg.scale;
    const baseScaleX = baseScaleY * aspect;

    // Push any active nearby floating labels gently upward so overlapping text stacks cleanly
    const minSpacing = bannerMode ? 0.56 : 0.44;
    for (const existing of this.texts) {
      const horizDist = Math.hypot(existing.sprite.position.x - x, existing.sprite.position.z - z);
      if (horizDist < 2.6 && Math.abs(existing.sprite.position.y - y) < minSpacing) {
        existing.sprite.position.y = Math.max(existing.sprite.position.y + minSpacing, y + minSpacing);
      }
    }

    const jitterX = (Math.random() - 0.5) * (bannerMode ? 0.14 : 0.42);
    const jitterZ = (Math.random() - 0.5) * (bannerMode ? 0.14 : 0.42);
    entry.sprite.position.set(x + jitterX, y, z + jitterZ);
    entry.sprite.scale.set(baseScaleX * 1.18, baseScaleY * 1.18, 1);
    entry.sprite.renderOrder = 25;
    entry.sprite.visible = true;
    entry.age = 0;
    entry.life = cfg.life;
    entry.vy = cfg.vy;
    entry.baseScaleX = baseScaleX;
    entry.baseScaleY = baseScaleY;

    this.group.add(entry.sprite);
    this.texts.push(entry);
  }

  public spawnBurstParticles(
    x: number,
    y: number,
    z: number,
    primaryHex: number,
    secondaryHex: number,
    count: number,
    style: 'awakening' | 'cast' | 'hit' | 'heal',
    spreadRadius: number,
  ): void {
    const seeds = computeParticleBurstVelocities(count, style, spreadRadius);
    for (let i = 0; i < seeds.length; i++) {
      while (this.particles.length >= this.maxParticles) {
        const oldest = this.particles.shift();
        if (oldest) this.removeParticleEntry(oldest);
      }
      const s = seeds[i];
      const mesh = this.acquireParticleMesh(
        i % 2 === 0 ? primaryHex : secondaryHex,
        0.95,
        18,
      );
      const startAngle = (i / Math.max(1, seeds.length)) * Math.PI * 2;
      const startOffset = style === 'awakening' ? 0.55 : style === 'cast' ? 0.45 : 0.2;
      mesh.position.set(
        x + Math.cos(startAngle) * startOffset,
        y + (style === 'hit' ? 0.9 : 0.45),
        z + Math.sin(startAngle) * startOffset,
      );
      mesh.scale.setScalar(s.scale);

      this.particles.push({
        mesh,
        vx: s.vx,
        vy: s.vy,
        vz: s.vz,
        gravity: style === 'awakening' || style === 'heal' ? -1.4 : -5.5,
        swirlSpeed: style === 'awakening' ? 2.8 : style === 'cast' ? 1.8 : 0,
        age: 0,
        life: s.lifeSec,
        baseScale: s.scale,
      });
    }
  }

  public spawnTorchEmber(x: number, y: number, z: number): void {
    if (this.particles.length >= Math.floor(this.maxParticles * 0.6)) return;
    const mesh = this.acquireParticleMesh(Math.random() > 0.35 ? 0xfb923c : 0xfde047, 0.92, 16);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.18,
      y + 0.06,
      z + (Math.random() - 0.5) * 0.18,
    );
    const baseScale = 0.24 + Math.random() * 0.16;
    mesh.scale.setScalar(baseScale);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 0.72 + Math.random() * 0.55,
      vz: (Math.random() - 0.5) * 0.35,
      gravity: 0.18,
      swirlSpeed: (Math.random() - 0.5) * 2.2,
      age: 0,
      life: 0.45 + Math.random() * 0.35,
      baseScale,
    });
  }

  public spawnFootDust(
    x: number,
    y: number,
    z: number,
    surface: import('./audioDirector').TerrainSurface | 'dirt',
    velocityX = 0,
    velocityZ = 0,
  ): void {
    if (surface === 'water' || surface === 'shallowWater' || surface === 'wood' || surface === 'metal') return;
    const colorHex =
      surface === 'snow'
        ? 0xe2e8f0
        : surface === 'sand'
          ? 0xfde68a
          : surface === 'stone'
            ? 0x9ca3af
            : surface === 'obsidian'
              ? 0x4c1d95
              : surface === 'leaves'
                ? 0xb45309
                : surface === 'mud'
                  ? 0x5c3a21
                  : surface === 'grass'
                    ? 0xa16207
                    : 0x854d0e;
    const count = 4;
    for (let i = 0; i < count; i++) {
      while (this.particles.length >= this.maxParticles) {
        const oldest = this.particles.shift();
        if (oldest) this.removeParticleEntry(oldest);
      }
      const mesh = this.acquireParticleMesh(
        colorHex,
        surface === 'snow' ? 0.72 : 0.62,
        14,
      );
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.9;
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.24,
        y + 0.08 + Math.random() * 0.08,
        z + (Math.random() - 0.5) * 0.24,
      );
      const baseScale = 0.55 + Math.random() * 0.4;
      mesh.scale.setScalar(baseScale);

      this.particles.push({
        mesh,
        vx: -velocityX * 0.14 + Math.cos(ang) * (0.45 + Math.random() * 0.55),
        vy: 0.95 + Math.random() * 0.85,
        vz: -velocityZ * 0.14 + Math.sin(ang) * (0.45 + Math.random() * 0.55),
        gravity: -2.6,
        swirlSpeed: 0,
        age: 0,
        life: 0.34 + Math.random() * 0.14,
        baseScale,
      });
    }
  }

  public spawnShockwaveRing(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startRadius: number,
    endRadius: number,
    lifeSec = 0.72,
    riseSpeed = 0.35,
  ): void {
    while (this.rings.length >= MAX_RINGS) {
      const oldest = this.rings.shift();
      if (oldest) this.removeRingEntry(oldest);
    }
    const mesh = this.acquireRingMesh(colorHex, 0.9);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y + 0.16, z);
    mesh.scale.set(startRadius, startRadius, 1.3);

    this.rings.push({
      mesh,
      age: 0,
      life: lifeSec,
      startRadius,
      endRadius,
      riseSpeed,
    });
  }

  public spawnWeaponTrail(
    x: number,
    y: number,
    z: number,
    yaw: number,
    options?: {
      comboStep?: number;
      isOffhand?: boolean;
      colorHex?: number;
      scale?: number;
      heavy?: boolean;
    },
  ): void {
    while (this.trails.length >= MAX_TRAILS) {
      const oldest = this.trails.shift();
      if (oldest) this.removeTrailEntry(oldest);
    }
    const combo = options?.comboStep ?? 0;
    const isOffhand = Boolean(options?.isOffhand);
    const heavy = Boolean(options?.heavy);
    const colorHex = options?.colorHex ?? (heavy ? 0x38bdf8 : combo === 2 ? 0xfbbf24 : 0x60a5fa);
    const scale = options?.scale ?? (heavy ? 2.25 : combo === 2 ? 1.9 : 1.65);

    const mesh = this.acquireTrailMesh(colorHex, heavy ? 0.95 : 0.88);
    mesh.position.set(x + Math.sin(yaw) * 0.42, y + 1.12, z + Math.cos(yaw) * 0.42);
    const tiltZ = combo === 0 ? 0.34 : combo === 1 ? -0.38 : 0.1;
    const flipDir = isOffhand || combo === 1 ? -1 : 1;
    mesh.rotation.set(0, yaw - Math.PI * 0.5, tiltZ * flipDir);
    mesh.scale.set(scale, 1, scale * (flipDir < 0 ? -1 : 1));

    this.trails.push({
      mesh,
      age: 0,
      life: heavy ? 0.32 : 0.24,
      spinSpeed: flipDir * (heavy ? 7.8 : 9.2),
      baseScale: scale,
    });
  }

  public spawnAwakeningBurst(
    x: number,
    y: number,
    z: number,
    tier: SkillTier,
    headline: string,
    subtext?: string,
  ): void {
    const palette = getSkillTierFxPalette(tier);
    this.spawnBurstParticles(
      x,
      y,
      z,
      palette.primaryHex,
      palette.secondaryHex,
      palette.particleCount,
      'awakening',
      palette.spreadRadius,
    );

    for (let r = 0; r < palette.ringCount; r++) {
      this.spawnShockwaveRing(
        x,
        y + r * 0.22,
        z,
        r % 2 === 0 ? palette.ringHex : palette.primaryHex,
        0.55 + r * 0.25,
        3.6 + r * 1.4,
        0.85 + r * 0.15,
        0.95 + r * 0.35,
      );
    }

    this.spawnFloatingText(x, y + 2.65, z, headline, 'awakening', {
      fill: palette.textColor,
      stroke: palette.strokeColor,
    });
    if (subtext) {
      this.spawnFloatingText(x, y + 2.05, z, subtext, 'crit', {
        fill: palette.textColor,
        stroke: palette.strokeColor,
      });
    }
  }

  public spawnSkillCastBurst(
    x: number,
    y: number,
    z: number,
    spec: ActiveCastSkillSpec,
  ): void {
    const palette = getSkillTierFxPalette(spec.tier);
    this.spawnBurstParticles(
      x,
      y + 0.25,
      z,
      palette.primaryHex,
      palette.secondaryHex,
      palette.particleCount + spec.awakening * 6,
      'cast',
      Math.max(palette.spreadRadius, spec.radius),
    );

    const ringCount = Math.max(2, palette.ringCount);
    for (let r = 0; r < ringCount; r++) {
      this.spawnShockwaveRing(
        x,
        y + r * 0.18,
        z,
        r % 2 === 0 ? palette.ringHex : palette.secondaryHex,
        0.75,
        spec.radius * (0.72 + r * 0.16),
        0.65 + r * 0.14,
        0.3 + r * 0.2,
      );
    }

    const starSuffix = spec.awakening > 0 ? ` ★${spec.awakening}` : '';
    this.spawnFloatingText(
      x,
      y + 2.7,
      z,
      `${spec.castName.toUpperCase()}${starSuffix}!`,
      'skillCast',
      {
        fill: palette.textColor,
        stroke: palette.strokeColor,
      },
    );
  }

  public spawnCombatImpact(
    x: number,
    y: number,
    z: number,
    amount: number,
    options?: { isCrit?: boolean; isStorm?: boolean; tier?: SkillTier },
  ): void {
    const kind: FloatingTextKind = options?.isStorm
      ? 'storm'
      : options?.isCrit
        ? 'crit'
        : 'damage';
    const palette = options?.tier ? getSkillTierFxPalette(options.tier) : null;
    const primary = options?.isStorm ? 0x38bdf8 : palette?.primaryHex ?? 0xf97316;
    const secondary = options?.isStorm ? 0xfef08a : palette?.secondaryHex ?? 0xfef08a;

    this.spawnBurstParticles(x, y, z, primary, secondary, options?.isCrit || options?.isStorm ? 12 : 7, 'hit', 2.4);
    const prefix = options?.isStorm ? '⚡ -' : options?.isCrit ? 'CRIT -' : '-';
    this.spawnFloatingText(x, y + 1.95, z, `${prefix}${Math.max(1, Math.round(amount))}`, kind);
  }

  public spawnHealBurst(x: number, y: number, z: number, amount: number): void {
    this.spawnBurstParticles(x, y, z, 0x34d399, 0xa7f3d0, 10, 'heal', 2.0);
    this.spawnFloatingText(x, y + 2.1, z, `+${Math.max(1, Math.round(amount))} HP`, 'heal');
  }

  public spawnCombatLabel(
    x: number,
    y: number,
    z: number,
    text: string,
    fillHex: string,
    strokeHex: string,
    particleHex?: number,
    particleCount = 6,
  ): void {
    if (particleHex !== undefined && particleCount > 0) {
      this.spawnBurstParticles(x, y + 1.0, z, particleHex, 0xfef9c3, particleCount, 'hit', 1.9);
    }
    this.spawnFloatingText(x, y + 2.25, z, text, 'crit', {
      fill: fillHex,
      stroke: strokeHex,
    });
  }

  public update(dt: number, camera?: THREE.Camera): void {
    const safeDt = Math.min(0.08, Math.max(0.001, dt));

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += safeDt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        this.removeParticleEntry(p);
        continue;
      }

      const progress = p.age / p.life;
      p.vy += p.gravity * safeDt;
      if (p.swirlSpeed !== 0) {
        const cos = Math.cos(p.swirlSpeed * safeDt);
        const sin = Math.sin(p.swirlSpeed * safeDt);
        const nvx = p.vx * cos - p.vz * sin;
        const nvz = p.vx * sin + p.vz * cos;
        p.vx = nvx;
        p.vz = nvz;
      }
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.mesh.rotation.x += safeDt * 5.2;
      p.mesh.rotation.y += safeDt * 4.4;

      const scale = p.baseScale * (1 - progress * 0.72);
      p.mesh.scale.setScalar(Math.max(0.04, scale));
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - Math.pow(progress, 1.4));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += safeDt;
      if (r.age >= r.life) {
        this.rings.splice(i, 1);
        this.removeRingEntry(r);
        continue;
      }
      const progress = r.age / r.life;
      const eased = 1 - Math.pow(1 - progress, 2);
      const radius = THREE.MathUtils.lerp(r.startRadius, r.endRadius, eased);
      r.mesh.scale.set(radius, radius, Math.max(0.25, 1.4 * (1 - progress)));
      r.mesh.position.y += r.riseSpeed * safeDt;
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.9 * (1 - progress));
    }

    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.age += safeDt;
      if (tr.age >= tr.life) {
        this.trails.splice(i, 1);
        this.removeTrailEntry(tr);
        continue;
      }
      const progress = tr.age / tr.life;
      tr.mesh.rotation.y += tr.spinSpeed * safeDt;
      const expand = 0.85 + progress * 0.35;
      const zSign = tr.mesh.scale.z < 0 ? -1 : 1;
      tr.mesh.scale.set(tr.baseScale * expand, 1, tr.baseScale * expand * zSign);
      const mat = tr.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - progress) * 0.88);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.age += safeDt;
      if (t.age >= t.life) {
        this.texts.splice(i, 1);
        this.removeTextEntry(t);
        continue;
      }
      const progress = t.age / t.life;
      t.sprite.position.y += t.vy * (1 - progress * 0.55) * safeDt;
      const pop = progress < 0.16 ? 1.32 - (progress / 0.16) * 0.32 : 1.0;
      t.sprite.scale.set(t.baseScaleX * pop, t.baseScaleY * pop, 1);
      const mat = t.sprite.material;
      mat.opacity = progress > 0.62 ? Math.max(0, 1 - (progress - 0.62) / 0.38) : 1;
    }

    if (camera) {
      // Sprites auto-face camera; keeping parameter available if needed for distance scaling.
      void camera;
    }
  }

  public clear(): void {
    while (this.particles.length > 0) {
      const p = this.particles.pop();
      if (p) this.removeParticleEntry(p);
    }
    while (this.rings.length > 0) {
      const r = this.rings.pop();
      if (r) this.removeRingEntry(r);
    }
    while (this.trails.length > 0) {
      const tr = this.trails.pop();
      if (tr) this.removeTrailEntry(tr);
    }
    while (this.texts.length > 0) {
      const t = this.texts.pop();
      if (t) this.removeTextEntry(t);
    }
  }

  public dispose(): void {
    this.clear();
    while (this.particlePool.length > 0) {
      const m = this.particlePool.pop();
      if (m) (m.material as THREE.Material).dispose();
    }
    while (this.ringPool.length > 0) {
      const m = this.ringPool.pop();
      if (m) (m.material as THREE.Material).dispose();
    }
    while (this.trailPool.length > 0) {
      const m = this.trailPool.pop();
      if (m) (m.material as THREE.Material).dispose();
    }
    while (this.textPoolBanner.length > 0) {
      const t = this.textPoolBanner.pop();
      if (t) {
        t.tex.dispose();
        t.sprite.material.dispose();
      }
    }
    while (this.textPoolCompact.length > 0) {
      const t = this.textPoolCompact.pop();
      if (t) {
        t.tex.dispose();
        t.sprite.material.dispose();
      }
    }
    this.shardGeo.dispose();
    this.ringGeo.dispose();
    this.trailGeo.dispose();
  }

  private acquireParticleMesh(colorHex: number, opacity: number, renderOrder: number): THREE.Mesh {
    let mesh = this.particlePool.pop();
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(this.shardGeo, mat);
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = opacity;
      mesh.rotation.set(0, 0, 0);
      mesh.visible = true;
    }
    mesh.renderOrder = renderOrder;
    this.group.add(mesh);
    return mesh;
  }

  private acquireRingMesh(colorHex: number, opacity: number): THREE.Mesh {
    let mesh = this.ringPool.pop();
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.renderOrder = 16;
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = opacity;
      mesh.visible = true;
    }
    this.group.add(mesh);
    return mesh;
  }

  private removeParticleEntry(p: ActiveParticle): void {
    this.group.remove(p.mesh);
    p.mesh.visible = false;
    if (this.particlePool.length < this.maxParticles) {
      this.particlePool.push(p.mesh);
    } else {
      (p.mesh.material as THREE.Material).dispose();
    }
  }

  private acquireTrailMesh(colorHex: number, opacity: number): THREE.Mesh {
    let mesh = this.trailPool.pop();
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(this.trailGeo, mat);
      mesh.renderOrder = 20;
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = opacity;
      mesh.visible = true;
    }
    this.group.add(mesh);
    return mesh;
  }

  private removeTrailEntry(tr: ActiveWeaponTrail): void {
    this.group.remove(tr.mesh);
    tr.mesh.visible = false;
    if (this.trailPool.length < MAX_TRAILS) {
      this.trailPool.push(tr.mesh);
    } else {
      (tr.mesh.material as THREE.Material).dispose();
    }
  }

  private removeRingEntry(r: ActiveRing): void {
    this.group.remove(r.mesh);
    r.mesh.visible = false;
    if (this.ringPool.length < MAX_RINGS) {
      this.ringPool.push(r.mesh);
    } else {
      (r.mesh.material as THREE.Material).dispose();
    }
  }

  private acquireTextEntry(bannerMode: boolean): ActiveFloatingText {
    const pool = bannerMode ? this.textPoolBanner : this.textPoolCompact;
    const reused = pool.pop();
    if (reused) return reused;
    const canvas = document.createElement('canvas');
    canvas.width = bannerMode ? 420 : 240;
    canvas.height = bannerMode ? 72 : 60;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      opacity: 1,
    });
    const sprite = new THREE.Sprite(mat);
    return {
      sprite,
      canvas,
      tex,
      bannerMode,
      age: 0,
      life: 1,
      vy: 1.5,
      baseScaleX: 1,
      baseScaleY: 0.4,
    };
  }

  private removeTextEntry(t: ActiveFloatingText): void {
    this.group.remove(t.sprite);
    t.sprite.visible = false;
    const pool = t.bannerMode ? this.textPoolBanner : this.textPoolCompact;
    if (pool.length < MAX_TEXTS) {
      pool.push(t);
    } else {
      t.tex.dispose();
      t.sprite.material.dispose();
    }
  }
}
