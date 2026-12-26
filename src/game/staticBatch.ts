import * as THREE from 'three';

type MeshBucket = {
  key: string;
  textured: boolean;
  vertexColored: boolean;
  baseMat: THREE.MeshStandardMaterial;
  castShadow: boolean;
  receiveShadow: boolean;
  positions: Float32Array[];
  normals: Float32Array[];
  uvs: Float32Array[];
  colors: Float32Array[];
  totalVerts: number;
};

const _invRoot = new THREE.Matrix4();
const _rel = new THREE.Matrix4();
const _normalMat = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

function quantize(val: number, step: number): number {
  return Math.round(val / step) * step;
}

function isBatchableStandardMaterial(mat: THREE.Material | THREE.Material[]): mat is THREE.MeshStandardMaterial {
  if (Array.isArray(mat)) return false;
  if (!(mat instanceof THREE.MeshStandardMaterial)) return false;
  if (mat.userData?.dynamicLantern) return false;
  if (mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
    // Skip materials with custom shader hooks
    return false;
  }
  return true;
}

function isUntexturedStandard(mat: THREE.MeshStandardMaterial): boolean {
  return (
    !mat.map &&
    !mat.normalMap &&
    !mat.bumpMap &&
    !mat.roughnessMap &&
    !mat.metalnessMap &&
    !mat.emissiveMap &&
    !mat.alphaMap &&
    !mat.aoMap &&
    !mat.envMap
  );
}

function makeBucketKey(mat: THREE.MeshStandardMaterial, castShadow: boolean, receiveShadow: boolean): {
  key: string;
  textured: boolean;
} {
  const qRough = quantize(mat.roughness, 0.2).toFixed(1);
  const qMetal = quantize(mat.metalness, 0.2).toFixed(1);
  const qEmInt = quantize(mat.emissiveIntensity, 0.1).toFixed(1);
  const emHex = mat.emissive.getHex();
  const qOpac = quantize(mat.opacity, 0.05).toFixed(2);
  const trans = mat.transparent ? 1 : 0;
  const side = mat.side;
  const cs = castShadow ? 1 : 0;
  const rs = receiveShadow ? 1 : 0;

  if (isUntexturedStandard(mat)) {
    return {
      textured: false,
      key: `U|${qRough}|${qMetal}|${emHex}|${qEmInt}|${trans}|${qOpac}|${side}|${cs}|${rs}|${mat.flatShading ? 1 : 0}|${mat.depthWrite ? 1 : 0}|${mat.alphaTest}`,
    };
  }

  const map = mat.map;
  const mapKey = map
    ? `${map.uuid}:${map.repeat.x.toFixed(2)},${map.repeat.y.toFixed(2)}:${map.offset.x.toFixed(2)},${map.offset.y.toFixed(2)}`
    : 'none';
  const normKey = mat.normalMap ? mat.normalMap.uuid : 'none';
  const bumpKey = mat.bumpMap ? mat.bumpMap.uuid : 'none';
  const roughMapKey = mat.roughnessMap ? mat.roughnessMap.uuid : 'none';
  const emMapKey = mat.emissiveMap ? mat.emissiveMap.uuid : 'none';
  const alphaMapKey = mat.alphaMap ? mat.alphaMap.uuid : 'none';
  const colorHex = mat.color.getHex();
  return {
    textured: true,
    key: `T|${mapKey}|${normKey}|${bumpKey}|${roughMapKey}|${emMapKey}|${alphaMapKey}|${colorHex}|${qRough}|${qMetal}|${emHex}|${qEmInt}|${trans}|${qOpac}|${side}|${cs}|${rs}|${mat.flatShading ? 1 : 0}|${mat.depthWrite ? 1 : 0}|${mat.alphaTest}`,
  };
}

/**
 * Merges static MeshStandardMaterial descendants inside `root` into one BufferGeometry
 * per compatible material bucket. Untextured materials with matching PBR properties bake
 * their color into vertex colors so dozens of props collapse into a handful of draw calls.
 * Preserves shadow flags, textures, transforms, and `userData.shared` disposal safety.
 */
