// 南宁智慧边检站 3D 场景（Three.js）的调度：人物移动、输入、镜头和各种动作。办理流程由 Vue 外壳驱动：
// onPrompt(text, action) 底部提示，action 表示此刻可以按 E 互动；onSeated(bool) 入座 / 离座；onArrive(id) 旅客走到窗口；onInspect(id) 查看巡岗点。
// 建筑和灯光见 hall.js，窗外见 outside.js，人物见 people.js，画质管线见 effects.js。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createEffects } from './effects.js';
import { BLOCKS, buildHall, HALL, SPOTS, TALL, XR } from './hall.js';
import { createKit, disposeTree } from './kit.js';
import { createPeople } from './people.js';
import { createSfx } from './sfx.js';
import { IDLE_SCREEN } from './stations.js';
import { FONT } from './textures.js';
import { drawXray } from './xray.js';

const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const CHAIR = new THREE.Vector3(0, 0, -0.45);
const COUNTER_SPOT = new THREE.Vector3(0, 0, 1.75);
const queueSpot = i => new THREE.Vector3(0, 0, 3.4 + i * 1.25);
const PASS_ROUTE = [[1.9, 1.75], [2.8, 1.2], [2.8, -2], [7.8, -2.4], [8, -7], [8, -15.5]];
const REVIEW_ROUTE = [[-2.6, 2.1], [-8.5, 2], [-11.6, 2]];
const BACK_ROUTE = [[-1.8, 1.9], [-2.4, 3.6], [-2.4, 11.8], [0.7, 12.8], [0.7, 15.8]];
const ROUTES = { pass: PASS_ROUTE, block: REVIEW_ROUTE, review: REVIEW_ROUTE, back: BACK_ROUTE };
const STAMP_REST = new THREE.Vector3(-0.98, 1.115, 0.5);
const STAMP_PAPER = new THREE.Vector3(-0.62, 1.162, 0.5);

// 场内人群：2 号窗口的检查员和旅客、候检的人、咨询台职员、来回走动的访客
const CROWD = {
  queue: [
    { skin: '#e2b896', shirt: '#d9dde3', pants: '#2f3542', hair: '#1a1410', hairStyle: 'long', body: 'female', outfit: 'shirt' },
    { skin: '#c9946b', shirt: '#24506b', pants: '#1f2430', hair: '#1a1a1a', outfit: 'suit', tie: '#b8862b' },
    { skin: '#b5835a', shirt: '#b94a3a', pants: '#e0d8c8', hair: '#2a2420', hijab: '#e9dcc3' },
  ],
  bags: ['#b9a58a', '#23272e', '#4d6f8f'],
  benches: [
    { look: { skin: '#e0b48f', shirt: '#6d8f5a', pants: '#39414f', hair: '#222' }, x: 12.07, z: -10.04 },
    { look: { skin: '#dcae84', shirt: '#f0ead9', pants: '#43536b', hair: '#33241a', hairStyle: 'long', body: 'female' }, x: 13.93, z: -7.04 },
  ],
  visitor: { skin: '#d7a47a', shirt: '#c98b2d', pants: '#2b2f3a', hair: '#1b1b1b', glasses: true },
  clerk: { skin: '#e8c19c', shirt: '#8f0b20', pants: '#1f2430', hair: '#1d1410', hairStyle: 'long', body: 'female', outfit: 'suit', tie: '#f4d58a' },
};
const OFFICER = { skin: '#e2b48c', shirt: '#1d3557', pants: '#14213d', hair: '#151515' };
const VISIT = [[-9.4, 8.7, Math.PI * 0.12 - 1.4], [-4.1, 10.2, 0]];
const GROUP_ROUTE = [[10.2, 1.75], [8.6, 0.6], [8, -2], [8, -7], [8, -15.5]];
const ROBOT_ROUTE = [[-9, -9.4], [-2, -9.8], [3.4, -9.4], [3.4, -11.8], [-9, -11.8]];

