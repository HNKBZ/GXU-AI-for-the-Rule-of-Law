// 玻璃幕墙外的口岸街景：远景全景图、楼群、道路、往来货车、棕榈树，夜班时下雨。
import * as THREE from 'three';
import { bake } from './kit.js';
import { facadeTextures, frondTexture, paint, panoramaTexture, random } from './textures.js';

// 一片下垂的叶子
function frondGeometry(length, width, droop) {
  const g = new THREE.PlaneGeometry(width, length, 2, 7);
  g.translate(0, length / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = Math.max(0, p.getY(i) / length);
    p.setZ(i, -(k ** 1.7) * droop - Math.abs(p.getX(i)) * 0.25);
    p.setY(i, p.getY(i) * (1 - k * 0.12));
  }
  g.computeVertexNormals();
  return g;
}
// 一丛叶子，棕榈树冠和室内散尾葵共用；材质由调用方设置
export function foliage(count, length, width, droop, tilt, seed) {
  const rand = random(seed + 1);
  const root = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const s = 0.75 + rand() * 0.4;
    const leaf = new THREE.Mesh(frondGeometry(length * s, width * s, droop * s));
    const turn = new THREE.Group();
    turn.rotation.y = (i / count) * Math.PI * 2 + rand() * 0.6;
    leaf.rotation.x = -(tilt + rand() * 0.45);
    turn.add(leaf);
    root.add(turn);
  }
  return root;
}

