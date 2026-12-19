// 南宁口岸边检大厅：建筑、灯光、设施。坐标单位为米，旅客从 +z 的正门进来，检查员坐在原点的 1 号窗口面向 +z。
// 东侧（+x）是整面玻璃幕墙，阳光从这里照进来；北侧（-z）是文化墙和出境通道。
import * as THREE from 'three';
import { bake } from './kit.js';
import { buildOutside, foliage } from './outside.js';
import { buildBooth, buildXray } from './stations.js';
import { brocadeTexture, FONT, frondTexture, graniteTextures, paint, travertineTexture, woodTexture } from './textures.js';

export const HALL = { x: 17.4, z: 13.4 };
// X 光机在窗口右侧（从检查员视角看在左手边），中间留出旅客通道，行李沿 -z 方向过机
export const XR = { x: 3.9, z: 3.4, belt: 0.92 };
const COLUMNS = [[-6, -6.5], [6, -6.5], [-6, 6.5], [6, 6.5]];
const PLANTERS = [[16.5, -12.2], [16.5, 2.2], [16.5, 7.6], [16.5, 12.2], [-16.5, 12.2]];
// 不可穿过的区域：[minX, maxX, minZ, maxZ]
export const BLOCKS = [
  ...[0, 12].flatMap(x => [[x - 2.35, x - 2.05, -1.6, 0.95], [x + 2.05, x + 2.35, -1.6, 0.95], [x - 2.2, x + 2.2, 0.5, 0.95]]),
  [-1.05, 1.05, 2.6, 11], [10.95, 13.05, 2.6, 8], [-16, -9.9, -3, 7], [3.25, 4.55, 1.2, 5.6],
  [6.75, 7.2, -4.85, -3.15], [8.8, 9.25, -4.85, -3.15], [3, 6.75, -4.1, -3.9], [9.25, 17.4, -4.1, -3.9],
  [11.1, 14.9, -10.4, -9.5], [11.1, 14.9, -7.4, -6.5],
  [-6.5, -3.7, 10.9, 11.6], [-13.4, -9.6, 9.5, 11.1], [-15.2, -13.4, -11.9, -10.1],
  ...PLANTERS.map(([x, z]) => [x - 0.5, x + 0.5, z - 0.9, z + 0.9]),
  ...COLUMNS.map(([x, z]) => [x - 0.45, x + 0.45, z - 0.45, z + 0.45]),
];
// 挡视线的高物体，用于镜头避让
export const TALL = [...COLUMNS.map(([x, z]) => [x - 0.5, x + 0.5, z - 0.5, z + 0.5]), [-16, -9.8, -3.1, 7.1],
  // 窗口灯箱只挡 2.6 米以上
  ...[0, 12].map(x => [x - 2.5, x + 2.5, 0.5, 1.15, 2.55])];
// 巡岗点：走近后按 E 查看
export const SPOTS = [
  { id: 'lawboard', label: '案头法规屏', x: -16, z: -7, y: 2.1 },
  { id: 'drum', label: '铜鼓展柜', x: -14.3, z: -9.6, y: 2.35 },
  { id: 'kiosk', label: '自助申报机', x: -5.1, z: 10.3, y: 2.05 },
  { id: 'rights', label: '权利告知与异议受理台', x: -11.5, z: 8.9, y: 1.95 },
  { id: 'xray', label: 'X 光安检机', x: 5.4, z: 3.4, y: 2.4 },
];

export const MOODS = {
  morning: { sun: '#fff0d4', power: 8.5, dir: [30, 21, 9], sky: '#eef4ff', ground: '#d2bda0', fill: 1.2, env: 0.85, lamp: 2.4, exposure: 1.12, fog: '#d9e6ee', clear: '#7fb2df' },
  dusk: { sun: '#ff9d52', power: 4.6, dir: [34, 14, -6], sky: '#dcc9d2', ground: '#c99a72', fill: 1.15, env: 0.85, lamp: 3, exposure: 1.0, fog: '#d9a784', clear: '#4a5790' },
  night: { sun: '#ffe9cf', power: 2.2, dir: [5, 30, 8], sky: '#d5dcec', ground: '#a88b6c', fill: 0.8, env: 0.8, lamp: 4, exposure: 0.98, fog: '#1a2234', clear: '#070c18' },
};

const TRADE = [['跨境电商专线', '河内'], ['国际货运班列', '万象'], ['文化交流展品', '曼谷'], ['教育合作资料', '吉隆坡'], ['医疗科研样本', '新加坡'], ['数字内容作品', '雅加达'], ['农产品追溯数据', '金边'], ['旅游推广素材', '马尼拉']];

