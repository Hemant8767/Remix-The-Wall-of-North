import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { batchStaticMeshesInGroup } from './staticBatch.ts';

describe('batchStaticMeshesInGroup', () => {
  it('merges untextured colored meshes with matching PBR properties into one vertex-colored draw call', () => {
    const group = new THREE.Group();
    const a = new THREE.Mesh(
      new THREE.BoxGeometry(1, 2, 1),
      new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.85 }),
    );
    a.position.set(2, 1, 0);
    a.castShadow = true;

    const b = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, roughness: 0.82 }),
    );
    b.position.set(-2, 0.5, 1);
    b.castShadow = true;

    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.88 }),
    );
    c.position.set(0, 0.5, 3);
    c.castShadow = true;

    group.add(a, b, c);
    const stats = batchStaticMeshesInGroup(group);

    assert.equal(stats.before, 3);
    assert.equal(stats.after, 1);
    assert.equal(group.children.length, 1);

    const merged = group.children[0] as THREE.Mesh;
    assert.equal(merged.castShadow, true);
    const mat = merged.material as THREE.MeshStandardMaterial;
    assert.equal(mat.vertexColors, true);
    assert.ok(merged.geometry.getAttribute('position'));
    assert.ok(merged.geometry.getAttribute('normal'));
    assert.ok(merged.geometry.getAttribute('color'));
    assert.ok(merged.geometry.boundingSphere && merged.geometry.boundingSphere.radius > 2.5);
  });

  it('keeps distinct shadow flags, emissives, and textured materials in separate buckets', () => {
    const group = new THREE.Group();
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;

    const matte = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9 }),
    );
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    const wallA = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
    );
    const wallB = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2, 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
    );
    wallB.position.set(4, 0, 0);

    group.add(matte, glow, wallA, wallB);
    const stats = batchStaticMeshesInGroup(group);

    assert.equal(stats.before, 4);
    assert.equal(stats.after, 3);
  });

  it('preserves userData.noBatch subtrees, lights, and shared geometry/material disposal safety', () => {
    const group = new THREE.Group();
    const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
    sharedGeo.userData.shared = true;
    const sharedMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.9 });
    sharedMat.userData.shared = true;
    let sharedGeoDisposed = 0;
    let sharedMatDisposed = 0;
    sharedGeo.dispose = () => { sharedGeoDisposed += 1; };
    sharedMat.dispose = () => { sharedMatDisposed += 1; };

    const m1 = new THREE.Mesh(sharedGeo, sharedMat);
    const m2 = new THREE.Mesh(sharedGeo, sharedMat);
    m2.position.set(2, 0, 0);

    const dynamicHolder = new THREE.Group();
    dynamicHolder.userData.noBatch = true;
    const dynMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    dynamicHolder.add(dynMesh);

    const light = new THREE.PointLight(0xffaa00, 1, 5);
    group.add(m1, m2, dynamicHolder, light);

    const stats = batchStaticMeshesInGroup(group);
    assert.equal(stats.before, 2);
    assert.equal(stats.after, 1);
    assert.equal(sharedGeoDisposed, 0);
    assert.equal(sharedMatDisposed, 0);
    assert.ok(group.children.includes(dynamicHolder));
    assert.ok(group.children.includes(light));
  });
});