export function batchStaticMeshesInGroup(root: THREE.Group): { before: number; after: number } {
  root.updateMatrixWorld(true);
  _invRoot.copy(root.matrixWorld).invert();

  const meshes: THREE.Mesh[] = [];
  const skippedObjects = new Set<THREE.Object3D>();

  const collect = (obj: THREE.Object3D) => {
    if (obj !== root && obj.userData?.noBatch) {
      skippedObjects.add(obj);
      return;
    }
    if (obj instanceof THREE.InstancedMesh || obj instanceof THREE.SkinnedMesh) {
      skippedObjects.add(obj);
      return;
    }
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry;
      if (geo && geo.attributes.position && isBatchableStandardMaterial(obj.material)) {
        meshes.push(obj);
      } else {
        skippedObjects.add(obj);
      }
      // Still traverse children in case a mesh has attached sub-meshes
    } else if (
      obj instanceof THREE.Light ||
      obj instanceof THREE.Sprite ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Line
    ) {
      skippedObjects.add(obj);
      return;
    }
    for (let i = 0; i < obj.children.length; i++) {
      collect(obj.children[i]);
    }
  };
  collect(root);

  if (meshes.length <= 1) {
    return { before: meshes.length, after: meshes.length };
  }

  const buckets = new Map<string, MeshBucket>();
  const batchedMeshes: THREE.Mesh[] = [];
  const keptMats = new Set<THREE.Material>();

  for (let m = 0; m < meshes.length; m++) {
    const mesh = meshes[m];
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const { key, textured } = makeBucketKey(mat, mesh.castShadow, mesh.receiveShadow);

    const rawGeo = mesh.geometry;
    const index = rawGeo.getIndex();
    const posAttr = rawGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = rawGeo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const uvAttr = rawGeo.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const colorAttr = rawGeo.getAttribute('color') as THREE.BufferAttribute | undefined;
    const vertCount = index ? index.count : posAttr.count;
    if (vertCount === 0) continue;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        textured,
        vertexColored: !textured,
        baseMat: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        positions: [],
        normals: [],
        uvs: [],
        colors: [],
        totalVerts: 0,
      };
      buckets.set(key, bucket);
    }

    _rel.multiplyMatrices(_invRoot, mesh.matrixWorld);
    _normalMat.getNormalMatrix(_rel);

    const posOut = new Float32Array(vertCount * 3);
    const normOut = new Float32Array(vertCount * 3);
    const uvOut = textured ? new Float32Array(vertCount * 2) : null;
    const colOut = !textured ? new Float32Array(vertCount * 3) : null;

    const mr = mat.color.r;
    const mg = mat.color.g;
    const mb = mat.color.b;
    const useExistingColor = !textured && mat.vertexColors && colorAttr != null;

    for (let i = 0; i < vertCount; i++) {
      const vi = index ? index.getX(i) : i;
      _v.fromBufferAttribute(posAttr, vi).applyMatrix4(_rel);
      const o3 = i * 3;
      posOut[o3] = _v.x;
      posOut[o3 + 1] = _v.y;
      posOut[o3 + 2] = _v.z;

      if (normAttr) {
        _n.fromBufferAttribute(normAttr, vi).applyMatrix3(_normalMat).normalize();
        normOut[o3] = _n.x;
        normOut[o3 + 1] = _n.y;
        normOut[o3 + 2] = _n.z;
      }

      if (uvOut) {
        const o2 = i * 2;
        if (uvAttr) {
          uvOut[o2] = uvAttr.getX(vi);
          uvOut[o2 + 1] = uvAttr.getY(vi);
        }
      }

      if (colOut) {
        if (useExistingColor && colorAttr) {
          colOut[o3] = mr * colorAttr.getX(vi);
          colOut[o3 + 1] = mg * colorAttr.getY(vi);
          colOut[o3 + 2] = mb * colorAttr.getZ(vi);
        } else {
          colOut[o3] = mr;
          colOut[o3 + 1] = mg;
          colOut[o3 + 2] = mb;
        }
      }
    }

    // If a source geometry lacked normals, compute flat face normals for its triangle soup
    if (!normAttr) {
      const p0 = new THREE.Vector3();
      const p1 = new THREE.Vector3();
      const p2 = new THREE.Vector3();
      const e1 = new THREE.Vector3();
      const e2 = new THREE.Vector3();
      for (let i = 0; i + 2 < vertCount; i += 3) {
        const o = i * 3;
        p0.set(posOut[o], posOut[o + 1], posOut[o + 2]);
        p1.set(posOut[o + 3], posOut[o + 4], posOut[o + 5]);
        p2.set(posOut[o + 6], posOut[o + 7], posOut[o + 8]);
        e1.subVectors(p1, p0);
        e2.subVectors(p2, p0);
        e1.cross(e2).normalize();
        for (let k = 0; k < 3; k++) {
          normOut[o + k * 3] = e1.x;
          normOut[o + k * 3 + 1] = e1.y;
          normOut[o + k * 3 + 2] = e1.z;
        }
      }
    }

    bucket.positions.push(posOut);
    bucket.normals.push(normOut);
    if (uvOut) bucket.uvs.push(uvOut);
    if (colOut) bucket.colors.push(colOut);
    bucket.totalVerts += vertCount;
    batchedMeshes.push(mesh);
  }

  // Only merge if it actually reduces draw calls
  if (buckets.size >= batchedMeshes.length) {
    return { before: batchedMeshes.length, after: batchedMeshes.length };
  }

  const newMeshes: THREE.Mesh[] = [];
  for (const bucket of buckets.values()) {
    const mergedPos = new Float32Array(bucket.totalVerts * 3);
    const mergedNorm = new Float32Array(bucket.totalVerts * 3);
    const mergedUv = bucket.textured ? new Float32Array(bucket.totalVerts * 2) : null;
    const mergedCol = bucket.vertexColored ? new Float32Array(bucket.totalVerts * 3) : null;

    let off3 = 0;
    let off2 = 0;
    for (let i = 0; i < bucket.positions.length; i++) {
      const p = bucket.positions[i];
      const n = bucket.normals[i];
      mergedPos.set(p, off3);
      mergedNorm.set(n, off3);
      if (mergedUv && bucket.uvs[i]) {
        mergedUv.set(bucket.uvs[i], off2);
      }
      if (mergedCol && bucket.colors[i]) {
        mergedCol.set(bucket.colors[i], off3);
      }
      off3 += p.length;
      off2 += (p.length / 3) * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    if (mergedUv) geo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    if (mergedCol) geo.setAttribute('color', new THREE.BufferAttribute(mergedCol, 3));
    geo.computeBoundingSphere();

    let mat: THREE.MeshStandardMaterial;
    if (bucket.textured) {
      mat = bucket.baseMat;
      keptMats.add(mat);
    } else {
      const b = bucket.baseMat;
      mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: quantize(b.roughness, 0.2),
        metalness: quantize(b.metalness, 0.2),
        emissive: b.emissive.clone(),
        emissiveIntensity: quantize(b.emissiveIntensity, 0.1),
        transparent: b.transparent,
        opacity: quantize(b.opacity, 0.05),
        side: b.side,
        flatShading: b.flatShading,
        depthWrite: b.depthWrite,
        alphaTest: b.alphaTest,
      });
    }

    const mergedMesh = new THREE.Mesh(geo, mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    newMeshes.push(mergedMesh);
  }

  // Safely remove batched source meshes and dispose non-shared geometries/materials
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  for (let i = 0; i < batchedMeshes.length; i++) {
    const mesh = batchedMeshes[i];
    if (mesh.parent) {
      mesh.parent.remove(mesh);
    }
    const geo = mesh.geometry;
    if (geo && !geo.userData?.shared && !seenGeos.has(geo)) {
      seenGeos.add(geo);
      geo.dispose();
    }
    const mat = mesh.material as THREE.Material;
    if (mat && !mat.userData?.shared && !keptMats.has(mat) && !seenMats.has(mat)) {
      seenMats.add(mat);
      mat.dispose();
    }
  }

  // Prune empty non-skipped child groups left behind
  const pruneEmpty = (node: THREE.Object3D) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      pruneEmpty(child);
      if (
        child !== root &&
        !(child instanceof THREE.Mesh) &&
        !skippedObjects.has(child) &&
        child.children.length === 0
      ) {
        node.remove(child);
      }
    }
  };
  pruneEmpty(root);

  for (let i = 0; i < newMeshes.length; i++) {
    root.add(newMeshes[i]);
  }

  return { before: batchedMeshes.length, after: newMeshes.length };
}