export function createWorld(canvas, { quality = 'low', mood = 'morning', travelers = [], rules = [], characters = null, onPrompt, onSeated, onArrive, onInspect, onQuality } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 320);
  camera.layers.enable(1);
  const kit = createKit(scene);
  const { add, cyl, mat } = kit;

  // 先用通用环境照亮大厅，再在大厅中央拍一张环境图，让金属、玻璃和石材反射真实的窗和灯
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = studio.texture;
  scene.environmentIntensity = 0.45;
  const hall = buildHall(scene, kit, { mode: mood, rules });
  renderer.toneMappingExposure = hall.mood.exposure;
  scene.background = new THREE.Color(hall.mood.clear);
  scene.fog = new THREE.Fog(hall.mood.fog, 42, 230);
  renderer.shadowMap.needsUpdate = true;
  const captured = pmrem.fromScene(scene, 0.015, 0.1, 320, { position: new THREE.Vector3(0, 2.4, -2.5) });
  scene.environment = captured.texture;
  scene.environmentIntensity = hall.mood.env;
  studio.dispose();
  pmrem.dispose();

  // —— 印章和印痕 ——
  const deskStamp = new THREE.Group();
  cyl(0.035, 0.04, 0.03, '#9f1239', [0, 0.015, 0], { roughness: 0.45 }, deskStamp);
  cyl(0.014, 0.018, 0.08, '#3f2a1d', [0, 0.07, 0], { roughness: 0.5 }, deskStamp);
  add(new THREE.SphereGeometry(0.03, 14, 10), mat('#3f2a1d', { roughness: 0.5 }), [0, 0.12, 0], deskStamp);
  deskStamp.position.copy(STAMP_REST);
  scene.add(deskStamp);
  const paper = kit.box(0.21, 0.004, 0.27, '#fafafa', [STAMP_PAPER.x, STAMP_PAPER.y - 0.004, STAMP_PAPER.z]);
  paper.rotation.y = 0.08;
  // 圆形印痕：外圈 + 内圈 + 两行字，颜色略透明模拟印泥
  function markTexture(pass) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.strokeStyle = g.fillStyle = pass ? 'rgba(21,128,61,0.88)' : 'rgba(185,28,28,0.88)';
    g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.stroke();
    g.font = `700 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(pass ? '合规' : '违法', 128, 102);
    g.fillText(pass ? '放行' : '拦截', 128, 160);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const marks = {};
  let mark = null;
  let stampAnim = null;
  const clearMark = () => { if (mark) { scene.remove(mark); mark.geometry.dispose(); mark = null; } };

  // —— 人物 ——
  const people = createPeople(kit, characters);
  const { person, animate } = people;
  const player = person(OFFICER, { inspector: true });
  player.group.position.set(-4, 0, -8);
  scene.add(player.group);

  const npcs = travelers.map((t, i) => {
    const p = person(t.look);
    Object.assign(p, { id: t.id, state: 'queue', path: [] });
    people.giveSuitcase(p, t.color);
    p.group.position.copy(queueSpot(i));
    p.group.rotation.y = Math.PI;
    scene.add(p.group);
    return p;
  });

  const place = (p, x, z, rot, sit = false) => {
    p.group.position.set(x, sit ? (p.rig ? -0.3 : -0.42) : 0, z);
    p.group.rotation.y = rot;
    if (sit) { if (p.rig) p.rig.pose.seated = true; else p.legs.forEach(l => { l.rotation.x = -1.45; }); }
    scene.add(p.group);
    return p;
  };
  const colleague = place(person({ ...OFFICER, skin: '#e8c19c', hairStyle: 'long', body: 'female' }, { inspector: true }), 12, -0.33, 0, true);
  if (colleague.rig) colleague.rig.pose.desk = true;
  const still = [
    colleague,
    ...CROWD.benches.map(b => place(person(b.look), b.x, b.z, 0, true)),
    place(person({ ...OFFICER, skin: '#c98f62' }, { inspector: true }), 10.1, -5.1, -0.5),
    place(person(CROWD.clerk), -11.5, 10.75, Math.PI),
  ];
  const group = CROWD.queue.map((look, i) => {
    const p = place(person(look), 12, 1.9 + i * 1.35, Math.PI);
    people.giveSuitcase(p, CROWD.bags[i]);
    return Object.assign(p, { path: [], leaving: false });
  });
  let groupTimer = 9;
  const visitor = Object.assign(place(person(CROWD.visitor), VISIT[0][0], VISIT[0][1], 0), { path: [], stop: 0, wait: 6 });
  const robot = people.robot();
  robot.group.position.set(ROBOT_ROUTE[2][0], 0, ROBOT_ROUTE[2][1]);
  robot.leg = 3;
  scene.add(robot.group);

  // 巡岗点上方的金色标记，看过后消失
  const beacon = new THREE.MeshStandardMaterial({ color: '#e9b949', emissive: '#f3b52e', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 });
  const spots = [...SPOTS.map(s => ({ ...s })), { id: 'robot', label: '导览机器人', y: 1.62, moving: true }];
  for (const s of spots) {
    s.marker = add(new THREE.OctahedronGeometry(0.11), beacon, [s.x || 0, s.y, s.z || 0], scene, false);
    s.marker.scale.y = 1.45;
    s.marker.layers.set(1);
  }

  // —— 状态与输入 ——
  const keys = new Set();
  const view = { yaw: -2.62, pitch: 0.27, dist: 5.2 };
  let seated = false;
  let paused = false;
  let visible = true;
  let current = null;
  let prompt = '';
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  let stride = 0;
  let shift = 0;
  let opening = reducedMotion ? 0 : 3.2;
  const camTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3(1, 2, -3);
  camera.position.set(12.5, 4.6, 10.5);
  const setPrompt = (text, action = false) => { if (text !== prompt) { prompt = text; onPrompt?.(text, action); } };
  let sfx = null;
  try { sfx = createSfx(); if (mood === 'night') sfx?.rainStart(); } catch { sfx = null; }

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
  let tap = null;
  let goal = null;
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // 点地面走过去，触屏设备靠它移动
  function walkTo(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.ray.intersectPlane(ground, new THREE.Vector3());
    if (hit) goal = hit;
  }
  function onPointerDown(e) { sfx?.resume(); opening = 0; tap = { x: e.clientX, y: e.clientY, at: performance.now() }; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); }
  function onPointerMove(e) {
    if (!drag || seated) return;
    view.yaw -= (e.clientX - drag.x) * 0.006;
    view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag.y) * 0.004, 0.02, 0.9);
    drag = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e) {
    drag = null;
    if (tap && !seated && !paused && performance.now() - tap.at < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) walkTo(e);
    tap = null;
  }
  const onPointerCancel = () => { drag = tap = null; };
  function onWheel(e) {
    if (seated) return;
    e.preventDefault();
    view.dist = THREE.MathUtils.clamp(view.dist + e.deltaY * 0.004, 2.6, 9);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const nearSpot = () => {
    const p = player.group.position;
    let best = null, bestDistance = 2;
    for (const s of spots) {
      const at = s.moving ? robot.group.position : s;
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < bestDistance) { best = s; bestDistance = d; }
    }
    return best;
  };
  const nearChair = () => player.group.position.distanceTo(CHAIR) < 1.7;
  const busy = () => npcs.some(n => n.state === 'toCounter');
  function interact() {
    if (seated) { if (!current && !busy()) setSeated(false); return; }
    if (nearChair()) { setSeated(true); return; }
    const spot = nearSpot();
    if (!spot) return;
    spot.marker.visible = false;
    sfx?.call();
    onInspect?.(spot.id);
  }
  function setSeated(value) {
    seated = value;
    goal = null;
    opening = 0;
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
    if (!seated || current || busy()) return;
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
  const route = points => points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const blocked = (x, z, r = 0.32) => Math.abs(x) > HALL.x - r || Math.abs(z) > HALL.z - r
    || BLOCKS.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);
  // 拖行时箱子倾斜并跟在身后，站定时直立
  function trail(p, dt) {
    if (!p.bag || p.bag.parent !== p.group) return;
    const moving = p.path.length ? 1 : 0;
    const k = 1 - Math.exp(-dt * 7);
    p.bag.rotation.x += (-0.5 * moving - p.bag.rotation.x) * k;
    p.bag.position.z += (-0.28 - 0.22 * moving - p.bag.position.z) * k;
  }

  // —— 行李过机：旅客的箱子放倒在滚筒上，从入口滑到出口 ——
  let bag = null;
  let flash = null;
  let ringing = null; // 来电：下一声铃响的倒计时
  function showScan(progress) {
    hall.screens[1].show((ctx, w, h) => drawXray(ctx, w, h, bag.items, { progress, label: progress < 1 ? '扫描中……' : '成像完成 · 请人工判读' }));
  }
  function moveBag(dt) {
    if (!bag || bag.t >= bag.dur) return;
    bag.t += dt;
    const k = Math.min(1, bag.t / bag.dur);
    const lift = THREE.MathUtils.smoothstep(Math.min(1, bag.t / bag.lift), 0, 1);
    const run = THREE.MathUtils.clamp((bag.t - bag.lift) / (bag.dur - bag.lift), 0, 1);
    const from = bag.from;
    bag.mesh.position.set(
      THREE.MathUtils.lerp(from.x, XR.x, lift),
      THREE.MathUtils.lerp(from.y, XR.belt + 0.1, lift) + Math.sin(lift * Math.PI) * 0.25,
      THREE.MathUtils.lerp(from.z, XR.z + 2.1, lift) - run * 3.5,
    );
    bag.mesh.rotation.set(-Math.PI / 2 * lift, 0, 0);
    const inside = Math.abs(bag.mesh.position.z - 0.35 - XR.z) < 1.1 && run > 0;
    hall.xrLamp.emissiveIntensity = inside ? 3 + Math.sin(bag.t * 22) * 2 : 0.15;
    if (Math.floor(run * 24) !== bag.frame) { bag.frame = Math.floor(run * 24); if (run > 0.2) showScan(Math.min(0.99, (run - 0.2) / 0.8)); }
    if (k >= 1) {
      hall.xrLamp.emissiveIntensity = 0.15;
      showScan(1);
      const done = bag.done; bag.done = null; done?.();
    }
  }
  // 箱子还给旅客
  function returnBag() {
    if (!bag) return;
    if (bag.done) sfx?.beltStop();
    const { owner, mesh } = bag;
    owner.group.add(mesh);
    mesh.position.set(0.3, 0, -0.3);
    mesh.rotation.set(0, 0, 0);
    bag = null;
    hall.xrLamp.emissiveIntensity = 0.15;
    hall.screens[1].text([{ text: 'X 光机  待机', size: 34, color: '#93c5fd' }], '#08131f');
  }

  function updateCrowd(dt, t) {
    for (const p of still) animate(p, 0, dt, t);
    robot.update(t);
    // 机器人巡游，检查员靠近时停下来面向他
    const rp = robot.group.position;
    const to = player.group.position;
    if (!seated && Math.hypot(to.x - rp.x, to.z - rp.z) < 2.2) turn(robot.group, Math.atan2(to.x - rp.x, to.z - rp.z), dt * 0.4);
    else {
      const [x, z] = ROBOT_ROUTE[robot.leg];
      const d = Math.hypot(x - rp.x, z - rp.z);
      if (d < 0.08) robot.leg = (robot.leg + 1) % ROBOT_ROUTE.length;
      else {
        turn(robot.group, Math.atan2(x - rp.x, z - rp.z), dt * 0.35);
        const step = Math.min(d, 0.65 * dt);
        rp.x += ((x - rp.x) / d) * step; rp.z += ((z - rp.z) / d) * step;
      }
    }
    // 2 号窗口：隔一段时间放行一位，再从正门进来一位
    groupTimer -= dt;
    if (groupTimer <= 0) {
      groupTimer = 15;
      const first = group.filter(p => !p.leaving)[0];
      if (first && !first.path.length) {
        first.leaving = true;
        first.path = route(GROUP_ROUTE);
        group.push(group.shift());
        group.filter(p => !p.leaving).forEach((p, i) => { p.path = [new THREE.Vector3(12, 0, 1.9 + i * 1.35)]; });
      }
    }
    for (const p of group) {
      trail(p, dt);
      if (!walk(p, dt, t, 1.35)) continue;
      if (p.leaving) {
        p.leaving = false;
        p.group.position.set(0.7, 0, 15.6);
        const ahead = group.filter(o => o !== p && !o.leaving).length;
        p.path = route([[0.7, 12.6], [4.9, 11], [9.4, 9.5], [12, 9], [12, 1.9 + ahead * 1.35]]);
      } else turn(p.group, Math.PI, dt);
    }
    // 访客在咨询台和申报机之间走动
    if (walk(visitor, dt, t, 1.15)) {
      turn(visitor.group, VISIT[visitor.stop][2], dt);
      visitor.wait -= dt;
      if (visitor.wait <= 0) { visitor.wait = 8; visitor.stop = 1 - visitor.stop; visitor.path = route([VISIT[visitor.stop]]); }
    }
  }

  function movePlayer(dt, t) {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    let speed = 0;
    const pos = player.group.position;
    if (f || s) goal = null;
    if (goal && Math.hypot(goal.x - pos.x, goal.z - pos.z) < 0.15) goal = null;
    if (f || s || goal) {
      opening = 0;
      const fx = -Math.sin(view.yaw); const fz = -Math.cos(view.yaw);
      let mx = goal ? goal.x - pos.x : fx * f + Math.cos(view.yaw) * s;
      let mz = goal ? goal.z - pos.z : fz * f - Math.sin(view.yaw) * s;
      const len = Math.hypot(mx, mz); mx /= len; mz /= len;
      speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6 : 3.3;
      const from = { x: pos.x, z: pos.z };
      const nx = pos.x + mx * speed * dt;
      const nz = pos.z + mz * speed * dt;
      if (!blocked(nx, pos.z)) pos.x = nx;
      if (!blocked(pos.x, nz)) pos.z = nz;
      turn(player.group, Math.atan2(mx, mz), dt);
      if (goal) {
        // 镜头慢慢转到身后；被挡住走不动时放弃
        const diff = Math.atan2(-mx, -mz) - view.yaw;
        if (!drag) view.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 1.2));
        if (Math.hypot(pos.x - from.x, pos.z - from.z) < speed * dt * 0.2) goal = null;
      }
      stride += speed * dt;
      if (stride > (speed > 4 ? 1.25 : 0.78)) { stride = 0; sfx?.step(); }
    }
    animate(player, speed, dt, t);
    const spot = nearSpot();
    if (nearChair()) setPrompt('坐进查验窗口，开始值班', true);
    else if (spot) setPrompt('查看：' + spot.label, true);
    else setPrompt(player.group.position.distanceTo(CHAIR) < 5 ? '从亭子后方走进 1 号窗口' : '');
  }

  function moveStamp(dt) {
    if (!stampAnim) return;
    stampAnim.t += dt;
    const k = Math.min(1, stampAnim.t / 0.9);
    // 0~0.4 抬起移到文件上方，0.4~0.55 落下，0.55~0.7 抬起，0.7~1 回到印台
    const from = k < 0.7 ? STAMP_REST : STAMP_PAPER;
    const to = k < 0.7 ? STAMP_PAPER : STAMP_REST;
    const m = k < 0.4 ? k / 0.4 : k < 0.7 ? 1 : (k - 0.7) / 0.3;
    deskStamp.position.lerpVectors(from, to, THREE.MathUtils.smoothstep(m, 0, 1));
    deskStamp.position.y += k < 0.4 ? Math.sin(m * Math.PI / 2) * 0.12 : k < 0.55 ? 0.12 * (1 - (k - 0.4) / 0.15) : k < 0.7 ? 0.12 * ((k - 0.55) / 0.15) : Math.sin((1 - m) * Math.PI / 2) * 0.12;
    if (!stampAnim.pressed && k >= 0.55) {
      stampAnim.pressed = true;
      sfx?.stamp();
      const key = stampAnim.verdict === 'block' ? 'block' : 'pass';
      marks[key] ??= new THREE.MeshBasicMaterial({ map: markTexture(key === 'pass'), transparent: true, depthWrite: false });
      clearMark();
      mark = new THREE.Mesh(new THREE.CircleGeometry(0.06, 28), marks[key]);
      mark.rotation.set(-Math.PI / 2, 0, Math.PI + 0.25 - Math.random() * 0.5);
      mark.position.set(STAMP_PAPER.x, STAMP_PAPER.y + 0.001, STAMP_PAPER.z);
      scene.add(mark);
    }
    if (k >= 1) { deskStamp.position.copy(STAMP_REST); stampAnim = null; }
  }

  // 镜头从人物身后拉远时，遇到立柱或房间就停在前面
  function clearDistance(p, dx, dy, dz, dist) {
    for (let d = 0.3; d < dist; d += 0.15) {
      const x = p.x + dx * d, y = 1.5 + dy * d, z = p.z + dz * d;
      if (y > 5.7 || Math.abs(x) > HALL.x - 0.3 || Math.abs(z) > HALL.z - 0.3 || TALL.some(([a, b, c, e, low = 0]) => x > a && x < b && z > c && z < e && y > low && y < (low ? 3.3 : 4.4))) return Math.max(0.2, d - 0.35);
    }
    return dist;
  }
  const panelWidth = w => (w < 820 ? 380 : 460);
  function moveCamera(dt) {
    const { clientWidth: w, clientHeight: h } = canvas;
    let k = 1 - Math.exp(-dt * 6);
    if (seated) {
      camPos.set(0.85, 1.86, -1.35);
      camTarget.set(0.05, 1.2, 1.9);
      if (w < 640) { camPos.set(0.8, 1.95, -1.9); camTarget.x = 0; }
    } else {
      const p = player.group.position;
      const cp = Math.cos(view.pitch);
      const dir = [Math.sin(view.yaw) * cp, Math.sin(view.pitch), Math.cos(view.yaw) * cp];
      const d = clearDistance(p, ...dir, view.dist);
      camTarget.set(p.x, 1.5, p.z);
      camPos.set(p.x + dir[0] * d, 1.5 + dir[1] * d, p.z + dir[2] * d);
    }
    if (opening > 0) { opening -= dt; k = 1 - Math.exp(-dt * (0.35 + 2.4 * (1 - opening / 3.2) ** 2)); }
    camera.position.lerp(camPos, k);
    look.lerp(camTarget, k);
    camera.lookAt(look);
    // 贴近镜头的人和机器人暂时隐藏，避免挡住视线
    for (const g of [robot.group, visitor.group]) g.visible = Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) > 1.4;
    // 背靠墙时镜头会贴到自己身上，此时隐藏人物，改为从眼睛的位置看出去
    player.group.visible = seated || Math.hypot(player.group.position.x - camera.position.x, player.group.position.z - camera.position.z) > 0.75;
    // 面板打开时把画面中心移到未被遮住的一侧，保证看得见旅客
    shift += ((seated && current ? 1 : 0) - shift) * k;
    if (shift > 0.002) {
      const bottom = w < 640;
      camera.setViewOffset(w, h, bottom ? 0 : shift * (panelWidth(w) + 12) / 2, bottom ? shift * h * 0.15 : 0, w, h);
    } else if (camera.view?.enabled) camera.clearViewOffset();
  }

  function update(dt, t) {
    if (!seated) movePlayer(dt, t);
    else {
      setPrompt(current ? '' : npcs.some(n => n.state === 'queue' || n.state === 'toCounter') ? '旅客正在走向窗口……' : '今天的旅客已全部办理完毕');
      if (player.rig) {
        if (player.stamping) player.stamping = Math.max(0, player.stamping - dt);
        player.rig.pose.stamp = Math.sin(((player.stamping || 0) / 0.6) * Math.PI);
        animate(player, 0, dt, t);
      } else if (player.stamping) {
        player.stamping = Math.max(0, player.stamping - dt);
        player.arms[1].rotation.x = -Math.sin((player.stamping / 0.6) * Math.PI) * 1.4 - 0.5;
      } else player.arms.forEach(a => { a.rotation.x += (-0.6 - a.rotation.x) * 0.1; });
    }

    for (const n of npcs) {
      if (n.state === 'gone') continue;
      trail(n, dt);
      if (n.state === 'queue') {
        if (walk(n, dt, t, 1.3)) turn(n.group, Math.PI, dt);
      } else if (n.state === 'toCounter') {
        if (walk(n, dt, t, 1.4)) { n.state = 'atCounter'; current = n; onArrive?.(n.id); }
      } else if (n.state === 'atCounter') {
        if (n.rig && n.nodding) { n.nodding = Math.max(0, n.nodding - dt); n.rig.pose.nod = n.nodding / 1.1; }
        animate(n, 0, dt, t);
        turn(n.group, Math.PI, dt);
      } else if (n.state === 'reacting') {
        n.react -= dt;
        if (n.rig) n.rig.pose[n.verdict === 'pass' ? 'nod' : 'shake'] = Math.max(0, n.react / 1.1);
        animate(n, 0, dt, t);
        if (n.react <= 0) n.state = 'leaving';
      } else if (walk(n, dt, t, n.verdict === 'pass' ? 1.7 : 1.2)) {
        n.state = 'gone';
        scene.remove(n.group);
      }
    }
    updateCrowd(dt, t);
    moveBag(dt);
    moveStamp(dt);
    if (ringing !== null) {
      ringing -= dt;
      if (ringing <= 0) { ringing = 2.6; sfx?.ring(); }
      hall.phone.rotation.z = !reducedMotion && ringing > 1.6 ? Math.sin(t * 70) * 0.09 : 0;
    }
    if (flash) {
      flash.t -= dt;
      flash.mat.emissiveIntensity = flash.base + Math.max(0, flash.t) * 3 * (0.5 + 0.5 * Math.sin(t * 18));
      if (flash.t <= 0) { flash.mat.emissiveIntensity = flash.base; flash = null; }
    }
    for (const s of spots) {
      if (!s.marker.visible) continue;
      if (s.moving) s.marker.position.set(robot.group.position.x, 0, robot.group.position.z);
      s.marker.position.y = s.y + Math.sin(t * 2.2) * 0.05;
      s.marker.rotation.y = t * 1.4;
    }
    hall.update(dt, t, [player, visitor, ...group, ...npcs.filter(n => n.state === 'leaving')].map(p => p.group.position));
    moveCamera(dt);
  }

  // —— 渲染 ——
  const effects = createEffects(renderer, scene, camera, {
    size: [HALL.x * 2 + 1, HALL.z * 2 + 1],
    onDowngrade: () => { setQuality('low'); onQuality?.('low'); },
  });
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const interval = now - last;
    last = now;
    if (!visible || document.hidden) return;
    const dt = Math.min(interval / 1000, 0.05);
    elapsed += dt;
    update(dt, elapsed);
    effects.render(dt, interval);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    effects.setSize(w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement);
  const io = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; });
  io.observe(canvas);

  // 流畅模式下阴影只算一次，人物改用脚下的圆形淡影
  function setQuality(q) {
    const high = q === 'high';
    for (const p of [player, visitor, ...still, ...group, ...npcs]) p.group.traverse(m => { if (m.userData.blob) m.visible = !high; else if (m.isMesh) m.castShadow = high; });
    robot.group.traverse(m => { if (m.isMesh) m.castShadow = high; });
    effects.setQuality(q);
  }
  resize();
  setQuality(quality);
  frame();

  return {
    seat: () => { if (!seated) setSeated(true); },
    interact,
    stamp(verdict) { player.stamping = 0.6; stampAnim = { t: 0, verdict, pressed: false }; sfx?.resume(); },
    // 询问时旅客点头回应
    talk() { if (current) current.nodding = reducedMotion ? 0 : 1.1; },
    // 把当前案件显示在查验系统屏幕上
    showCase(lines, bg) { hall.screens[0].text(lines, bg); },
    // 情境提示：phone 电话响铃，直到接听；alarm 系统报警；空值表示停止
    cue(kind) {
      ringing = kind === 'phone' ? 0.6 : null;
      hall.phone.rotation.z = 0;
      if (kind !== 'alarm') return;
      sfx?.alarm();
      flash = { mat: hall.alarm, base: 0.3, t: 2.4 };
    },
    // 当前旅客的行李过机，done 在箱子到达出口时调用
    scanBag(items, done) {
      if (!current) return;
      returnBag();
      const owner = current;
      scene.attach(owner.bag);
      if (owner.rig) owner.rig.pose.pull = 0;
      sfx?.beltStart();
      bag = { owner, items, mesh: owner.bag, from: owner.bag.position.clone(), t: 0, frame: -1, lift: reducedMotion ? 0.005 : 0.6, dur: reducedMotion ? 0.01 : 3.2, done: () => { sfx?.beltStop(); done?.(); } };
    },
    // 当前旅客离开：pass 走放行闸机，block 被拦截、review 去复查，back 从正门返回
    dismiss(verdict) {
      if (!current) return;
      const n = current;
      current = null;
      n.state = 'reacting';
      n.verdict = verdict;
      n.react = reducedMotion ? 0 : 1.1;
      returnBag();
      if (n.rig) Object.assign(n.rig.pose, { pull: 1, nod: 0 });
      clearMark();
      ringing = null;
      n.path = route(ROUTES[verdict]);
      if (verdict === 'pass') { sfx?.pass(); flash = { mat: hall.gate, base: 1, t: 1.4 }; }
      if (verdict === 'block') { sfx?.block(); flash = { mat: hall.alarm, base: 0.3, t: 2.4 }; }
      hall.screens[0].text(IDLE_SCREEN);
      // 等前一位旅客点头 / 摇头后离开窗口，再叫下一位
      setTimeout(callNext, reducedMotion ? 300 : 1700);
    },
    // 查看巡岗卡片时停止响应键盘，场景照常运行
    setPaused(value) { paused = value; keys.clear(); },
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
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('wheel', onWheel);
      effects.dispose();
      disposeTree(scene);
      Object.values(marks).forEach(m => { m.map.dispose(); m.dispose(); });
      captured.dispose();
      hall.sun.shadow.map?.dispose();
      sfx?.dispose();
      renderer.dispose();
    },
  };
}