export function buildOutside(scene, kit, mode) {
  const { box, mat, rbox, cyl } = kit;
  const night = mode === 'night';
  const root = new THREE.Group();
  scene.add(root);
  const rand = random(99);

  // 远景
  const sky = new THREE.Mesh(
    new THREE.CylinderGeometry(150, 150, 120, 72, 1, true, -0.9, 3.9),
    new THREE.MeshBasicMaterial({ map: panoramaTexture(mode), side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.material.color.setScalar({ morning: 1.25, dusk: 1.25, night: 0.9 }[mode]);
  sky.position.y = 38;
  sky.renderOrder = -5;
  sky.userData.live = true;
  root.add(sky);

  // 地面：人行道、草坪、道路
  const plane = (w, d, x, z, m, y = -0.05) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    g.rotation.x = -Math.PI / 2; g.position.set(x, y, z); g.receiveShadow = true;
    root.add(g);
    return g;
  };
  const wet = night ? 0.22 : 0.95;
  plane(300, 300, 60, 40, mat(night ? '#23272c' : '#8d9488', { roughness: 1 }), -0.12);
  const paving = paint(256, 256, ctx => {
    ctx.fillStyle = '#8f897e'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const v = 160 + rand() * 24;
      ctx.fillStyle = `rgb(${v},${v - 6},${v - 15})`; ctx.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
    }
  }, { repeat: [2, 26] });
  const pavement = new THREE.MeshStandardMaterial({ map: paving, roughness: wet, color: night ? '#7d828c' : '#ffffff' });
  plane(6, 80, 20.8, 0, pavement, -0.06);
  plane(40, 12, 3, 20, pavement, -0.07);
  plane(3.6, 120, 25.6, 0, mat(night ? '#26402a' : '#5f8a45', { roughness: 1 }), -0.04);
  plane(17, 240, 36, 0, mat(night ? '#1b1d21' : '#54565a', { roughness: night ? 0.18 : 0.92 }), -0.05).receiveShadow = false;
  const lines = new THREE.MeshBasicMaterial({ color: night ? '#8f8d84' : '#e9e6dc' });
  for (const x of [28.2, 43.8]) plane(0.16, 240, x, 0, lines, -0.03);
  for (const x of [32, 40]) for (let z = -110; z < 110; z += 7) plane(0.14, 3, x, z, lines, -0.03);
  for (const x of [35.85, 36.15]) plane(0.12, 240, x, 0, mat('#d8a92c', { roughness: 1 }), -0.03);
  box(0.3, 0.16, 240, mat('#a8a49a', { roughness: 1 }), [27.5, 0, 0], null, root);

  // 楼群：每栋按实际层数和开间铺立面贴图
  const { map, glow } = facadeTextures(night);
  const facade = new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.1, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: night ? 1.5 : 0 });
  const warm = new THREE.MeshStandardMaterial({ map, color: '#e2cfb4', roughness: 0.6, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: night ? 1.1 : 0 });
  for (let i = 0; i < 44; i++) {
    const w = 9 + rand() * 12, d = 9 + rand() * 10, h = 12 + rand() * rand() * 62;
    const x = i < 26 ? 60 + rand() * 12 : 84 + rand() * 26;
    const z = -110 + ((i % 26) / 25) * 220 + rand() * 6;
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const start = Math.floor(rand() * 8) / 8;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, start + (uv.getX(k) * Math.round((k < 8 ? d : w) / 1.7)) / 8, (uv.getY(k) * Math.round(h / 2.9)) / 8);
    }
    const tower = new THREE.Mesh(g, i % 3 ? facade : warm);
    tower.position.set(x, h / 2 - 0.1, z);
    root.add(tower);
    if (h > 26) box(w * 0.5, 2.4, d * 0.5, mat(night ? '#2b3140' : '#9aa3ab', { roughness: 0.9 }), [x, h + 1, z], null, root).castShadow = false;
  }

  // 路灯
  const steel = mat('#6b7280', { metalness: 0.7, roughness: 0.4 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: { morning: 0, dusk: 2.5, night: 6 }[mode] });
  for (let z = -66; z <= 66; z += 16.5) {
    cyl(0.07, 0.1, 7, steel, [27.1, 3.5, z], null, root, 8);
    box(1.8, 0.07, 0.1, steel, [27.9, 7, z], null, root);
    box(0.7, 0.06, 0.2, bulb, [28.6, 6.95, z], null, root).castShadow = false;
  }

  // 行道棕榈：树干与树冠各一个实例化网格
  const frond = new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, color: night ? '#7c8a80' : '#ffffff' });
  const crown = foliage(13, 2.7, 1.25, 1.7, 0.75, 3);
  crown.traverse(o => { if (o.isMesh) o.material = frond; });
  bake(crown);
  const crownGeo = crown.children.find(c => c.isMesh).geometry;
  const places = [];
  for (let z = -52; z <= 52; z += 6.5) places.push([25.4 + rand() * 0.7, z + rand() * 1.6, 0.85 + rand() * 0.35]);
  for (const x of [-9, 9, 15]) places.push([x, 22 + rand() * 2, 0.95]);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 4.6, 9), mat('#8a7a66', { roughness: 1 }), places.length);
  const crowns = new THREE.InstancedMesh(crownGeo, frond, places.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (mesh, i, x, y, z, sx, sy = sx, sz = sx) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
  places.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(up, rand() * 6);
    put(trunks, i, x, 2.3 * s, z, s);
    put(crowns, i, x, 4.55 * s, z, s);
  });
  const bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 2), mat(night ? '#24402c' : '#3f7242', { roughness: 1 }), 46);
  for (let i = 0; i < 46; i++) put(bushes, i, 24.4 + (i % 2) * 0.5, 0.15, -44 + i * 1.95, 1 + rand() * 0.5, 0.7 + rand() * 0.5, 1.1);
  for (const m of [trunks, crowns, bushes]) { m.castShadow = m !== bushes; m.frustumCulled = false; root.add(m); }

  // 集装箱货车
  const headlight = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff2d0', emissiveIntensity: night ? 8 : 0.6 });
  const taillight = new THREE.MeshStandardMaterial({ color: '#7f1010', emissive: '#ff2a1a', emissiveIntensity: night ? 3 : 0.3 });
  const trucks = [['#b3261e', '#e9edf2'], ['#1f5fa8', '#2c6fb5'], ['#2f7d4f', '#f2f4f6'], ['#c77a14', '#b3261e']].map(([load, cab], i) => {
    const t = new THREE.Group();
    const ribbed = mat(load, { roughness: 0.6, metalness: 0.2 });
    const windscreen = mat('#0f1a26', { roughness: 0.1 });
    box(2.4, 2.5, 8.6, ribbed, [0, 2.35, -1.6], null, t);
    for (let z = -5.7; z < 2.7; z += 0.42) box(2.5, 2.3, 0.14, ribbed, [0, 2.35, z], null, t);
    box(2.2, 0.3, 9.6, mat('#23272e'), [0, 0.95, -1.2], null, t);
    rbox(2.35, 2.5, 2, 0.16, mat(cab, { roughness: 0.35 }), [0, 1.95, 4.1], null, t);
    box(2.1, 0.9, 0.06, windscreen, [0, 2.45, 5.1], null, t);
    box(2.4, 0.6, 1.1, windscreen, [0, 2.45, 4.35], null, t);
    for (const x of [-1, 1]) {
      for (const z of [-4.8, -3.7, -2.6, 2.1, 4.2]) cyl(0.5, 0.5, 0.34, mat('#15171a', { roughness: 0.95 }), [x, 0.5, z], null, t, 18).rotation.z = Math.PI / 2;
      box(0.4, 0.2, 0.06, headlight, [x * 0.8, 1.1, 5.12], null, t);
      box(0.3, 0.2, 0.06, taillight, [x * 0.9, 1.2, -5.95], null, t);
    }
    t.traverse(o => { o.castShadow = false; });
    bake(t);
    const dir = i % 2 ? -1 : 1;
    t.position.set((dir > 0 ? 30 : 38) + (i > 1 ? 4 : 0), 0, -70 + i * 38);
    t.rotation.y = dir > 0 ? 0 : Math.PI;
    t.userData.live = true;
    root.add(t);
    return { t, dir, speed: 7.5 + rand() * 3 };
  });

  // 雨：两份线段上下相接，循环下移
  let rain = null;
  if (night) {
    const n = 900, pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = 18.4 + rand() * 24, y = rand() * 12, z = -26 + rand() * 52;
      pos.set([x, y, z, x + 0.03, y + 0.5, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const a = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#a9bcd8', transparent: true, opacity: 0.32 }));
    const b = a.clone(); b.position.y = 12;
    rain = new THREE.Group(); rain.add(a, b); rain.userData.live = true;
    root.add(rain);
  }
  bake(root);

  return {
    update(dt) {
      for (const k of trucks) {
        k.t.position.z += k.dir * k.speed * dt;
        if (Math.abs(k.t.position.z) > 95) k.t.position.z = -95 * k.dir;
      }
      if (rain) rain.position.y = (rain.position.y - dt * 15) % 12;
    },
  };
}