export function buildHall(scene, kit, { mode = 'morning', rules = [] } = {}) {
  const { mat, add, box, rbox, cyl, sign } = kit;
  const mood = MOODS[mode];
  const root = new THREE.Group();
  scene.add(root);
  const outside = buildOutside(scene, kit, mode);
  const live = o => { o.userData.live = true; return o; };
  // 小物件放到第 1 层：主镜头看得见，地面倒影里省略
  const small = o => { o.traverse(c => c.layers.set(1)); return o; };

  // —— 常用材质 ——
  const oak = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55 });
  const steel = mat('#c4c9cf', { metalness: 0.9, roughness: 0.28 });
  const gold = mat('#c9a24f', { metalness: 0.9, roughness: 0.3 });
  const black = mat('#1b1e23', { roughness: 0.45, metalness: 0.3 });
  const white = mat('#eceae5', { roughness: 0.55 });
  const darkStone = mat('#2f3033', { roughness: 0.3 });
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1da', emissiveIntensity: mood.lamp });
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe4ee', transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0.1, envMapIntensity: 2.2, depthWrite: false });
  const pane = (w, h, pos, rotY = 0, parent = root, material = glass) => {
    const m = add(new THREE.BoxGeometry(w, h, 0.025), material, pos, parent, false);
    m.rotation.y = rotY; m.receiveShadow = false; m.renderOrder = 3;
    return m;
  };
  // 按实际尺寸铺贴图的墙面
  const panel = (w, h, material, pos, rotY, unit = 4) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / unit, (uv.getY(i) * h) / unit);
    const m = add(g, material, pos, root, false);
    m.rotation.y = rotY;
    return m;
  };
  const instances = (w, h, d, material, list) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, d), material, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const parts = { ...kit, root, oak, steel, gold, black, white, darkStone, lamp, pane, live, small };

  // —— 灯光 ——
  scene.add(new THREE.HemisphereLight(mood.sky, mood.ground, mood.fill));
  const sun = new THREE.DirectionalLight(mood.sun, mood.power);
  sun.position.set(...mood.dir);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 19, bottom: -19, near: 1, far: 80 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = mode === 'night' ? 7 : 3;
  scene.add(sun);
  // 室内补光：从大厅上方斜照，让背光的人脸不发黑
  const fill = new THREE.DirectionalLight('#fff3e2', 0.6);
  fill.position.set(-9, 13, -8);
  scene.add(fill);

  // —— 地面 ——
  const granite = graniteTextures([(HALL.x * 2 + 1) / 3.6, (HALL.z * 2 + 1) / 3.6]);
  const floor = add(new THREE.PlaneGeometry(HALL.x * 2 + 1, HALL.z * 2 + 1), new THREE.MeshStandardMaterial({ map: granite.color, roughnessMap: granite.rough, roughness: 1, metalness: 0.02 }), [0, 0, 0], root, false);
  floor.rotation.x = -Math.PI / 2;
  const flat = (w, d, m, x, z, y = 0.006, rot = 0) => {
    const p = add(new THREE.PlaneGeometry(w, d), m, [x, y, z], root, false);
    p.rotation.x = -Math.PI / 2; p.rotation.z = rot;
    return p;
  };
  for (const x of [-2.9, 5.2]) flat(0.22, 26.4, darkStone, x, 0);
  for (const z of [-5.2, 12]) flat(34.4, 0.22, darkStone, 0, z);
  // 盲道
  flat(0.36, 9.4, new THREE.MeshStandardMaterial({ roughness: 0.8, map: paint(128, 128, ctx => {
    ctx.fillStyle = '#b98c22'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#dcae3a';
    for (let i = 0; i < 4; i++) ctx.fillRect(8 + i * 32, 8, 16, 112);
  }, { repeat: [1, 26] }) }), -1.75, 8);
  const decal = (w, d, draw, x, z, rot = 0) => {
    flat(w, d, new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, map: paint(512, Math.round(512 * d / w), draw), depthWrite: false }), x, z, 0.009, rot).renderOrder = 1;
  };
  for (const x of [0, 12]) decal(2.2, 0.5, (ctx, w, h) => {
    ctx.fillStyle = '#e5b128'; ctx.fillRect(0, 0, w, h * 0.24);
    ctx.font = `700 ${h * 0.46}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#3c3423';
    ctx.fillText('请在黄线外等候', w / 2, h * 0.84);
  }, x, 2.45);
  for (const [x, z, r] of [[8, -2.2, 0], [8, -10.2, 0], [2.1, 11.2, 0]]) decal(0.8, 1.2, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(22,131,79,.85)'; ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w * 0.92, h * 0.45); ctx.lineTo(w * 0.64, h * 0.45); ctx.lineTo(w * 0.64, h);
    ctx.lineTo(w * 0.36, h); ctx.lineTo(w * 0.36, h * 0.45); ctx.lineTo(w * 0.08, h * 0.45); ctx.fill();
  }, x, z, r);

  // —— 墙体：外壳负责挡光，内侧贴洞石 ——
  const stone = new THREE.MeshStandardMaterial({ map: travertineTexture([1, 1]), roughness: 0.75 });
  const shell = mat('#cfcac0', { roughness: 1 });
  box(24.3, 7.4, 0.3, shell, [-5.65, 3.7, -13.9], null, root);
  box(8.3, 7.4, 0.3, shell, [13.65, 3.7, -13.9], null, root);
  box(3, 4.2, 0.3, shell, [8, 5.3, -13.9], null, root);
  box(0.3, 7.4, 28, shell, [-17.85, 3.7, 0], null, root);
  for (const s of [-1, 1]) box(10.6, 7.4, 0.3, shell, [s * 12.5, 3.7, 13.9], null, root);
  // 夜班的主光来自屋顶灯，屋顶不能挡光
  box(36, 0.3, 28.2, shell, [0, 7.55, 0], null, root).castShadow = mode !== 'night';
  panel(24.3, 7.4, stone, [-5.65, 3.7, -13.74], 0);
  panel(8.3, 7.4, stone, [13.65, 3.7, -13.74], 0);
  panel(3, 4.2, stone, [8, 5.3, -13.74], 0);
  panel(27.6, 7.4, stone, [-17.69, 3.7, 0], Math.PI / 2);
  for (const s of [-1, 1]) panel(10.6, 7.4, stone, [s * 12.5, 3.7, 13.74], Math.PI);
  box(24.3, 0.16, 0.06, darkStone, [-5.65, 0.08, -13.7], null, root);
  box(8.3, 0.16, 0.06, darkStone, [13.65, 0.08, -13.7], null, root);
  box(0.06, 0.16, 27.4, darkStone, [-17.65, 0.08, 0], null, root);

  // 东侧玻璃幕墙与南侧入口玻璃
  const mullion = mat('#3c4148', { metalness: 0.75, roughness: 0.35 });
  for (let i = 0; i <= 16; i++) box(0.2, 7.2, 0.07, mullion, [17.7, 3.6, -13.6 + i * 1.7], null, root);
  for (const [y, t] of [[0.08, 0.16], [2.5, 0.07], [4.8, 0.07], [7.05, 0.3]]) box(0.2, t, 27.4, mullion, [17.7, y, 0], null, root);
  pane(27.3, 7, [17.72, 3.5, 0], Math.PI / 2);
  for (let i = 0; i <= 8; i++) {
    const x = -7.2 + i * 1.8;
    const overDoor = Math.abs(x) < 1.9;
    box(0.07, overDoor ? 4 : 7.2, 0.2, mullion, [x, overDoor ? 5.2 : 3.6, 13.8], null, root);
  }
  for (const [y, t] of [[3.15, 0.14], [5.1, 0.07], [7.05, 0.3]]) box(14.6, t, 0.2, mullion, [0, y, 13.8], null, root);
  for (const s of [-1, 1]) { box(5.4, 0.16, 0.2, mullion, [s * 4.5, 0.08, 13.8], null, root); pane(5.4, 3, [s * 4.5, 1.6, 13.8]); }
  pane(14.4, 3.8, [0, 5.1, 13.8]);

  // 自动感应门：正门与出境通道
  const doors = [];
  const slidingDoor = (x, z, width, height) => {
    const leaves = [-1, 1].map(s => {
      const leaf = live(new THREE.Group());
      pane(width / 2, height, [0, height / 2, 0], 0, leaf);
      for (const e of [-1, 1]) box(0.05, height, 0.05, steel, [e * width / 4, height / 2, 0], null, leaf);
      for (const y of [0.04, height - 0.03]) box(width / 2, 0.08, 0.05, steel, [0, y, 0], null, leaf);
      box(width / 2 - 0.1, 0.07, 0.03, mat('#c8102e'), [0, 1.25, 0], null, leaf).castShadow = false;
      leaf.position.set(x + s * width / 4, 0, z);
      bake(leaf);
      root.add(leaf);
      return { leaf, s };
    });
    doors.push({ leaves, x, z, width, open: 0 });
  };
  slidingDoor(0, 13.72, 3.5, 3.05);
  slidingDoor(8, -13.6, 2.9, 3.1);
  box(3.7, 0.16, 0.36, mullion, [8, 3.2, -13.6], null, root);
  // 出境通道内部
  const corridor = mat('#dfe3e6', { roughness: 0.5, emissive: '#b9c7d2', emissiveIntensity: 0.35 });
  for (const x of [6.45, 9.55]) box(0.1, 3.4, 5, corridor, [x, 1.7, -16.4], null, root);
  box(3.1, 0.1, 5, lamp, [8, 3.35, -16.4], null, root);
  box(3.1, 0.1, 5, darkStone, [8, -0.05, -16.4], null, root);
  sign([{ text: '出境候检厅', size: 120 }, { text: 'DEPARTURE HALL', size: 46, bold: false }], 3, 3.3, [8, 1.65, -18.8], { w: 512, h: 563, bg: '#12603c', size: 80 }, 0, root);
  const exitSign = (x, y, z, r) => sign([{ text: '安全出口  EXIT', size: 84 }], 1.1, 0.26, [x, y, z], { w: 1024, h: 240, bg: '#0f7a43', glow: 1.6 }, r, root);
  exitSign(8, 3.48, -13.4, 0); exitSign(0, 3.42, 13.6, Math.PI);

  // —— 吊顶：起伏的橡木格栅和线形灯 ——
  add(new THREE.PlaneGeometry(36, 28), mat('#4a443c', { roughness: 1 }), [0, 7.3, 0], root, false).rotation.x = Math.PI / 2;
  const wave = x => 6.5 + Math.sin(x * 0.36 + 0.8) * 0.22;
  const slats = [];
  for (let x = -17.2; x <= 17.3; x += 0.4) slats.push([x, wave(x), 0]);
  instances(0.06, 0.24, 27, oak, slats);
  const tubes = [];
  for (let x = -15; x <= 15.1; x += 4) for (const z of [-10.2, -3.4, 3.4, 10.2]) tubes.push([x, wave(x) - 0.13, z]);
  instances(0.14, 0.05, 5.6, lamp, tubes);

  // —— 立柱 ——
  const band = new THREE.MeshStandardMaterial({ map: brocadeTexture([5, 1]), roughness: 0.85 });
  for (const [x, z] of COLUMNS) {
    cyl(0.38, 0.38, 7, white, [x, 3.5, z], null, root, 36);
    cyl(0.46, 0.48, 0.2, darkStone, [x, 0.1, z], null, root, 36);
    cyl(0.4, 0.4, 0.5, band, [x, 2.85, z], null, root, 36);
    for (const y of [2.56, 3.14]) cyl(0.41, 0.41, 0.05, gold, [x, y, z], null, root, 36);
    // 半球摄像头
    small(cyl(0.1, 0.1, 0.05, white, [x + 0.45, 5.6, z], null, root));
    small(add(new THREE.SphereGeometry(0.085, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), black, [x + 0.45, 5.58, z], root));
  }

  // —— 北侧文化墙：竖向木格栅、壮锦饰带、发光站名 ——
  box(17, 6, 0.05, mat('#3b2c20', { roughness: 0.9 }), [-3, 3.2, -13.68], null, root);
  const fins = [];
  for (let x = -11.4; x <= 5.45; x += 0.17) fins.push([x, 3.2, -13.6]);
  instances(0.07, 6, 0.12, oak, fins);
  box(13.6, 1.7, 0.16, mat('#8f0b20', { roughness: 0.5 }), [-3, 5, -13.5], null, root);
  for (const y of [5.92, 4.08]) box(13.9, 0.05, 0.1, lamp, [-3, y, -13.52], null, root);
  sign([{ text: '法治边境线 · 南宁智慧边检站', size: 108 }, { text: 'NANNING SMART BORDER CHECKPOINT  –  RULE OF LAW', size: 40, bold: false, color: '#f6d98b' }],
    13.2, 1.55, [-3, 5, -13.41], { w: 2048, h: 240, bg: '#9d1226', gap: 1.2 }, 0, root);
  for (const y of [3.32, 2.28]) box(17, 0.06, 0.16, gold, [-3, y, -13.52], null, root);
  add(new THREE.PlaneGeometry(17, 1), new THREE.MeshStandardMaterial({ map: brocadeTexture([7, 1]), roughness: 0.9 }), [-3, 2.8, -13.5], root, false);

  // 通关动态屏：每 9 秒滚动一行，右上角是真实时间
  const board = document.createElement('canvas');
  board.width = 1024; board.height = 512;
  const boardTex = new THREE.CanvasTexture(board);
  boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
  let boardShift = -1;
  function drawBoard(t) {
    const shift = Math.floor(t / 9);
    if (shift === boardShift) return;
    boardShift = shift;
    const ctx = board.getContext('2d');
    ctx.fillStyle = '#07111f'; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#0d2745'; ctx.fillRect(0, 0, 1024, 84);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `700 42px ${FONT}`; ctx.fillStyle = '#f6d98b'; ctx.fillText('通关动态（模拟）', 32, 44);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e8f1ff';
    ctx.fillText(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }), 992, 44);
    const states = [['已放行', '#4ade80'], ['查验中', '#fbbf24'], ['候检', '#93c5fd'], ['候检', '#93c5fd'], ['候检', '#93c5fd']];
    for (let i = 0; i < 5; i++) {
      const [name, to] = TRADE[(i + shift) % TRADE.length], y = 130 + i * 80;
      ctx.fillStyle = i % 2 ? '#0a1a2e' : '#0c2038'; ctx.fillRect(0, y - 38, 1024, 76);
      ctx.textAlign = 'left'; ctx.font = `400 36px ${FONT}`; ctx.fillStyle = '#dbe7f7';
      ctx.fillText(name, 32, y); ctx.fillText('南宁 → ' + to, 440, y);
      ctx.textAlign = 'right'; ctx.font = `700 36px ${FONT}`; ctx.fillStyle = states[i][1]; ctx.fillText(states[i][0], 992, y);
    }
    boardTex.needsUpdate = true;
  }
  drawBoard(0);
  rbox(6.3, 3.25, 0.14, 0.05, black, [13.6, 3.6, -13.62], null, root);
  const boardFace = new THREE.MeshBasicMaterial({ map: boardTex });
  boardFace.color.setScalar(1.35);
  live(add(new THREE.PlaneGeometry(6.1, 3.05), boardFace, [13.6, 3.6, -13.54], root, false));

  // 西墙法规屏、消火栓箱，南墙标语
  rbox(0.14, 4.4, 6.6, 0.05, black, [-17.6, 3.1, -7], null, root);
  sign([{ text: '今日生效 · 案头法规', size: 60, color: '#f6d98b' }, ...rules.slice(0, 11).map(r => ({ text: '· ' + r, size: 38, bold: false }))],
    6.4, 4.2, [-17.51, 3.1, -7], { w: 1024, h: 672, bg: '#10233d', align: 'left', pad: 56, gap: 1.35, glow: 1.3 }, Math.PI / 2, root);
  sign([{ text: '法律面前人人平等', size: 112, color: '#f6d98b' }, { text: '检查有依据 · 用权受监督', size: 62, bold: false }], 6, 2, [-12.4, 4.6, 13.66], { w: 1024, h: 342, bg: '#8f0b20' }, Math.PI, root);
  rbox(0.12, 0.9, 0.7, 0.03, mat('#b3172e', { roughness: 0.4 }), [-17.6, 1.1, 9.2], null, root);
  sign([{ text: '消火栓', size: 120 }], 0.5, 0.18, [-17.53, 1.2, 9.2], { w: 512, h: 184, bg: '#b3172e' }, Math.PI / 2, root);

  // —— 查验窗口与 X 光机 ——
  const { screens, phone } = buildBooth(parts, 0, 1);
  buildBooth(parts, 12, 2);
  const { xrLamp } = buildXray(parts, XR);

  // —— 排队围栏 ——
  for (const [x, from, to] of [[0, 2.8, 11], [12, 2.8, 7.6]]) for (const s of [-0.95, 0.95]) {
    const n = Math.round((to - from) / 1.6);
    for (let i = 0; i <= n; i++) {
      const z = from + ((to - from) * i) / n;
      cyl(0.16, 0.17, 0.03, steel, [x + s, 0.015, z], null, root, 24);
      cyl(0.028, 0.028, 0.94, steel, [x + s, 0.49, z], null, root, 12);
      cyl(0.036, 0.036, 0.08, black, [x + s, 0.95, z], null, root, 12);
    }
    box(0.008, 0.05, to - from, mat('#b3172e', { roughness: 0.8 }), [x + s, 0.94, (from + to) / 2], null, root);
  }
  // 悬挂指示牌，两面可读
  const hang = (lines, x, y, z, w, bg) => {
    rbox(w + 0.1, 0.78, 0.1, 0.03, black, [x, y, z], null, root);
    for (const r of [0, Math.PI]) sign(lines, w, 0.68, [x, y, z + (r ? -0.056 : 0.056)], { w: 1536, h: Math.round(1536 * 0.68 / w), bg, glow: 1.4 }, r, root);
    for (const s of [-1, 1]) cyl(0.012, 0.012, 6.8 - y, steel, [x + s * w * 0.4, (6.8 + y) / 2 + 0.3, z], null, root, 6);
  };
  hang([{ text: '旅客查验通道', size: 92 }, { text: 'PASSENGER INSPECTION', size: 46, bold: false, color: '#f6d98b' }], 0, 4.5, 7.4, 3.9, '#12304f');
  hang([{ text: '团体 · 商务通道', size: 92 }, { text: 'GROUP & BUSINESS', size: 46, bold: false, color: '#f6d98b' }], 12, 4.5, 5.6, 3.2, '#12304f');

  // —— 放行闸机 ——
  const gate = new THREE.MeshStandardMaterial({ color: '#0f5132', emissive: '#22c55e', emissiveIntensity: 1 });
  for (const x of [6.98, 9.02]) {
    rbox(0.32, 1.02, 1.7, 0.1, steel, [x, 0.51, -4], null, root);
    rbox(0.34, 0.05, 1.72, 0.02, black, [x, 1.04, -4], null, root);
    box(0.06, 0.012, 1.4, gate, [x, 1.07, -4], null, root);
    box(0.2, 0.2, 0.012, gate, [x, 0.72, -3.145], null, root);
  }
  const wingGlass = new THREE.MeshStandardMaterial({ color: '#b5f0cf', transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false });
  const wings = [-1, 1].map(s => {
    const w = live(new THREE.Group());
    w.position.set(8 + s * 0.85, 0, -4);
    pane(0.82, 0.85, [-s * 0.41, 0.68, 0], 0, w, wingGlass);
    root.add(w);
    return { w, s };
  });
  for (const x of [6.7, 9.3]) cyl(0.05, 0.05, 3, steel, [x, 1.5, -4], null, root, 12);
  rbox(2.9, 0.56, 0.2, 0.05, black, [8, 3.05, -4], null, root);
  sign([{ text: '依法放行  出境通道 ↑', size: 92 }], 2.7, 0.44, [8, 3.05, -3.89], { w: 1024, h: 168, bg: '#12603c', glow: 1.5 }, 0, root);
  for (const [a, b] of [[3, 6.75], [9.25, 17.4]]) {
    const n = Math.round((b - a) / 1.4);
    for (let i = 0; i <= n; i++) box(0.05, 1.15, 0.05, steel, [a + ((b - a) * i) / n, 0.575, -4], null, root);
    pane(b - a, 0.95, [(a + b) / 2, 0.6, -4]);
    box(b - a, 0.045, 0.07, steel, [(a + b) / 2, 1.15, -4], null, root);
  }

  // —— 复查室：有玻璃窗的独立房间 ——
  const room = mat('#e6e3dc', { roughness: 0.8 });
  const front = -9.95;
  box(6.1, 0.16, 10.2, room, [-13, 3.28, 2], null, root);
  for (const z of [-3, 7]) box(6, 3.2, 0.14, room, [-13, 1.6, z], null, root);
  for (const [z, d] of [[-2.8, 0.4], [0.95, 0.7], [3, 0.6], [6.8, 0.4]]) box(0.14, 3.2, d, room, [front, 1.6, z], null, root);
  for (const [z, d] of [[-1, 3.3], [4.95, 3.5]]) {
    box(0.14, 1, d, room, [front, 0.5, z], null, root);
    box(0.14, 0.6, d, room, [front, 2.9, z], null, root);
    pane(d, 1.6, [front, 1.8, z], Math.PI / 2);
    for (const y of [1.02, 2.6]) box(0.16, 0.05, d, mullion, [front, y, z], null, root);
    box(0.02, 0.16, d, mat('#a80e26'), [front + 0.08, 0.8, z], null, root);
  }
  box(0.14, 0.8, 1.4, room, [front, 2.8, 2], null, root);
  for (const z of [4.6, -0.4]) box(1.4, 0.04, 0.2, lamp, [-12.5, 3.17, z], null, root);
  rbox(1.6, 0.06, 0.8, 0.02, oak, [-12.8, 0.75, 4.6], null, root);
  for (const s of [-0.7, 0.7]) box(0.05, 0.72, 0.7, steel, [-12.8 + s, 0.36, 4.6], null, root);
  for (let i = 0; i < 3; i++) {
    box(0.4, 0.03, 2.4, steel, [-15.6, 0.7 + i * 0.7, -0.8], null, root);
    for (let k = 0; k < 4; k++) rbox(0.32, 0.34, 0.42, 0.03, mat(['#8a6b45', '#4b5563', '#a80e26', '#35527a'][(i + k) % 4]), [-15.6, 0.9 + i * 0.7, -1.7 + k * 0.6], null, root);
  }
  const reviewDoor = live(new THREE.Group());
  reviewDoor.position.set(front + 0.1, 0, 2);
  rbox(0.05, 2.35, 1.36, 0.02, oak, [0, 1.18, 0], null, reviewDoor);
  box(0.06, 0.5, 0.03, steel, [0.04, 1.15, 0.5], null, reviewDoor);
  root.add(reviewDoor);
  const alarm = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.3 });
  cyl(0.09, 0.11, 0.16, alarm, [front + 0.08, 3.44, 2], null, root);
  sign([{ text: '复查室', size: 130 }, { text: 'SECONDARY INSPECTION', size: 44, bold: false }], 1.9, 0.46, [front + 0.09, 2.9, 4.9], { w: 1024, h: 248, bg: '#8f0b20', gap: 1.15, glow: 1.3 }, Math.PI / 2, root);

  // —— 候检座椅 ——
  const seat = mat('#33475f', { roughness: 0.55 });
  for (const z of [-10, -7]) {
    box(3.7, 0.07, 0.08, steel, [13, 0.38, z], null, root);
    for (const x of [11.6, 14.4]) box(0.07, 0.38, 0.6, steel, [x, 0.19, z], null, root);
    for (let i = 0; i < 6; i++) {
      const x = 11.45 + i * 0.62;
      rbox(0.54, 0.05, 0.5, 0.02, seat, [x, 0.45, z], null, root);
      rbox(0.54, 0.5, 0.05, 0.02, seat, [x, 0.74, z - 0.26], null, root).rotation.x = -0.2;
      box(0.04, 0.03, 0.4, steel, [x - 0.31, 0.66, z], null, root);
    }
  }
  // —— 绿植 ——
  const leaf = new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
  PLANTERS.forEach(([x, z], k) => {
    rbox(0.8, 0.56, 1.7, 0.05, white, [x, 0.28, z], null, root);
    box(0.66, 0.04, 1.56, mat('#3a2c20', { roughness: 1 }), [x, 0.55, z], null, root);
    for (let i = 0; i < 3; i++) {
      const plant = foliage(8, 1.45, 0.62, 0.75, 0.3, k * 7 + i);
      plant.traverse(o => { if (o.isMesh) { o.material = leaf; o.castShadow = o.receiveShadow = true; } });
      plant.position.set(x, 0.5, z - 0.5 + i * 0.5);
      plant.scale.setScalar(0.85 + ((i + k) % 3) * 0.15);
      root.add(plant);
    }
  });
  // —— 自助申报机 ——
  for (const x of [-6.1, -5.1, -4.1]) {
    rbox(0.5, 1.15, 0.34, 0.06, white, [x, 0.575, 11.3], null, root);
    const head = new THREE.Group();
    head.position.set(x, 1.38, 11.2); head.rotation.set(0.25, Math.PI, 0);
    root.add(head);
    rbox(0.56, 0.62, 0.07, 0.03, black, [0, 0, 0], null, head);
    sign([{ text: '自助申报', size: 92, color: '#f6d98b' }, { text: '如实填写 · 主动申报', size: 44, bold: false }, { text: '▶ 点此开始', size: 56 }], 0.5, 0.54, [0, 0, 0.037], { w: 512, h: 553, bg: '#14406b', glow: 1.4 }, 0, head);
  }
  // —— 咨询台 ——
  rbox(3.6, 1, 0.8, 0.18, oak, [-11.5, 0.5, 10], null, root);
  rbox(3.8, 0.05, 1, 0.02, mat('#efece5', { roughness: 0.2 }), [-11.5, 1.03, 10], null, root);
  box(3.2, 0.03, 0.04, lamp, [-11.5, 0.12, 9.59], null, root);
  hang([{ text: '咨询 · 权利告知 · 异议受理', size: 92 }, { text: 'INFORMATION & COMPLAINTS', size: 46, bold: false, color: '#f6d98b' }], -11.5, 3.6, 10, 3.6, '#12603c');

  // —— 铜鼓展柜：鼓面中心为太阳纹 ——
  rbox(1.6, 0.8, 1.6, 0.04, darkStone, [-14.3, 0.4, -11], null, root);
  const profile = [[0, 0], [0.42, 0], [0.4, 0.06], [0.3, 0.3], [0.3, 0.42], [0.44, 0.62], [0.46, 0.7], [0.48, 0.72], [0, 0.72]].map(([a, b]) => new THREE.Vector2(a, b));
  add(new THREE.LatheGeometry(profile, 48), mat('#6f7a55', { metalness: 0.75, roughness: 0.5 }), [-14.3, 0.82, -11], root);
  const drumFace = paint(512, 512, ctx => {
    ctx.fillStyle = '#77805a'; ctx.fillRect(0, 0, 512, 512); ctx.translate(256, 256); ctx.strokeStyle = '#3c4430'; ctx.fillStyle = '#b9b47c'; ctx.lineWidth = 4;
    for (const r of [70, 100, 108, 140, 176, 184, 216, 244]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
    const around = (n, f) => { for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate((i / n) * Math.PI * 2); f(); ctx.restore(); } };
    around(12, () => { ctx.beginPath(); ctx.moveTo(-13, -22); ctx.lineTo(0, -66); ctx.lineTo(13, -22); ctx.fill(); });
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.fill();
    around(40, () => { ctx.strokeRect(-7, -172, 14, 28); ctx.beginPath(); ctx.arc(0, -200, 8, 0, 7); ctx.stroke(); });
  });
  add(new THREE.CircleGeometry(0.47, 48), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.45, map: drumFace }), [-14.3, 1.545, -11], root, false).rotation.x = -Math.PI / 2;
  for (const [x, z, r] of [[0, 0.75, 0], [0, -0.75, 0], [0.75, 0, Math.PI / 2], [-0.75, 0, Math.PI / 2]]) pane(1.5, 1.1, [-14.3 + x, 1.35, -11 + z], r);
  rbox(1.6, 0.06, 1.6, 0.02, black, [-14.3, 1.93, -11], null, root);
  box(1.2, 0.02, 0.06, lamp, [-14.3, 1.895, -10.5], null, root);
  sign([{ text: '铜鼓 · 复制品', size: 92 }, { text: '广西铜鼓文化展示', size: 52, bold: false }], 1.2, 0.36, [-14.3, 0.45, -10.19], { w: 1024, h: 307, bg: '#26282c' }, 0, root);

  // —— 分类垃圾桶、行李推车 ——
  for (const [x, z] of [[-7.4, -8.2], [7.4, 8.2]]) ['#1f5fa8', '#6b7280'].forEach((c, i) => {
    small(rbox(0.36, 0.78, 0.36, 0.04, steel, [x + i * 0.42, 0.39, z], null, root));
    small(box(0.24, 0.1, 0.02, mat(c), [x + i * 0.42, 0.62, z + 0.185], null, root));
  });
  for (let i = 0; i < 4; i++) {
    const z = 10 + i * 0.36;
    box(0.6, 0.04, 0.9, steel, [15, 0.2, z], null, root);
    for (const s of [-0.28, 0.28]) box(0.03, 0.95, 0.03, steel, [15 + s, 0.65, z + 0.45], null, root);
    box(0.6, 0.05, 0.05, mat('#b3172e'), [15, 1.1, z + 0.45], null, root);
  }

  bake(root);

  // —— 动画 ——
  let gateOpen = 0, gateHold = 0, reviewHold = 0;
  return {
    sun, mood, gate, alarm, xrLamp, screens, phone,
    // people 为场上所有人物的位置，门和闸机据此自动开合
    update(dt, t, people) {
      outside.update(dt);
      drawBoard(t);
      const k = 1 - Math.exp(-dt * 5);
      for (const d of doors) {
        const near = people.some(p => Math.hypot(p.x - d.x, p.z - d.z) < 2.3);
        d.open += ((near ? 1 : 0) - d.open) * k;
        for (const { leaf: door, s } of d.leaves) door.position.x = d.x + s * (d.width / 4 + d.open * d.width * 0.46);
      }
      gateHold = people.some(p => Math.abs(p.x - 8) < 1 && Math.abs(p.z + 4) < 1.9) ? 0.6 : gateHold - dt;
      gateOpen += ((gateHold > 0 ? 1 : 0) - gateOpen) * Math.min(1, k * 1.4);
      for (const { w, s } of wings) w.rotation.y = s * gateOpen * 1.5;
      reviewHold = people.some(p => Math.hypot(p.x + 9.9, p.z - 2) < 1.5) ? 0.6 : reviewHold - dt;
      reviewDoor.position.z += ((reviewHold > 0 ? 3.25 : 2) - reviewDoor.position.z) * k;
    },
  };
}
