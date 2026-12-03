import * as THREE from 'three';
import { krathongParts, partContext, instanceParts, paintParts, placeParts, DEFAULT_COLORS } from './krathong-model.js';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function createFleet(scene, capacity = 300, { envMap = null } = {}) {
  const group = new THREE.Group();
  group.name = 'krathong-fleet';
  scene.add(group);

  const ctx = partContext({ glow: 0.6, far: 0.02, envMap });
  const entries = instanceParts(krathongParts('fleet'), capacity, ctx);
  for (const { mesh } of entries) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
  }

  const used = new Uint8Array(capacity);
  const free = [];
  let top = 0; // highest slot index in use + 1
  const counts = () => { for (const { mesh, n } of entries) mesh.count = top * n; };

  function alloc() {
    const slot = free.length ? free.pop() : top < capacity ? top++ : -1;
    if (slot < 0) return -1;
    used[slot] = 1;
    counts();
    return slot;
  }

  function release(slot) {
    if (slot < 0 || !used[slot]) return;
    used[slot] = 0;
    placeParts(entries, slot, ZERO);
    free.push(slot);
    while (top > 0 && !used[top - 1]) { top--; const i = free.indexOf(top); if (i >= 0) free.splice(i, 1); }
    counts();
  }

  function setColors(slot, colors = DEFAULT_COLORS) {
    paintParts(entries, slot, { ...DEFAULT_COLORS, ...colors });
  }

  /** Place krathong `slot` with world matrix `m` (includes position, rotation, scale). */
  function setMatrix(slot, m) { placeParts(entries, slot, m); }

  function commit(time) {
    for (const { mesh, n } of entries) {
      mesh.instanceMatrix.addUpdateRange(0, top * n * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
    ctx.tick(time, 1.9);
  }

  return { group, alloc, release, setColors, setMatrix, commit, capacity, get size() { return top - free.length; } };
}
