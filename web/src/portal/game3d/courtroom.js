// 模拟法庭 3D 场景：固定机位，不做走动。审判席、原被告席、证人席、旁听的评议团和证据屏。
// 墙面用天平图案和法治标语，不使用国徽（国徽的使用场合由法律规定，教学游戏不宜使用）。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCharacter } from './characters.js';
import { createSfx } from './sfx.js';

const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const SERIF = '"Songti SC", STZhongsong, "Noto Serif SC", SimSun, serif';
const FACE = { left: Math.PI / 2, right: -Math.PI / 2, judge: Math.PI };
const SEAT_DROP = 0.36; // 坐姿时人物整体下移
const JUDGE_LOOK = { skin: '#e2b792', shirt: '#17181d', pants: '#17181d', hair: '#191614', outfit: 'suit', tie: '#c8102e' };
const GALLERY = [
  { skin: '#e0b48f', shirt: '#3b82b8', hair: '#1d1a18' },
  { skin: '#d7a47a', shirt: '#d98324', hair: '#2a1c12', hairStyle: 'long' },
  { skin: '#e8c19c', shirt: '#4d7c5b', hair: '#111', glasses: true },
  { skin: '#c9946b', shirt: '#8a5a9e', hair: '#3b3b3b' },
  { skin: '#e6bc96', shirt: '#c65a6e', hair: '#20150f', hairStyle: 'long' },
  { skin: '#d9a97c', shirt: '#5b6b85', hair: '#15110f' },
];
// 机位：相机位置与注视点
const SHOTS = {
  wide: [[0, 4.1, 8.6], [0, 1.2, -2.5]],
  judge: [[0, 3.25, -8.1], [0, 0.7, 1.4]],
  plaintiff: [[-0.7, 1.75, -0.7], [-3.75, 1.1, -1.5]],
  defendant: [[0.7, 1.75, -0.7], [3.75, 1.1, -1.5]],
  witness: [[0.75, 1.9, -2.2], [0, 1.3, 1.1]],
  screen: [[4.5, 2.6, -5.5], [5.22, 2.72, -8.6]],
  bench: [[0.4, 2.3, -2.4], [0, 1.85, -6.4]],
  gallery: [[-0.2, 2.3, 1.7], [-2.45, 0.85, 5.1]],
};

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const textTexture = (text, { w = 512, h = 128, bg = '#7a1420', fg = '#f6e3b4', size = 64, font = FONT } = {}) =>
  canvasTexture(w, h, ctx => {
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${size}px ${font}`;
    ctx.fillText(text, w / 2, h / 2);
  });

function woodTexture(base, planks, repeatX, repeatY) {
  const tex = canvasTexture(1024, 1024, (ctx, w, h) => {
    const c = new THREE.Color(base);
    for (let i = 0; i < planks; i++) {
      const ph = h / planks;
      const k = 0.93 + Math.random() * 0.14;
      ctx.fillStyle = `rgb(${[c.r, c.g, c.b].map(v => Math.min(255, Math.round(v ** (1 / 2.2) * 255 * k))).join(',')})`;
      ctx.fillRect(0, i * ph, w, ph);
      for (let n = 0; n < 26; n++) {
        ctx.strokeStyle = `rgba(40,20,8,${0.03 + Math.random() * 0.06})`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        const y = i * ph + Math.random() * ph;
        ctx.beginPath(); ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + Math.random() * 8 - 4, w * 0.7, y + Math.random() * 8 - 4, w, y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30,14,6,.4)'; ctx.fillRect(0, i * ph, w, 2);
      const joint = Math.random() * w;
      ctx.fillRect(joint, i * ph, 2, ph);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

// 天平图案
const scaleTexture = () => canvasTexture(512, 512, ctx => {
  ctx.fillStyle = '#e7c878'; ctx.strokeStyle = '#e7c878'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(256, 256, 232, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(256, 110); ctx.lineTo(256, 380); ctx.moveTo(130, 170); ctx.lineTo(382, 170); ctx.stroke();
  ctx.fillRect(186, 376, 140, 20);
  ctx.beginPath(); ctx.arc(256, 108, 16, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 6;
  for (const x of [130, 382]) {
    ctx.beginPath(); ctx.moveTo(x, 170); ctx.lineTo(x - 50, 284); ctx.moveTo(x, 170); ctx.lineTo(x + 50, 284); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, 284, 56, 0, Math.PI); ctx.fill();
  }
});

// 证据屏画面：标题、图标与说明
const evidenceTexture = ev => canvasTexture(1024, 600, (ctx, w, h) => {
  ctx.fillStyle = '#0f1d33'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 0, w, 84);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#fff'; ctx.font = `700 40px ${FONT}`;
  ctx.fillText(ev ? '证据出示' : '人机共审 · 模拟法庭', 36, 44);
  ctx.textAlign = 'center';
  if (!ev) {
    ctx.fillStyle = '#e7c878'; ctx.font = `700 58px ${SERIF}`;
    ctx.fillText('教学案例，人物与公司均为虚构', w / 2, 340);
    return;
  }
  ctx.font = `150px ${FONT}`; ctx.fillText(ev.icon, w / 2, 230);
  ctx.font = `700 60px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(ev.name, w / 2, 400);
  ctx.font = `34px ${FONT}`; ctx.fillStyle = '#b9c8e0'; ctx.fillText(ev.by, w / 2, 490);
});

