// 搭建场景的公共工具：复用材质、快捷放置几何体，以及把静态物体按材质合并，减少绘制次数。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { textTexture } from './textures.js';

export function createKit(scene) {
  const mats = new Map();
  const mat = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }));
    return mats.get(key);
  };
  const pick = (m, extra) => (typeof m === 'string' ? mat(m, extra || {}) : m);
  const add = (geo, material, [x, y, z] = [0, 0, 0], parent = scene, shadow = true) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, pos, extra, parent) => add(new THREE.BoxGeometry(w, h, d), pick(m, extra), pos, parent);
  const rbox = (w, h, d, r, m, pos, extra, parent) => add(new RoundedBoxGeometry(w, h, d, 3, r), pick(m, extra), pos, parent);
  const cyl = (r1, r2, h, m, pos, extra, parent, seg = 20) => add(new THREE.CylinderGeometry(r1, r2, h, seg), pick(m, extra), pos, parent);
  // 灯箱文字牌：glow 大于 1 时像背后有灯
  const sign = (lines, w, h, pos, opts = {}, rotY = 0, parent = scene) => {
    const material = new THREE.MeshBasicMaterial({ map: textTexture(lines, opts) });
    material.color.setScalar(opts.glow ?? 1.1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(...pos); m.rotation.y = rotY;
    parent.add(m);
    return m;
  };
  return { mat, add, box, rbox, cyl, sign };
}

// 合并 root 下的静态网格。标记了 userData.live 的物体（会动、会变色）保持独立。
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const groups = new Map();
  (function visit(node) {
    for (const child of [...node.children]) {
      if (child.userData.live) continue;
      visit(child);
      if (!child.isMesh || child.isInstancedMesh || child.isSkinnedMesh || child.children.length) continue;
      const key = [child.material.uuid, child.castShadow, child.receiveShadow, child.layers.mask, child.renderOrder].join();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(child);
    }
  })(root);
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map(m => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
    });
    const merged = new THREE.Mesh(mergeGeometries(parts), meshes[0].material);
    const { castShadow, receiveShadow, renderOrder } = meshes[0];
    Object.assign(merged, { castShadow, receiveShadow, renderOrder });
    merged.layers.mask = meshes[0].layers.mask;
    root.add(merged);
    for (const m of meshes) { m.geometry.dispose(); m.removeFromParent(); }
    parts.forEach(g => g.dispose());
  }
  return root;
}

const MAPS = ['map', 'roughnessMap', 'emissiveMap', 'normalMap', 'alphaMap'];
export function disposeTree(root) {
  root.traverse(obj => {
    obj.geometry?.dispose();
    if (obj.isInstancedMesh) obj.dispose();
    for (const m of [].concat(obj.material || [])) { MAPS.forEach(k => m[k]?.dispose()); m.dispose(); }
  });
}
