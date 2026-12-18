// 南宁 AI 边检站 3D 场景（Three.js）。只负责画面、人物和移动，审查流程由 Vue 外壳驱动：
// onPrompt(text) 底部提示；onSeated(bool) 入座 / 离座；onArrive(id) 旅客走到窗口。
// 坐标单位为米，人物默认面向 +z。场景由几何体拼成；人物优先使用骨骼动画模型（characters.js），
// 模型加载失败时退回几何体小人。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCharacter } from './characters.js';
import { createSfx } from './sfx.js';

const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const HALL = { x: 17.4, z: 13.4 };
const CHAIR = new THREE.Vector3(0, 0, -0.45);
const COUNTER_SPOT = new THREE.Vector3(0, 0, 1.9);
const queueSpot = i => new THREE.Vector3(0, 0, 3.5 + i * 1.3);
const PASS_ROUTE = [[2.2, 1.2], [8, -1.5], [8, -7], [8, -12.5]];
// X 光机紧挨窗口右侧（从审查官视角看在左手边），行李沿 -z 方向过机
const XR = { x: 2.95, z: 3.0 };
const REVIEW_ROUTE = [[-2.6, 2.3], [-8.5, 2], [-11.5, 2]];
// 不可穿过的区域：[minX, maxX, minZ, maxZ]
const BLOCKS = [
  [-2.35, -2.05, -1.6, 0.95], [2.05, 2.35, -1.6, 0.95], [-2.2, 2.2, 0.5, 0.95],
  [-1.05, 1.05, 2.6, 11], [-16, -9.9, -3, 7], [2.3, 3.6, 0.8, 5.2],
  [6.6, 7.3, -4.35, -3.65], [8.7, 9.4, -4.35, -3.65],
  [-17, -15.8, -13, -11.8], [15.8, 17, -13, -11.8], [15.8, 17, 11.8, 13],
  ...[[-6, -6.5], [6, -6.5], [-6, 6.5], [6, 6.5]].map(([x, z]) => [x - 0.45, x + 0.45, z - 0.45, z + 0.45]),
];
const COLUMNS = [[-6, -6.5], [6, -6.5], [-6, 6.5], [6, 6.5]];