export function createCourtroom(canvas, { quality = 'low', characters = null, people } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#241a16');
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);

  const mats = new Map();
  const mat = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra }));
    return mats.get(key);
  };
  const add = (geo, material, [x, y, z], parent = scene) => {
    const mesh = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, material, pos, parent) => add(new THREE.BoxGeometry(w, h, d), material, pos, parent);
  const rounded = (w, h, d, material, pos, parent) => add(new RoundedBoxGeometry(w, h, d, 3, 0.035), material, pos, parent);
  const plate = (map, w, h, pos, { rotY = 0, transparent = false, parent = scene } = {}) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false }));
    mesh.position.set(...pos); mesh.rotation.y = rotY;
    parent.add(mesh);
    return mesh;
  };

  // —— 灯光 ——
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envMap;
  scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight('#fff6e8', '#5b4030', 0.6));
  const sun = new THREE.DirectionalLight('#fff0d8', 2.1);
  sun.position.set(4.5, 9, 6);
  sun.target.position.set(0, 0, -2);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 26 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // —— 房间 ——
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture('#7b4426', 6, 1, 1), roughness: 0.45 });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTexture('#54301c', 5, 1, 1), roughness: 0.42 });
  const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture('#a8764a', 10, 3, 3), roughness: 0.35 });
  const wall = mat('#e9e2d4', { roughness: 0.95 });
  const gold = mat('#c9a24f', { metalness: 0.75, roughness: 0.3 });
  add(new THREE.PlaneGeometry(17, 18), floorMat, [0, 0, 0]).rotation.x = -Math.PI / 2;
  box(17, 6, 0.2, wall, [0, 3, -8.85]);
  box(17, 6, 0.2, wall, [0, 3, 9.0]);
  for (const s of [-1, 1]) {
    box(0.2, 6, 18, wall, [s * 8.5, 3, 0]);
    box(0.1, 1.3, 17.6, wood, [s * 8.36, 0.65, 0]);
    box(0.12, 0.06, 17.6, gold, [s * 8.34, 1.32, 0]);
    // 侧窗：柔和天光
    for (const z of [-4.5, -0.5, 3.5]) {
      box(0.06, 2.5, 1.9, mat('#8a6a48'), [s * 8.37, 3.2, z]);
      const glass = plate(canvasTexture(64, 128, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#a9d2f2'); g.addColorStop(0.7, '#e6f3fb'); g.addColorStop(1, '#cfe0c8');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }), 1.7, 2.3, [s * 8.32, 3.2, z], { rotY: -s * Math.PI / 2 });
      glass.receiveShadow = false;
      box(0.05, 2.3, 0.06, mat('#8a6a48'), [s * 8.3, 3.2, z]);
    }
  }
  const ceiling = add(new THREE.PlaneGeometry(17, 18), mat('#f3eee4', { roughness: 1 }), [0, 6, 0]);
  ceiling.rotation.x = Math.PI / 2; ceiling.castShadow = false;
  const lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff2da', emissiveIntensity: 1.5 });
  for (const x of [-4.2, 0, 4.2]) for (const z of [-5, 0, 5]) box(1.8, 0.05, 0.35, lamp, [x, 5.96, z]).castShadow = false;

  // 审判区背景墙
  box(7, 4.9, 0.14, wood, [0, 2.45, -8.7]);
  for (const s of [-1, 1]) box(0.08, 4.9, 0.18, gold, [s * 3.5, 2.45, -8.68]);
  plate(scaleTexture(), 1.25, 1.25, [0, 4.0, -8.6], { transparent: true });
  plate(textTexture('以事实为根据　以法律为准绳', { w: 1024, h: 128, bg: null, fg: '#f0d58c', size: 60, font: SERIF }), 5, 0.62, [0, 3.02, -8.6], { transparent: true });

  // 证据屏
  const screens = [-4.5, 4.5].map(x => {
    box(1.9, 1.2, 0.1, mat('#15181f', { roughness: 0.3 }), [x * 1.16, 2.75, -8.68]);
    return plate(evidenceTexture(null), 1.8, 1.06, [x * 1.16, 2.75, -8.62]);
  });

  // 审判席：高出地面的台子
  const STAGE = 0.45;
  box(8.4, STAGE, 3.4, darkWood, [0, STAGE / 2, -7.0]);
  box(8.4, 0.04, 0.12, gold, [0, STAGE, -5.34]);
  box(3.0, STAGE / 2, 0.45, darkWood, [0, STAGE / 4, -5.1]);
  const bench = new THREE.Group();
  bench.position.set(0, STAGE, -5.95);
  scene.add(bench);
  box(4.4, 1.0, 0.12, wood, [0, 0.5, 0.36], bench);
  for (const s of [-1, 1]) box(0.12, 1.0, 0.8, wood, [s * 2.15, 0.5, 0], bench);
  rounded(4.6, 0.09, 0.95, darkWood, [0, 1.04, 0], bench);
  box(4.4, 0.05, 0.03, gold, [0, 0.9, 0.44], bench);
  // 桌牌挂在审判台正面，不挡住法官
  plate(textTexture('主审法官', { w: 512, h: 140, size: 80 }), 0.95, 0.26, [0, 0.6, 0.426], { parent: bench });
  // 案卷
  for (let i = 0; i < 3; i++) box(0.32, 0.035, 0.42, mat(['#8b1e2d', '#1f3a6b', '#b98b3c'][i]), [-1.25 + i * 0.015, 1.105 + i * 0.037, 0.02], bench).rotation.y = i * 0.06;
  box(0.34, 0.01, 0.44, mat('#faf7ef'), [-0.05, 1.09, -0.08], bench);
  // 高背椅
  const chair = (x, y, z, rotY, high = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    scene.add(g);
    rounded(0.54, 0.09, 0.52, mat('#3d1a1c', { roughness: 0.75 }), [0, 0.46, 0], g);
    rounded(0.54, high ? 1.05 : 0.6, 0.08, mat('#3d1a1c', { roughness: 0.75 }), [0, high ? 1.02 : 0.8, -0.29], g);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.05, 0.42, 0.05, darkWood, [a * 0.22, 0.21, b * 0.2], g);
  };
  chair(0, STAGE + 0.24, -6.85, 0, true); // 审判台较高，椅子垫高，才能看见法官

  // 法槌
  const gavelBase = add(new THREE.CylinderGeometry(0.1, 0.11, 0.035, 24), darkWood, [0.72, 1.105, 0.05], bench);
  const gavel = new THREE.Group();
  gavel.position.set(0.98, 1.16, 0.05);
  bench.add(gavel);
  const handle = add(new THREE.CylinderGeometry(0.014, 0.018, 0.3, 12), wood, [-0.12, 0.02, 0], gavel);
  handle.rotation.z = Math.PI / 2;
  const head = add(new THREE.CylinderGeometry(0.045, 0.045, 0.15, 20), wood, [-0.27, 0.02, 0], gavel);
  head.rotation.z = 0;
  for (const y of [-0.04, 0.08]) add(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 20), gold, [-0.27, y, 0], gavel);
  gavelBase.receiveShadow = true;

  // 原告席、被告席：相对而坐
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 2.95, 0, -1.5);
    scene.add(g);
    rounded(0.75, 0.07, 2.3, darkWood, [0, 0.77, 0], g);
    box(0.08, 0.74, 2.2, wood, [-s * 0.3, 0.37, 0], g);
    for (const z of [-1.08, 1.08]) box(0.66, 0.74, 0.07, wood, [0, 0.37, z], g);
    box(0.28, 0.015, 0.36, mat('#faf7ef'), [s * 0.1, 0.815, 0.35], g);
    const label = textTexture(s < 0 ? '原 告' : '被 告', { w: 320, h: 140, size: 84 });
    plate(label, 0.42, 0.18, [-s * 0.345, 0.9, -0.5], { rotY: -s * Math.PI / 2, parent: g });
    box(0.03, 0.2, 0.44, darkWood, [-s * 0.32, 0.9, -0.5], g);
    chair(s * 3.75, 0, -1.5, -s * Math.PI / 2);
  }

  // 证人席
  box(1.1, 0.12, 0.9, darkWood, [0, 0.06, 1.15]);
  box(1.0, 0.95, 0.08, wood, [0, 0.55, 0.74]);
  for (const s of [-1, 1]) box(0.07, 0.95, 0.5, wood, [s * 0.5, 0.55, 0.96]);
  rounded(1.1, 0.06, 0.26, darkWood, [0, 1.05, 0.74]);
  plate(textTexture('证 人', { w: 320, h: 140, size: 84 }), 0.4, 0.17, [0, 0.8, 0.69], { rotY: Math.PI });

  // 旁听区围栏和座椅
  for (const s of [-1, 1]) {
    box(3.2, 0.07, 0.1, darkWood, [s * 2.5, 0.92, 3.35]);
    for (let i = 0; i <= 8; i++) box(0.05, 0.88, 0.05, wood, [s * (0.95 + i * 0.39), 0.45, 3.35]);
  }
  plate(textTexture('公众评议团', { w: 512, h: 120, size: 72 }), 1.0, 0.24, [2.5, 0.6, 3.28], { rotY: Math.PI });
  plate(textTexture('公众评议团', { w: 512, h: 120, size: 72 }), 1.0, 0.24, [-2.5, 0.6, 3.28], { rotY: Math.PI });
  const seats = [[-3.1, 4.6], [-1.7, 4.6], [1.7, 4.6], [3.1, 4.6], [-2.4, 6.0], [2.4, 6.0]];
  seats.forEach(([x, z]) => chair(x, 0, z, Math.PI));

  // —— 人物 ——
  function person(look, [x, y, z], rotY, seated) {
    const p = { pose: {}, speaking: false, t: Math.random() * 6 };
    const rig = characters && (() => { try { return createCharacter(characters, look); } catch { return null; } })();
    if (rig) {
      p.rig = rig; p.group = rig.group; p.pose = rig.pose;
      Object.assign(rig.pose, { seated, desk: seated && look.desk, hold: false });
    } else {
      p.group = new THREE.Group();
      add(new THREE.CapsuleGeometry(0.2, 0.55, 6, 14), look.shirt || '#4b5563', [0, seated ? 1.12 : 1.15, 0], p.group);
      add(new THREE.SphereGeometry(0.14, 20, 16), look.skin || '#e0b48f', [0, 1.68, 0], p.group);
      add(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), look.hair || '#1a1a1a', [0, 1.7, -0.01], p.group);
      if (!seated) add(new THREE.CapsuleGeometry(0.15, 0.5, 4, 10), look.pants || '#2b2f3a', [0, 0.5, 0], p.group);
    }
    p.group.position.set(x, y - (seated ? SEAT_DROP : 0), z);
    p.group.rotation.y = rotY;
    scene.add(p.group);
    return p;
  }
  const cast = {
    judge: person({ ...JUDGE_LOOK, desk: true }, [0, STAGE + 0.24, -6.72], 0, true),
    plaintiff: person({ ...people.plaintiff.look, desk: true }, [-3.62, 0, -1.5], FACE.left, true),
    defendant: person({ ...people.defendant.look, desk: true }, [3.62, 0, -1.5], FACE.right, true),
    witness: person(people.witness.look, [0, 0.12, 1.2], FACE.judge, false),
  };
  const audience = seats.map(([x, z], i) => person(GALLERY[i], [x, 0, z - 0.12], Math.PI, true));
  const everyone = [...Object.values(cast), ...audience];

  // —— 镜头 ——
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3(...SHOTS.wide[0]);
  const goalLook = new THREE.Vector3(...SHOTS.wide[1]);
  camPos.copy(goalPos); camLook.copy(goalLook);
  let inset = 0;
  let current = 'wide';
  function shot(name, instant = false) {
    if (!SHOTS[name]) return;
    current = name;
    cast.judge.group.visible = name !== 'judge'; // 法官视角是第一人称，不显示自己
    goalPos.set(...SHOTS[name][0]); goalLook.set(...SHOTS[name][1]);
    // 左右两侧切换时直接剪切，避免镜头穿过人物和墙
    if (instant || reducedMotion || goalPos.distanceTo(camPos) > 4.5) { camPos.copy(goalPos); camLook.copy(goalLook); }
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 画面右侧被面板盖住时，把主体移到剩余区域中央；窄画面放大视角，保证主体完整
    const free = Math.max(0.3, (w - inset) / w);
    camera.fov = THREE.MathUtils.clamp(48 / Math.min(1, (w * free) / h / 1.25), 48, 68);
    if (inset) camera.setViewOffset(w, h, inset / 2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  let sfx = null;
  try { sfx = createSfx(); } catch { /* 没有声音也能继续 */ }
  let swing = null;
  let raf = 0;
  let last = performance.now();
  let visible = true;
  let dead = false;

  function frame(now = performance.now()) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;
    const k = 1 - Math.exp(-dt * 4);
    camPos.lerp(goalPos, k); camLook.lerp(goalLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (swing) {
      swing.t += dt;
      // 两次敲击，每次 0.42 秒：抬起后落下
      const step = Math.floor(swing.t / 0.42);
      if (step >= 2) { swing = null; gavel.rotation.z = 0; cast.judge.pose.stamp = 0; } else {
        const u = (swing.t % 0.42) / 0.42;
        const lift = u < 0.6 ? Math.sin((u / 0.6) * Math.PI / 2) : Math.max(0, 1 - (u - 0.6) / 0.2);
        gavel.rotation.z = -lift * 0.85;
        cast.judge.pose.stamp = lift * 0.6;
        if (u >= 0.8 && swing.hits === step) { swing.hits++; sfx?.gavel(); }
      }
    }
    for (const p of everyone) {
      if (p.speaking && !reducedMotion) {
        p.t += dt;
        p.pose.nod = Math.max(0, Math.sin(p.t * 1.7)) * 0.35;
      } else p.pose.nod = 0;
      p.rig?.update(0, dt);
    }
    renderer.render(scene, camera);
  }

  function setQuality(q) {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'high' ? 1.75 : 1));
    sun.castShadow = q === 'high';
    audience.slice(4).forEach(p => { p.group.visible = q === 'high'; });
    resize();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; sfx?.setPaused(!visible); });
  io.observe(canvas);
  setQuality(quality);
  frame();

  return {
    shot,
    get shotName() { return current; },
    speak(who) { for (const [name, p] of Object.entries(cast)) p.speaking = name === who; },
    showEvidence(ev) {
      for (const s of screens) { s.material.map.dispose(); s.material.map = evidenceTexture(ev); s.material.needsUpdate = true; }
    },
    gavel() { if (!swing) swing = { t: 0, hits: 0 }; sfx?.resume(); },
    chime(kind) { sfx?.[kind]?.(); },
    setInset(px) { if (px !== inset) { inset = px; resize(); } },
    setSound: on => sfx?.setEnabled(on),
    resume: () => sfx?.resume(),
    setQuality,
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      scene.traverse(obj => {
        // 角色几何体在多次开局之间共用缓存，只释放本场景自己创建的资源
        if (!obj.isSkinnedMesh) obj.geometry?.dispose();
        for (const m of [].concat(obj.material || [])) { m.map?.dispose(); m.dispose(); }
      });
      envMap.dispose();
      sfx?.dispose();
      renderer.dispose();
    },
  };
}
