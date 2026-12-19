// 骨骼动画角色：Kenney "Animated Characters Protagonists"（CC0，www.kenney.nl），
// 模型与动画在 public/models/kenney/。两种体型共用一套骨骼与贴图布局，
// 外观由 canvas 现场绘制的皮肤贴图决定，不使用原包的皮肤图片。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = (import.meta.env?.BASE_URL || '/') + 'models/kenney/';
// 两种体型都是写实比例（约 5.5 头身），按目标身高缩放
const BODIES = { male: { file: 'character-large.glb', height: 1.76 }, female: { file: 'character-feminine.glb', height: 1.64 } };
const CLIPS = { idle: 'idle.glb', walk: 'walk.glb', run: 'run.glb' };
// 动画自然速度（米/秒），用来让步频和移动速度一致
const WALK_SPEED = 1.35;
const RUN_SPEED = 4.6;

// 同一页面只加载一次，切换天数时复用
let cache;
export function loadCharacters() {
  cache ??= fetchCharacters().catch(error => { cache = undefined; throw error; });
  return cache;
}
async function fetchCharacters() {
  const loader = new GLTFLoader();
  const load = file => loader.loadAsync(BASE + file);
  const [male, female, ...clipFiles] = await Promise.all([
    load(BODIES.male.file), load(BODIES.female.file), ...Object.values(CLIPS).map(load),
  ]);
  const clips = {};
  Object.keys(CLIPS).forEach((name, i) => {
    const clip = clipFiles[i].animations.find(a => !/Targeting Pose/i.test(a.name));
    if (clip) clips[name] = inPlace(clip);
  });
  if (!clips.idle || !clips.walk) throw new Error('角色动画缺失');
  return { bodies: { male, female }, clips };
}

// 去掉根骨骼的水平位移，人物位置由游戏逻辑控制
function inPlace(clip) {
  for (const track of clip.tracks) {
    if (!/^(HipsCtrl|Root)\.position$/.test(track.name)) continue;
    const v = track.values;
    const x0 = v[0], z0 = v[2];
    for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
  }
  return clip;
}

// —— 皮肤贴图 ——
// 坐标按 1024 布局书写，实际画在 512 画布上：
// 头部 (0,0)-(639,490)，衣服 (0,490)-(639,1024)（中间躯干、两侧袖子），
// 鞋 (639,0)-(824,524)，手 (824,134)-(1024,524)，前臂 (639,524)-(1024,764)，裤子 (611,764)-(1024,1024)。
const shade = (hex, k) => {
  const c = new THREE.Color(hex);
  return '#' + (k < 0 ? c.lerp(new THREE.Color('#000'), -k) : c.lerp(new THREE.Color('#fff'), k)).getHexString();
};