function textTexture(lines, { w = 1024, h = 256, bg = '#c8102e', fg = '#fff', size = 72, align = 'center', pad = 40, gap = 1.35 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg; ctx.textAlign = align; ctx.textBaseline = 'middle';
  const list = Array.isArray(lines) ? lines : [lines];
  const total = list.reduce((s, l) => s + (l.size || size) * gap, 0);
  let y = (h - total) / 2;
  for (const line of list) {
    const s = line.size || size;
    ctx.font = `${line.bold === false ? 400 : 700} ${s}px ${FONT}`;
    ctx.fillStyle = line.color || fg;
    y += (s * gap) / 2;
    ctx.fillText(line.text ?? line, align === 'left' ? pad : w / 2, y);
    y += (s * gap) / 2;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function floorTexture() {
  const size = 1024;
  const tile = size / 4;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 206 + Math.round(Math.random() * 12 - 6);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(i * tile, j * tile, tile, tile);
    // 石材纹理：细碎斑点和几条淡色纹路
    for (let k = 0; k < 500; k++) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '110,120,132'},${Math.random() * 0.09})`;
      ctx.fillRect(i * tile + Math.random() * tile, j * tile + Math.random() * tile, 2, 2);
    }
    ctx.strokeStyle = 'rgba(150,160,172,0.12)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      let x = i * tile + Math.random() * tile, y = j * tile;
      ctx.moveTo(x, y);
      while (y < (j + 1) * tile) { x += Math.random() * 30 - 15; y += 20 + Math.random() * 20; ctx.lineTo(x, Math.min(y, (j + 1) * tile)); }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#b9c1ca'; ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(size, i * tile); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(HALL.x / 2, HALL.z / 2);
  tex.anisotropy = 8;
  return tex;
}

// 窗外的南宁城市天际线：天空渐变、远山、两层楼群和亮着的窗格
function skylineTexture() {
  const w = 2048;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#8ec5f0'); sky.addColorStop(0.62, '#d8ecfb'); sky.addColorStop(1, '#f6efe2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(Math.random() * w, 40 + Math.random() * 120, 90 + Math.random() * 120, 16 + Math.random() * 10, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#9cbfa8';
  ctx.beginPath(); ctx.moveTo(0, 380);
  for (let x = 0; x <= w; x += 64) ctx.lineTo(x, 330 + Math.sin(x / 210) * 28 + Math.sin(x / 67) * 8);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  const layer = (base, color, minH, maxH, windows) => {
    let x = 0;
    while (x < w) {
      const bw = 50 + Math.random() * 90;
      const bh = minH + Math.random() * (maxH - minH);
      ctx.fillStyle = color; ctx.fillRect(x, base - bh, bw, bh);
      if (windows) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let yy = base - bh + 10; yy < base - 8; yy += 14) for (let xx = x + 6; xx < x + bw - 8; xx += 12) if (Math.random() > 0.35) ctx.fillRect(xx, yy, 6, 7);
      }
      x += bw + 4 + Math.random() * 14;
    }
  };
  layer(420, '#a9b9cb', 90, 220, false);
  // 地标高楼
  ctx.fillStyle = '#7f93aa'; ctx.fillRect(1180, 90, 70, 340); ctx.fillRect(1200, 50, 30, 40); ctx.fillRect(1213, 20, 4, 30);
  layer(470, '#8597ab', 70, 190, true);
  ctx.fillStyle = '#5f8a62';
  for (let x = 0; x < w; x += 26) { ctx.beginPath(); ctx.arc(x, 490 - Math.random() * 10, 18 + Math.random() * 10, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#6c7a86'; ctx.fillRect(0, 496, w, 16);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWorld(canvas, { quality = 'low', travelers = [], rules = [], characters = null, onPrompt, onSeated, onArrive } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high', powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfd9e4');
  scene.fog = new THREE.Fog('#cfd9e4', 28, 62);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);

  // 材质按颜色复用
  const mats = new Map();
  const mat = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }));
    return mats.get(key);
  };
  const add = (geo, material, [x, y, z] = [0, 0, 0], parent = scene, shadow = true) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, color, pos, extra, parent) => add(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color, extra) : color, pos, parent);
  const sign = (lines, w, h, pos, opts = {}, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTexture(lines, opts), toneMapped: false }));
    m.position.set(...pos); m.rotation.y = rotY;
    scene.add(m);
    return m;
  };

  // —— 灯光 ——
  // 环境光照让金属、玻璃和抛光地面有反射，开销只在初始化时生成一次
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envMap;
  scene.environmentIntensity = 0.4;
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7f70', 0.45));
  const sun = new THREE.DirectionalLight('#fff3df', 2.6);
  sun.position.set(10, 20, 9);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  // —— 大厅 ——
  const floor = add(new THREE.PlaneGeometry(HALL.x * 2 + 1, HALL.z * 2 + 1), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.22, metalness: 0.05 }), [0, 0, 0], scene, false);
  floor.rotation.x = -Math.PI / 2;
  const wallMat = mat('#e7e4de', { roughness: 0.9 });
  box(HALL.x * 2 + 1, 7, 0.4, wallMat, [0, 3.5, -HALL.z - 0.3]);
  box(0.4, 7, HALL.z * 2 + 1, wallMat, [-HALL.x - 0.3, 3.5, 0]);
  box(0.4, 7, HALL.z * 2 + 1, wallMat, [HALL.x + 0.3, 3.5, 0]);
  box(HALL.x - 2, 7, 0.4, wallMat, [-(HALL.x + 2) / 2 - 0.5, 3.5, HALL.z + 0.3]);
  box(HALL.x - 2, 7, 0.4, wallMat, [(HALL.x + 2) / 2 + 0.5, 3.5, HALL.z + 0.3]);
  box(5, 2.4, 0.4, wallMat, [0, 5.8, HALL.z + 0.3]);
  box(HALL.x * 2 + 1, 0.25, 0.5, '#c8102e', [0, 0.12, -HALL.z - 0.05]);
  // 落地窗：窗外是南宁天际线，每扇窗取天际线的不同片段，外加窗框和横档
  const skyline = skylineTexture();
  const frameMat = mat('#4b5563', { metalness: 0.6, roughness: 0.35 });
  const windowPane = (w, h, pos, rotY, offset) => {
    const tex = skyline.clone();
    tex.repeat.set(w / 40, 1); tex.offset.set(offset, 0);
    tex.needsUpdate = true;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    pane.position.set(...pos); pane.rotation.y = rotY;
    scene.add(pane);
    const holder = new THREE.Group();
    holder.position.set(...pos); holder.rotation.y = rotY;
    scene.add(holder);
    for (const s of [-1, 1]) box(0.12, h + 0.12, 0.12, frameMat, [s * w / 2, 0, 0.04], null, holder);
    for (const s of [-1, 1]) box(w + 0.12, 0.12, 0.12, frameMat, [0, s * h / 2, 0.04], null, holder);
    box(w, 0.06, 0.08, frameMat, [0, -h / 2 + 1.1, 0.04], null, holder);
    for (let i = 1; i < Math.round(w / 1.5); i++) box(0.06, h, 0.08, frameMat, [-w / 2 + (i * w) / Math.round(w / 1.5), 0, 0.04], null, holder);
  };
  [-8, -2, 4, 10].forEach((z, i) => windowPane(4.4, 3.6, [HALL.x + 0.09, 2.6, z], -Math.PI / 2, i * 0.11));
  [-13, 13].forEach((x, i) => windowPane(6, 3.6, [x, 2.6, -HALL.z - 0.09], 0, 0.5 + i * 0.25));
  // 吊顶、灯带（自发光）与踢脚线
  const ceiling = add(new THREE.PlaneGeometry(HALL.x * 2 + 1, HALL.z * 2 + 1), mat('#f4f5f7', { roughness: 0.95 }), [0, 7, 0], scene, false);
  ceiling.rotation.x = Math.PI / 2;
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6e6', emissiveIntensity: 1.6 });
  for (const x of [-10, -3.4, 3.4, 10]) for (const z of [-9, -3, 3, 9]) add(new THREE.BoxGeometry(3.6, 0.05, 0.3), lamp, [x, 6.96, z], scene, false);
  // 立柱：红色基座 + 浅色柱身 + 金色腰线
  for (const [x, z] of COLUMNS) {
    add(new RoundedBoxGeometry(0.8, 7, 0.8, 3, 0.08), mat('#dfe2e6', { roughness: 0.6 }), [x, 3.5, z]);
    add(new RoundedBoxGeometry(0.9, 0.5, 0.9, 3, 0.06), mat('#a80e26', { roughness: 0.4 }), [x, 0.25, z]);
    box(0.84, 0.06, 0.84, '#d4a73c', [x, 2.4, z], { metalness: 0.8, roughness: 0.3 });
  }

  sign([{ text: '中国（广西）—东盟 AI 合规审查站', size: 82 }, { text: 'CHINA (GUANGXI) – ASEAN  AI COMPLIANCE CHECKPOINT', size: 34, bold: false, color: '#f6d98b' }],
    15, 2.1, [0, 5.3, -HALL.z - 0.08], { w: 2048, h: 288, bg: '#a80e26' });
  sign([{ text: '今日生效 · 案头法规', size: 60, color: '#f6d98b' }, ...rules.map(r => ({ text: '· ' + r, size: 38, bold: false }))],
    6.4, 4.2, [-HALL.x - 0.08, 3, -6], { w: 1024, h: 680, bg: '#1d2b44', align: 'left', pad: 56, gap: 1.6 }, Math.PI / 2);
  sign([{ text: '统筹发展和安全', size: 70, color: '#f6d98b' }, { text: '以良法促进发展 · 保障善治', size: 40, bold: false }],
    5, 1.5, [HALL.x + 0.08, 4.9, -6], { w: 1024, h: 300, bg: '#1d2b44' }, -Math.PI / 2);

  // —— 审查亭 ——
  const deskTop = mat('#e8eaee', { roughness: 0.4 });
  const navy = mat('#1e3a5f', { roughness: 0.55 });
  box(4.4, 1.05, 0.4, navy, [0, 0.525, 0.72]);
  add(new RoundedBoxGeometry(4.5, 0.06, 0.6, 2, 0.02), deskTop, [0, 1.08, 0.62]);
  box(4.4, 0.03, 0.02, '#d4a73c', [0, 1.03, 0.93], { metalness: 0.8, roughness: 0.3 });
  // 桌面：键盘、文件盘、印台、桌牌
  add(new RoundedBoxGeometry(0.44, 0.025, 0.15, 2, 0.008), mat('#1f2937'), [0.85, 1.125, 0.42]);
  add(new RoundedBoxGeometry(0.34, 0.04, 0.26, 2, 0.01), mat('#c7ccd3', { metalness: 0.5, roughness: 0.35 }), [-0.62, 1.13, 0.55]);
  box(0.21, 0.004, 0.29, '#fafafa', [-0.62, 1.152, 0.55]).rotation.y = 0.08;
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 20), mat('#7f1d1d', { roughness: 0.6 }), [-1.1, 1.125, 0.45]);
  // 审查印章：平时立在印台上，盖章时抬起、落到文件上并留下印痕
  const STAMP_REST = new THREE.Vector3(-1.1, 1.14, 0.45);
  const STAMP_PAPER = new THREE.Vector3(-0.62, 1.156, 0.55);
  const deskStamp = new THREE.Group();
  add(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 18), mat('#9f1239', { roughness: 0.45 }), [0, 0.015, 0], deskStamp);
  add(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 12), mat('#3f2a1d', { roughness: 0.5 }), [0, 0.07, 0], deskStamp);
  add(new THREE.SphereGeometry(0.03, 14, 10), mat('#3f2a1d', { roughness: 0.5 }), [0, 0.12, 0], deskStamp);
  deskStamp.position.copy(STAMP_REST);
  scene.add(deskStamp);
  // 圆形印痕：外圈 + 内圈 + 两行字，颜色略透明模拟印泥
  function markTexture(pass) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const color = pass ? 'rgba(21,128,61,0.88)' : 'rgba(185,28,28,0.88)';
    g.strokeStyle = color; g.fillStyle = color;
    g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.stroke();
    g.font = `700 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(pass ? '合规' : '违法', 128, 102);
    g.fillText(pass ? '放行' : '拦截', 128, 160);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const marks = { pass: null, block: null };
  let mark = null;
  let stampAnim = null;
  sign([{ text: '审查官', size: 90 }], 0.34, 0.09, [0, 1.17, 0.93], { w: 512, h: 136, bg: '#1e3a5f' });
  for (const x of [-2.2, 2.2]) {
    box(0.2, 1.05, 2.5, navy, [x, 0.525, -0.35]);
    const pane = add(new THREE.BoxGeometry(0.06, 1.4, 2.5), new THREE.MeshStandardMaterial({ color: '#d6ecff', transparent: true, opacity: 0.22, roughness: 0.05 }), [x, 1.75, -0.35], scene, false);
    pane.renderOrder = 2;
  }
  const front = add(new THREE.BoxGeometry(4.4, 1.0, 0.05), new THREE.MeshStandardMaterial({ color: '#d6ecff', transparent: true, opacity: 0.16, roughness: 0.05 }), [0, 1.95, 0.9], scene, false);
  front.renderOrder = 2;
  box(4.6, 0.14, 2.7, navy, [0, 2.52, -0.35]);
  sign([{ text: '1 号审查窗口', size: 64 }], 2.2, 0.42, [0, 2.32, 0.94], { w: 1024, h: 200, bg: '#c8102e' });
  box(0.55, 0.36, 0.05, '#111827', [0.9, 1.35, 0.55]).rotation.x = -0.15;
  box(0.08, 0.2, 0.08, '#4b5563', [0.9, 1.18, 0.58]);
  add(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 16), mat('#16834f'), [-1.75, 1.18, 0.5]);
  add(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 16), mat('#c8102e'), [-1.5, 1.18, 0.5]);
  // 座椅
  box(0.55, 0.08, 0.55, '#374151', [CHAIR.x, 0.5, CHAIR.z]);
  box(0.55, 0.6, 0.08, '#374151', [CHAIR.x, 0.82, CHAIR.z - 0.26]);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), mat('#9ca3af'), [CHAIR.x, 0.23, CHAIR.z]);

  // —— 排队栏杆与地面引导线 ——
  const post = new THREE.CylinderGeometry(0.045, 0.06, 0.95, 10);
  const chrome = mat('#c9ced6', { metalness: 0.8, roughness: 0.25 });
  for (let z = 2.7; z <= 10.9; z += 2.05) for (const x of [-0.95, 0.95]) add(post, chrome, [x, 0.475, z]);
  for (const x of [-0.95, 0.95]) box(0.03, 0.07, 8.2, '#c8102e', [x, 0.88, 6.8]);
  const lane = new THREE.MeshBasicMaterial({ color: '#e5b93c' });
  for (const x of [-1.1, 1.1]) { const l = add(new THREE.PlaneGeometry(0.08, 9.5), lane, [x, 0.005, 6.4], scene, false); l.rotation.x = -Math.PI / 2; }
  const wait = add(new THREE.PlaneGeometry(1.6, 0.1), lane, [0, 0.005, 1.35], scene, false); wait.rotation.x = -Math.PI / 2;

  // 悬挂通道指示牌（两面可读）
  for (const rot of [0, Math.PI]) {
    const s = sign([{ text: 'AI 内容 · 数据出境 专用通道', size: 64 }, { text: 'AI CONTENT & DATA EXPORT LANE', size: 30, bold: false, color: '#f6d98b' }],
      3.6, 0.7, [0, 4.4, 6.5], { w: 1536, h: 300, bg: '#1d2b44' }, rot);
    s.position.z += rot ? -0.02 : 0.02;
  }
  for (const x of [-1.6, 1.6]) add(new THREE.CylinderGeometry(0.012, 0.012, 2.6, 6), chrome, [x, 6.05, 6.5], scene, false);

  // X 光安检机：机身、通道、传送带、顶部指示灯
  box(1.2, 0.5, 4.4, '#374151', [XR.x, 0.6, XR.z]);
  box(1.25, 0.06, 4.4, '#111827', [XR.x, 0.88, XR.z]);
  box(0.14, 0.9, 2.4, '#9aa4b2', [XR.x - 0.55, 1.35, XR.z]);
  box(0.14, 0.9, 2.4, '#9aa4b2', [XR.x + 0.55, 1.35, XR.z]);
  box(1.24, 0.14, 2.4, '#9aa4b2', [XR.x, 1.83, XR.z]);
  for (const dz of [-1.18, 1.18]) box(1.0, 0.75, 0.03, '#111827', [XR.x, 1.28, XR.z + dz], { transparent: true, opacity: 0.55 });
  const xrLamp = new THREE.MeshStandardMaterial({ color: '#1e3a8a', emissive: '#38bdf8', emissiveIntensity: 0.2 });
  add(new THREE.BoxGeometry(0.5, 0.08, 0.2), xrLamp, [XR.x, 1.95, XR.z]);
  sign([{ text: '行李 X 光检查', size: 64 }], 1.1, 0.26, [XR.x - 0.63, 1.5, XR.z], { w: 1024, h: 220, bg: '#1e3a8a' }, -Math.PI / 2);

  // 放行门与复查室
  const gate = new THREE.MeshStandardMaterial({ color: '#16834f', emissive: '#22c55e', emissiveIntensity: 0.4 });
  for (const x of [6.95, 9.05]) box(0.6, 3, 0.6, '#e5e7eb', [x, 1.5, -4]);
  add(new THREE.BoxGeometry(2.7, 0.5, 0.7), gate, [8, 3.2, -4]);
  sign([{ text: '合规放行  →', size: 80 }], 2.5, 0.42, [8, 3.2, -3.64], { w: 1024, h: 180, bg: '#16834f' });
  box(6, 3.2, 10, '#e9e4dc', [-13, 1.6, 2]);
  box(0.06, 2.3, 1.4, '#7c2d12', [-9.97, 1.15, 2]);
  const alarm = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.25 });
  add(new THREE.SphereGeometry(0.16, 16, 12), alarm, [-9.9, 2.65, 2]);
  sign([{ text: '复查室 · 违法拦截', size: 72 }], 2.6, 0.46, [-9.94, 2.95, 4.1], { w: 1024, h: 180, bg: '#8f0b20' }, Math.PI / 2);

  // 绿植、长椅
  for (const [x, z] of [[-16.4, -12.4], [16.4, -12.4], [16.4, 12.4]]) {
    add(new THREE.CylinderGeometry(0.42, 0.34, 0.7, 16), mat('#b45309'), [x, 0.35, z]);
    add(new THREE.IcosahedronGeometry(0.85, 1), mat('#2f7d4f', { flatShading: true }), [x, 1.45, z]);
  }
  for (const z of [-10, -7]) {
    box(3, 0.12, 0.6, '#8b5e34', [13, 0.5, z]);
    for (const x of [11.8, 14.2]) box(0.12, 0.5, 0.5, '#4b5563', [x, 0.25, z]);
  }

  // —— 人物 ——
  const blobGeo = new THREE.CircleGeometry(0.42, 24);
  const blobMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false });
  // 骨骼角色的帽子和手持物品（世界坐标尺寸，角色面向 +z）
  function rigProps(look, inspector) {
    const holder = new THREE.Group();
    let cap = null;
    if (inspector) {
      cap = new THREE.Group();
      add(new THREE.CylinderGeometry(0.15, 0.13, 0.09, 24), mat('#14284a'), [0, 0.03, -0.01], cap);
      add(new THREE.CylinderGeometry(0.133, 0.133, 0.03, 24), mat('#c8102e'), [0, 0.005, -0.01], cap);
      box(0.2, 0.015, 0.1, '#111', [0, -0.012, 0.13], null, cap);
      box(0.05, 0.05, 0.01, '#f4c542', [0, 0.04, 0.135], { metalness: 0.6, roughness: 0.3 }, cap);
    } else if (look.cap) {
      cap = new THREE.Group();
      add(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(look.cap), [0, -0.03, -0.01], cap);
      box(0.17, 0.014, 0.12, look.cap, [0, -0.03, 0.15], null, cap);
    }
    const item = {
      poster: () => box(0.36, 0.48, 0.015, '#f8fafc', [0, 0.1, 0.03], null, holder),
      paper: () => box(0.2, 0.28, 0.01, '#fff', [0, 0.02, 0.02], null, holder),
      laptop: () => box(0.32, 0.025, 0.22, '#9ca3af', [0, 0, 0.06], { metalness: 0.5, roughness: 0.3 }, holder),
      speaker: () => add(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 14), mat('#7c3aed'), [0, 0.02, 0.03], holder),
      tablet: () => box(0.17, 0.24, 0.012, '#111827', [0, 0.04, 0.03], null, holder),
      drive: () => box(0.18, 0.05, 0.26, '#1f2937', [0, 0, 0.06], { metalness: 0.6, roughness: 0.35 }, holder),
    }[look.item];
    if (item) item();
    return { cap, item: item ? holder : null };
  }

  function person(look, { inspector = false } = {}) {
    if (characters) {
      try {
        const rig = createCharacter(characters, inspector ? { ...look, outfit: 'uniform', longSleeve: true } : look, { props: rigProps(look, inspector) });
        const blob = new THREE.Mesh(blobGeo, blobMat);
        blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; blob.userData.blob = true;
        rig.group.add(blob);
        return { group: rig.group, rig, phase: 0, holding: Boolean(look.item) };
      } catch (error) {
        console.warn('骨骼角色创建失败，改用几何体角色', error);
      }
    }
    const g = new THREE.Group();
    const skin = mat(look.skin, { roughness: 0.8 });
    const shirt = mat(look.shirt);
    const pants = mat(look.pants);
    const legs = [-0.1, 0.1].map(x => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0.9, 0); g.add(pivot);
      box(0.16, 0.82, 0.18, pants, [0, -0.41, 0], null, pivot);
      box(0.17, 0.09, 0.28, '#1f1f24', [0, -0.86, 0.04], null, pivot);
      return pivot;
    });
    const torso = add(new THREE.CapsuleGeometry(0.21, 0.36, 4, 14), shirt, [0, 1.27, 0], g);
    torso.scale.set(1, 1, 0.7);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin, [0, 1.68, 0], g);
    const head = new THREE.Group(); head.position.set(0, 1.83, 0); g.add(head);
    add(new THREE.SphereGeometry(0.135, 20, 16), skin, [0, 0, 0], head);
    for (const x of [-0.045, 0.045]) add(new THREE.SphereGeometry(0.018, 8, 6), mat('#1b1b1b'), [x, 0.02, 0.125], head, false);
    if (look.hijab) {
      const h = add(new THREE.SphereGeometry(0.155, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), mat(look.hijab), [0, 0.01, -0.012], head);
      h.rotation.x = -0.35;
      add(new THREE.CylinderGeometry(0.13, 0.2, 0.2, 16), mat(look.hijab), [0, -0.18, -0.01], head);
    } else {
      const hair = add(new THREE.SphereGeometry(0.142, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(look.hair), [0, 0.012, -0.012], head);
      hair.rotation.x = -0.4;
    }
    if (inspector) {
      add(new THREE.CylinderGeometry(0.16, 0.14, 0.1, 20), mat('#14284a'), [0, 0.13, 0], head);
      add(new THREE.CylinderGeometry(0.145, 0.145, 0.035, 20), mat('#c8102e'), [0, 0.1, 0], head);
      box(0.22, 0.02, 0.1, '#111', [0, 0.09, 0.15], null, head);
      box(0.07, 0.08, 0.02, '#f4c542', [0.09, 1.42, 0.15], { metalness: 0.6, roughness: 0.3 }, g);
      for (const x of [-0.2, 0.2]) box(0.12, 0.03, 0.14, '#f4c542', [x, 1.6, 0], { metalness: 0.6, roughness: 0.3 }, g);
    } else if (look.cap) {
      add(new THREE.SphereGeometry(0.148, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), mat(look.cap), [0, 0.02, 0], head);
      box(0.2, 0.02, 0.14, look.cap, [0, 0.06, 0.16], null, head);
    }
    const arms = [-0.28, 0.28].map(x => {
      const pivot = new THREE.Group(); pivot.position.set(x, 1.56, 0); g.add(pivot);
      box(0.11, 0.56, 0.12, shirt, [0, -0.28, 0], null, pivot);
      add(new THREE.SphereGeometry(0.055, 10, 8), skin, [0, -0.6, 0], pivot);
      return pivot;
    });
    const held = {
      poster: () => box(0.42, 0.56, 0.02, '#f8fafc', [0, -0.52, 0.12], null, arms[1]),
      paper: () => box(0.22, 0.3, 0.012, '#fff', [0, -0.6, 0.1], null, arms[1]),
      laptop: () => box(0.34, 0.03, 0.24, '#9ca3af', [0, -0.6, 0.12], { metalness: 0.5, roughness: 0.3 }, arms[1]),
      speaker: () => add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), mat('#7c3aed'), [0, -0.62, 0.08], arms[1]),
      tablet: () => box(0.18, 0.26, 0.015, '#111827', [0, -0.58, 0.1], null, arms[1]),
      drive: () => box(0.2, 0.06, 0.28, '#1f2937', [0, -0.6, 0.1], { metalness: 0.6, roughness: 0.35 }, arms[1]),
    }[look.item];
    if (held) held();
    if (look.item) arms[1].rotation.x = -0.55;
    const blob = new THREE.Mesh(blobGeo, blobMat);
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; blob.userData.blob = true;
    g.add(blob);
    g.scale.setScalar(0.94);
    return { group: g, legs, arms, torso, phase: Math.random() * 6, holding: Boolean(look.item) };
  }

  function animate(p, speed, dt, t) {
    if (p.rig) { p.rig.update(speed, dt); return; }
    p.phase += dt * speed * 4.2;
    const swing = Math.min(1, speed / 2) * 0.65;
    const k = 1 - Math.exp(-dt * 12);
    const legA = Math.sin(p.phase) * swing;
    p.legs[0].rotation.x += (legA - p.legs[0].rotation.x) * k;
    p.legs[1].rotation.x += (-legA - p.legs[1].rotation.x) * k;
    p.arms[0].rotation.x += (-legA * 0.8 - p.arms[0].rotation.x) * k;
    if (!p.holding && !p.stamping) p.arms[1].rotation.x += (legA * 0.8 - p.arms[1].rotation.x) * k;
    p.torso.scale.y = 1 + Math.sin(t * 2 + p.phase) * 0.012;
  }

  // 玩家（审查官）
  const player = person({ skin: '#e2b48c', shirt: '#1d3557', pants: '#14213d', hair: '#151515' }, { inspector: true });
  player.group.position.set(-4, 0, -7);
  scene.add(player.group);

  // 旅客
  const npcs = travelers.map((t, i) => {
    const p = person(t.look);
    p.id = t.id;
    p.state = 'queue';
    p.path = [];
    p.slot = i;
    const spot = queueSpot(i);
    p.group.position.copy(spot);
    p.group.rotation.y = Math.PI;
    scene.add(p.group);
    return p;
  });

  // —— 状态与输入 ——
  const keys = new Set();
  const view = { yaw: -2.62, pitch: 0.4, dist: 6.5 };
  let seated = false;
  let paused = false;
  let visible = true;
  let current = null;
  let prompt = '';
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  const camTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const setPrompt = text => { if (text !== prompt) { prompt = text; onPrompt?.(text); } };
  let sfx = null;
  try { sfx = createSfx(); } catch { sfx = null; }

  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
  function onKeyDown(e) {
    if (typing(e) || paused) return;
    sfx?.resume();
    if (e.code === 'KeyE' && !e.repeat) interact();
    keys.add(e.code);
  }
  const onKeyUp = e => keys.delete(e.code);
  const onBlur = () => keys.clear();
  let drag = null;
  function onPointerDown(e) { sfx?.resume(); drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); }
  function onPointerMove(e) {
    if (!drag || seated) return;
    view.yaw -= (e.clientX - drag.x) * 0.006;
    view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag.y) * 0.004, 0.12, 1.2);
    drag = { x: e.clientX, y: e.clientY };
  }
  const onPointerUp = () => { drag = null; };
  function onWheel(e) {
    if (seated) return;
    e.preventDefault();
    view.dist = THREE.MathUtils.clamp(view.dist + e.deltaY * 0.004, 3, 11);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function interact() {
    if (seated) { if (!current && !npcs.some(n => n.state === 'toCounter')) setSeated(false); return; }
    if (player.group.position.distanceTo(CHAIR) < 1.7) setSeated(true);
  }
  function setSeated(value) {
    seated = value;
    keys.clear();
    if (value) {
      player.group.position.copy(CHAIR);
      player.group.rotation.y = 0;
      if (player.rig) {
        Object.assign(player.rig.pose, { seated: true, desk: true });
        player.group.position.y = -0.36;
        player.group.position.z = CHAIR.z + 0.12;
      } else {
        player.legs.forEach(l => { l.rotation.x = -1.45; });
        player.group.position.y = -0.38;
      }
      callNext();
    } else {
      player.group.position.set(0, 0, -2.2);
      if (player.rig) Object.assign(player.rig.pose, { seated: false, desk: false, stamp: 0 });
      else player.legs.forEach(l => { l.rotation.x = 0; });
    }
    onSeated?.(value);
  }

  function callNext() {
    if (!seated || current || npcs.some(n => n.state === 'toCounter')) return;
    const next = npcs.find(n => n.state === 'queue');
    if (!next) return;
    next.state = 'toCounter';
    next.path = [COUNTER_SPOT.clone()];
    sfx?.call();
    npcs.filter(n => n.state === 'queue').forEach((n, i) => { n.path = [queueSpot(i)]; });
  }

  function walk(p, dt, t, speed = 1.5) {
    const target = p.path[0];
    if (!target) { animate(p, 0, dt, t); return true; }
    const pos = p.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) { p.path.shift(); return !p.path.length; }
    const step = Math.min(d, speed * dt);
    pos.x += (dx / d) * step; pos.z += (dz / d) * step;
    turn(p.group, Math.atan2(dx, dz), dt);
    animate(p, speed, dt, t);
    return false;
  }
  function turn(obj, angle, dt) {
    let diff = angle - obj.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    obj.rotation.y += diff * (1 - Math.exp(-dt * 10));
  }
  const blocked = (x, z, r = 0.32) => Math.abs(x) > HALL.x - r || Math.abs(z) > HALL.z - r
    || BLOCKS.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);

  let flash = null;
  // 行李过机：箱子从入口滑到出口，期间指示灯亮起，结束后回调
  let bag = null;
  function moveBag(dt) {
    if (!bag) return;
    if (bag.t >= bag.dur && bag.t < bag.dur + 0.7) {
      // 过机后从出口经玻璃下方的递物口滑到审查台上
      bag.t += dt;
      const k = Math.min(1, (bag.t - bag.dur) / 0.7);
      bag.mesh.position.set(
        THREE.MathUtils.lerp(XR.x, 1.45, k),
        THREE.MathUtils.lerp(1.1, 1.29, k) + Math.sin(k * Math.PI) * 0.22,
        THREE.MathUtils.lerp(XR.z - 1.7, 0.62, k),
      );
      return;
    }
    if (bag.t < bag.dur) {
      bag.t += dt;
      const k = Math.min(1, bag.t / bag.dur);
      bag.mesh.position.z = XR.z + 1.9 - 3.6 * k;
      xrLamp.emissiveIntensity = 0.2 + (bag.mesh.position.z < XR.z + 1.2 && bag.mesh.position.z > XR.z - 1.2 ? 1.6 : 0);
      if (k >= 1) { xrLamp.emissiveIntensity = 0.2; const done = bag.done; bag.done = null; done?.(); }
    }
  }
  function clearBag() {
    if (!bag) return;
    if (bag.done) sfx?.beltStop();
    scene.remove(bag.mesh);
    bag = null;
  }
  function update(dt, t) {
    // 玩家移动
    if (!seated) {
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      let speed = 0;
      if (f || s) {
        const fx = -Math.sin(view.yaw); const fz = -Math.cos(view.yaw);
        let mx = fx * f + Math.cos(view.yaw) * s;
        let mz = fz * f - Math.sin(view.yaw) * s;
        const len = Math.hypot(mx, mz); mx /= len; mz /= len;
        speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.2 : 3.6;
        const pos = player.group.position;
        const nx = pos.x + mx * speed * dt;
        const nz = pos.z + mz * speed * dt;
        if (!blocked(nx, pos.z)) pos.x = nx;
        if (!blocked(pos.x, nz)) pos.z = nz;
        turn(player.group, Math.atan2(mx, mz), dt);
      }
      animate(player, speed, dt, t);
      const near = player.group.position.distanceTo(CHAIR) < 1.7;
      setPrompt(near ? '按 E 坐进审查窗口，开始值班' : player.group.position.distanceTo(CHAIR) < 6 ? '走进审查亭（从亭子后方进入）' : '');
    } else {
      setPrompt(current ? '' : npcs.some(n => n.state === 'queue' || n.state === 'toCounter') ? '旅客正在走向窗口……' : '今天的旅客已全部审查完毕');
      if (player.rig) {
        if (player.stamping) player.stamping = Math.max(0, player.stamping - dt);
        player.rig.pose.stamp = Math.sin((player.stamping / 0.6) * Math.PI);
        animate(player, 0, dt, t);
      } else if (player.stamping) {
        player.stamping -= dt;
        const k = Math.max(0, player.stamping) / 0.6;
        player.arms[1].rotation.x = -Math.sin(k * Math.PI) * 1.4 - 0.5;
        if (player.stamping <= 0) player.stamping = 0;
      } else {
        player.arms[1].rotation.x += (-0.6 - player.arms[1].rotation.x) * 0.1;
        player.arms[0].rotation.x += (-0.6 - player.arms[0].rotation.x) * 0.1;
      }
    }

    // 旅客
    for (const n of npcs) {
      if (n.state === 'gone') continue;
      if (n.state === 'queue') {
        if (walk(n, dt, t, 1.3)) turn(n.group, Math.PI, dt);
      } else if (n.state === 'toCounter') {
        if (walk(n, dt, t, 1.4)) {
          n.state = 'atCounter';
          current = n;
          onArrive?.(n.id);
        }
      } else if (n.state === 'atCounter') {
        animate(n, 0, dt, t);
        turn(n.group, Math.PI, dt);
      } else if (n.state === 'reacting') {
        n.react -= dt;
        if (n.rig) n.rig.pose[n.verdict === 'pass' ? 'nod' : 'shake'] = Math.max(0, n.react / 1.1);
        animate(n, 0, dt, t);
        if (n.react <= 0) n.state = 'leaving';
      } else if (n.state === 'leaving' && walk(n, dt, t, n.verdict === 'pass' ? 1.7 : 1.2)) {
        n.state = 'gone';
        scene.remove(n.group);
      }
    }

    moveBag(dt);
    if (stampAnim) {
      stampAnim.t += dt;
      const k = Math.min(1, stampAnim.t / 0.9);
      // 0~0.4 抬起移到文件上方，0.4~0.55 落下，0.55~0.7 抬起，0.7~1 回到印台
      const from = k < 0.7 ? STAMP_REST : STAMP_PAPER;
      const to = k < 0.7 ? STAMP_PAPER : STAMP_REST;
      const m = k < 0.4 ? k / 0.4 : k < 0.7 ? 1 : (k - 0.7) / 0.3;
      deskStamp.position.lerpVectors(from, to, THREE.MathUtils.smoothstep(m, 0, 1));
      const lift = k < 0.4 ? Math.sin(m * Math.PI / 2) * 0.12 : k < 0.55 ? 0.12 * (1 - (k - 0.4) / 0.15) : k < 0.7 ? 0.12 * ((k - 0.55) / 0.15) : Math.sin((1 - m) * Math.PI / 2) * 0.12;
      deskStamp.position.y += lift;
      if (!stampAnim.pressed && k >= 0.55) {
        stampAnim.pressed = true;
        sfx?.stamp();
        const pass = stampAnim.verdict !== 'block';
        const key = pass ? 'pass' : 'block';
        marks[key] ??= new THREE.MeshBasicMaterial({ map: markTexture(pass), transparent: true, depthWrite: false });
        if (mark) scene.remove(mark);
        mark = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), marks[key]);
        mark.rotation.set(-Math.PI / 2, 0, Math.PI + 0.25 - Math.random() * 0.5);
        mark.position.set(STAMP_PAPER.x, STAMP_PAPER.y + 0.001, STAMP_PAPER.z);
        scene.add(mark);
      }
      if (k >= 1) { deskStamp.position.copy(STAMP_REST); stampAnim = null; }
    }
    if (flash) {
      flash.t -= dt;
      flash.mat.emissiveIntensity = flash.base + Math.max(0, flash.t) * 2.5 * (0.5 + 0.5 * Math.sin(t * 18));
      if (flash.t <= 0) { flash.mat.emissiveIntensity = flash.base; flash = null; }
    }

    // 相机
    if (seated) {
      // 宽屏时面板在右侧，旅客取景在左半边；竖屏时面板在下方，旅客取景在上半部
      if (camera.aspect < 1) { camPos.set(0.3, 2.3, -2.7); camTarget.set(0, 0.7, 1.8); }
      else { camPos.set(-0.1, 2.25, -2.45); camTarget.set(-0.6, 1.3, 1.8); }
    } else {
      const p = player.group.position;
      camTarget.set(p.x, 1.45, p.z);
      camPos.set(
        p.x + Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist,
        1.45 + Math.sin(view.pitch) * view.dist,
        p.z + Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist,
      );
      camPos.x = THREE.MathUtils.clamp(camPos.x, -HALL.x + 0.3, HALL.x - 0.3);
      camPos.z = THREE.MathUtils.clamp(camPos.z, -HALL.z + 0.3, HALL.z - 0.3);
      camPos.y = Math.min(camPos.y, 6.3);
    }
    const k = 1 - Math.exp(-dt * 6);
    camera.position.lerp(camPos, k);
    look.lerp(camTarget, k);
    camera.lookAt(look);
  }
  const look = new THREE.Vector3(-4, 1.45, -7);
  camera.position.set(-8, 5, -13);

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    if (!visible || document.hidden) return;
    update(dt, elapsed);
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);
  const io = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; });
  io.observe(canvas);

  function setQuality(q) {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'high' ? 1.75 : 1));
    sun.castShadow = q === 'high';
    for (const obj of [player, ...npcs]) obj.group.traverse(m => { if (m.userData.blob) m.visible = q !== 'high'; else m.castShadow = q === 'high' && m.isMesh; });
    resize();
  }
  setQuality(quality);
  resize();
  frame();

  return {
    seat: () => { if (!seated) setSeated(true); },
    stamp: (verdict) => { player.stamping = 0.6; stampAnim = { t: 0, verdict, pressed: false }; sfx?.resume(); },
    // 当前旅客的行李过机，done 在箱子到达出口时调用
    scanBag(color, done) {
      clearBag();
      const mesh = new THREE.Group();
      box(0.62, 0.36, 0.44, color, [0, 0, 0], { roughness: 0.5 }, mesh).rotation.y = Math.PI / 2;
      box(0.06, 0.08, 0.24, '#111', [0, 0.22, 0], null, mesh);
      mesh.position.set(XR.x, 1.1, XR.z + 1.9);
      scene.add(mesh);
      sfx?.beltStart();
      bag = { mesh, t: 0, dur: reducedMotion ? 0.01 : 2.4, done: () => { sfx?.beltStop(); done?.(); } };
    },
    // 当前旅客离开：pass 走放行门，block 去复查室
    dismiss(verdict) {
      if (!current) return;
      const n = current;
      current = null;
      n.state = 'reacting';
      n.verdict = verdict;
      n.react = reducedMotion ? 0 : 1.1;
      clearBag();
      sfx?.[verdict === 'pass' ? 'pass' : 'block']();
      if (mark) { scene.remove(mark); mark.geometry.dispose(); mark = null; }
      n.path = (verdict === 'pass' ? PASS_ROUTE : REVIEW_ROUTE).map(([x, z]) => new THREE.Vector3(x, 0, z));
      flash = verdict === 'pass' ? { mat: gate, base: 0.4, t: 1.4 } : { mat: alarm, base: 0.25, t: 1.4 };
      // 等前一位旅客点头 / 摇头后离开窗口，再叫下一位
      setTimeout(callNext, reducedMotion ? 300 : 1700);
    },
    setPaused(value) { paused = value; if (value) keys.clear(); sfx?.setPaused(value); },
    setSound: on => sfx?.setEnabled(on),
    setQuality,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse(obj => {
        obj.geometry?.dispose();
        for (const m of [].concat(obj.material || [])) { m.map?.dispose(); m.dispose(); }
      });
      envMap.dispose();
      sfx?.dispose();
      clearBag();
      renderer.dispose();
    },
  };
}