export function paintSkin(look) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.scale(0.5, 0.5);
  const fill = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const skin = look.skin || '#e0b48f';
  const shirt = look.shirt || '#4b5563';
  const sleeve = look.sleeve || shirt;
  const pants = look.pants || '#2b2f3a';
  const shoes = look.shoes || '#1f1f24';
  const hair = look.hair || '#1a1a1a';

  fill(skin, 0, 0, 1024, 1024);

  // 头部
  if (look.hijab) {
    fill(look.hijab, 0, 0, 640, 490);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.ellipse(320, 228, 78, 92, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = shade(look.hijab, -0.18); ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(320, 228, 82, 96, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    const long = look.hairStyle === 'long';
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(640, 0); ctx.lineTo(640, long ? 470 : 315);
    ctx.quadraticCurveTo(560, long ? 420 : 300, 468, 212);
    ctx.lineTo(402, long ? 300 : 248); ctx.lineTo(398, 168);
    ctx.quadraticCurveTo(322, 128, 244, 168);
    ctx.lineTo(240, long ? 300 : 248); ctx.lineTo(174, 212);
    ctx.quadraticCurveTo(80, long ? 420 : 300, 0, long ? 470 : 315);
    ctx.closePath(); ctx.fill();
    // 耳朵
    ctx.fillStyle = shade(skin, -0.08);
    for (const x of [186, 454]) { ctx.beginPath(); ctx.ellipse(x, 236, 16, 24, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // 五官
  ctx.fillStyle = '#1b1410';
  for (const x of [288, 354]) { ctx.beginPath(); ctx.ellipse(x, 222, 9, 11, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = look.hijab ? '#2a1d16' : shade(hair, -0.1); ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const [a, b] of [[270, 304], [338, 372]]) { ctx.beginPath(); ctx.moveTo(a, 200); ctx.quadraticCurveTo((a + b) / 2, 192, b, 200); ctx.stroke(); }
  ctx.fillStyle = shade(skin, -0.14);
  ctx.beginPath(); ctx.ellipse(321, 248, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade(skin, -0.38); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(306, 272); ctx.quadraticCurveTo(321, look.frown ? 266 : 280, 336, 272); ctx.stroke();
  if (look.glasses) {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5;
    for (const x of [288, 354]) ctx.strokeRect(x - 24, 206, 48, 32);
    ctx.beginPath(); ctx.moveTo(312, 220); ctx.lineTo(330, 220); ctx.stroke();
  }

  // 衣服：躯干与袖子
  fill(shirt, 0, 490, 640, 534);
  fill(sleeve, 0, 490, 152, 534);
  fill(sleeve, 491, 490, 149, 534);
  fill(shade(shirt, -0.25), 0, 995, 640, 29); // 下摆
  const style = look.outfit || 'tee';
  if (style === 'uniform' || style === 'suit') {
    // 翻领 + 内衬衬衫 + 领带
    ctx.fillStyle = style === 'uniform' ? '#dbe7f3' : '#f8fafc';
    ctx.beginPath(); ctx.moveTo(262, 720); ctx.lineTo(380, 720); ctx.lineTo(321, 860); ctx.closePath(); ctx.fill();
    ctx.fillStyle = style === 'uniform' ? '#14284a' : (look.tie || '#8b1e2d');
    ctx.beginPath(); ctx.moveTo(312, 728); ctx.lineTo(330, 728); ctx.lineTo(336, 820); ctx.lineTo(321, 846); ctx.lineTo(306, 820); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(shirt, -0.18);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(321 + s * 60, 712); ctx.lineTo(321 + s * 90, 720); ctx.lineTo(321 + s * 6, 868); ctx.closePath(); ctx.fill();
    }
    if (style === 'uniform') {
      ctx.fillStyle = '#f4c542';
      for (const y of [890, 930, 970]) { ctx.beginPath(); ctx.arc(321, y, 7, 0, Math.PI * 2); ctx.fill(); }
      // 胸徽与臂章
      ctx.beginPath(); ctx.arc(392, 800, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.arc(392, 800, 10, 0, Math.PI * 2); ctx.fill();
      for (const x of [40, 530]) { fill('#c8102e', x, 600, 70, 46); fill('#f4c542', x + 8, 608, 54, 8); }
    }
  } else if (style === 'shirt') {
    ctx.fillStyle = shade(shirt, 0.25);
    ctx.beginPath(); ctx.moveTo(280, 716); ctx.lineTo(362, 716); ctx.lineTo(321, 770); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(shirt, -0.3);
    for (const y of [800, 850, 900, 950]) { ctx.beginPath(); ctx.arc(321, y, 5, 0, Math.PI * 2); ctx.fill(); }
    fill(shade(shirt, -0.12), 318, 770, 6, 225);
  } else {
    // T 恤：圆领 + 胸前图案
    ctx.strokeStyle = shade(shirt, -0.22); ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(321, 712, 46, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    if (look.print) {
      ctx.fillStyle = look.print;
      ctx.beginPath(); ctx.arc(321, 860, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.arc(321, 860, 22, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 前臂：长袖覆盖，短袖露出皮肤
  if (look.longSleeve ?? (style === 'uniform' || style === 'suit' || style === 'shirt')) fill(sleeve, 639, 524, 385, 240);
  // 鞋
  fill(shoes, 639, 0, 385, 134);
  fill(shoes, 639, 134, 185, 390);
  ctx.fillStyle = shade(shoes, 0.18);
  for (const y of [150, 325]) ctx.fillRect(690, y + 10, 90, 14);
  // 裤子与腰带
  fill(pants, 611, 764, 413, 260);
  fill(shade(pants, -0.35), 611, 896, 413, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false; // glTF 的 UV 原点在左上角
  tex.anisotropy = 4;
  return tex;
}

// —— 组装角色 ——
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const axis = new THREE.Vector3();

// 绕角色自身的轴旋转骨骼（默认左右轴 x，负角度把下垂的肢体向前抬；传 Y 轴则左右转动）
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
function bend(bone, root, angle, local = X_AXIS) {
  if (!bone || !angle) return;
  axis.copy(local).applyQuaternion(root.getWorldQuaternion(tmpQ2));
  const parentQ = bone.parent.getWorldQuaternion(tmpQ2).clone();
  const worldQ = bone.getWorldQuaternion(tmpQ);
  worldQ.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
  bone.quaternion.copy(parentQ.invert().multiply(worldQ));
  bone.updateMatrixWorld(true);
}

export function createCharacter(assets, look, { props } = {}) {
  const kind = look.body || (look.hijab || look.hairStyle === 'long' ? 'female' : 'male');
  const source = assets.bodies[kind];
  const model = cloneSkinned(source.scene);
  const box = new THREE.Box3().setFromObject(source.scene);
  const scale = BODIES[kind].height / (box.max.y - box.min.y);
  model.scale.setScalar(scale);

  const material = new THREE.MeshStandardMaterial({ map: paintSkin(look), roughness: 0.78, metalness: 0 });
  model.traverse(o => {
    if (o.isMesh) { o.material = material; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });

  const group = new THREE.Group();
  group.add(model);
  const bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const [name, clip] of Object.entries(assets.clips)) {
    const action = mixer.clipAction(clip);
    action.play();
    action.setEffectiveWeight(name === 'idle' ? 1 : 0);
    actions[name] = action;
  }

  // nod / shake 为 0~1 的剩余时长比例，用于放行点头、拦截摇头；pull 为左手向后拉行李箱
  const pose = { hold: Boolean(look.item), seated: false, stamp: 0, desk: false, nod: 0, shake: 0, pull: 0 };
  const weights = { idle: 1, walk: 0, run: 0 };

  function update(speed, dt) {
    const run = actions.run ? THREE.MathUtils.clamp((speed - 3.2) / 1.6, 0, 1) : 0;
    const move = pose.seated ? 0 : THREE.MathUtils.clamp(speed / 0.6, 0, 1);
    const target = { idle: 1 - move, walk: move * (1 - run), run: move * run };
    const k = 1 - Math.exp(-dt * 10);
    for (const name of Object.keys(actions)) {
      weights[name] += ((target[name] ?? 0) - weights[name]) * k;
      actions[name].setEffectiveWeight(weights[name]);
    }
    if (speed > 0.05) {
      actions.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / WALK_SPEED, 0.6, 1.8));
      actions.run?.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / RUN_SPEED, 0.7, 1.5));
    }
    mixer.update(dt);
    group.updateMatrixWorld(true);
    applyPose();
  }

  // 在动画结果上叠加姿势：坐姿、手持物品、盖章
  function applyPose() {
    if (pose.seated) {
      bend(bones.LeftUpLeg, group, -1.5); bend(bones.RightUpLeg, group, -1.5);
      bend(bones.LeftLeg, group, 1.5); bend(bones.RightLeg, group, 1.5);
    }
    if (pose.desk || pose.stamp) {
      bend(bones.LeftArm, group, -0.7); bend(bones.LeftForeArm, group, -0.35);
      bend(bones.RightArm, group, -0.7 - pose.stamp * 0.8); bend(bones.RightForeArm, group, -0.35 + pose.stamp * 0.3);
    } else if (pose.hold) {
      bend(bones.RightArm, group, -0.45); bend(bones.RightForeArm, group, -0.95);
    }
    if (pose.pull && !pose.seated && !pose.desk) { bend(bones.LeftArm, group, 0.42 * pose.pull); bend(bones.LeftForeArm, group, 0.12 * pose.pull); }
    if (pose.nod) bend(bones.Head, group, Math.sin(pose.nod * Math.PI * 4) * 0.22 * pose.nod);
    if (pose.shake) bend(bones.Head, group, Math.sin(pose.shake * Math.PI * 6) * 0.35 * pose.shake, Y_AXIS);
  }

  // 帽子与手持物品挂到骨骼上：先摆好姿势，在世界坐标里放置，再 attach 保持相对位置
  // 帽子在绑定姿势（直立 T 字）下按头顶高度放置；手持物品在持物姿势下按手的位置放置
  const headTop = BODIES[kind].height;
  const attach = (boneName, object, [x, y, z]) => {
    const bone = bones[boneName];
    if (!bone || !object) return;
    object.position.set(x, y, z);
    group.add(object);
    group.updateMatrixWorld(true);
    bone.attach(object);
  };
  group.updateMatrixWorld(true);
  if (props?.cap) attach('Head', props.cap, [0, headTop - 0.07, 0.04]);
  // 错开每个人的动作相位，避免整齐划一
  mixer.setTime(Math.random() * 2);
  update(0, 0);
  if (props?.item) {
    const hand = new THREE.Vector3();
    bones.RightHand?.getWorldPosition(hand);
    attach('RightHand', props.item, [hand.x, hand.y - 0.04, hand.z + 0.08]);
  }

  return { group, pose, update, kind, height: headTop, rig: true };
}
