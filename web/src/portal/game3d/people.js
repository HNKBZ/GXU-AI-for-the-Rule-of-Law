// 场上的人：检查员、旅客、场内人群和导览机器人。
// 人物优先使用骨骼动画模型（characters.js），模型加载失败时退回几何体小人。
import * as THREE from 'three';
import { createCharacter } from './characters.js';
import { bake } from './kit.js';
import { FONT, paint } from './textures.js';

export function createPeople(kit, characters) {
  const { mat, add, box, rbox, cyl } = kit;
  const blobGeo = new THREE.CircleGeometry(0.42, 24);
  const blobMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false });
  // 手里的海报：漓江山水
  let posterMat = null;
  const poster = () => (posterMat ??= new THREE.MeshStandardMaterial({ roughness: 0.6, map: paint(384, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#8fcbe6'); sky.addColorStop(0.6, '#eaf4ee'); sky.addColorStop(1, '#4e9db8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    [['#8ab7a4', 0.5, 70], ['#4d8f6e', 0.58, 95], ['#2f6249', 0.68, 80]].forEach(([c, y, peak], k) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h * 0.74);
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, h * y - Math.max(0, Math.sin(x / 34 + k * 2)) ** 0.6 * peak);
      ctx.lineTo(w, h * 0.74); ctx.fill();
    });
    ctx.fillStyle = '#17405a'; ctx.font = `700 54px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('桂林山水', w / 2, 78);
    ctx.fillStyle = '#b3172e'; ctx.fillRect(0, h - 46, w, 46);
  }) }));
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
      poster: () => box(0.36, 0.48, 0.015, poster(), [0, 0.1, 0.03], null, holder),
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
      poster: () => box(0.42, 0.56, 0.02, poster(), [0, -0.52, 0.12], null, arms[1]),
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

  // 拉杆箱：放在人物左后方，行走时倾斜拖行
  function suitcase(color) {
    const g = new THREE.Group();
    const hard = mat(color, { roughness: 0.38 });
    const dark = mat('#1b1e23', { roughness: 0.5, metalness: 0.3 });
    const body = new THREE.Group(); g.add(body);
    rbox(0.4, 0.56, 0.23, 0.05, hard, [0, 0.36, 0], null, body);
    for (let i = -2; i <= 2; i++) box(0.018, 0.46, 0.245, hard, [i * 0.075, 0.36, 0], null, body);
    box(0.41, 0.012, 0.235, dark, [0, 0.4, 0], null, body);
    for (const x of [-0.15, 0.15]) for (const z of [-0.07, 0.07]) cyl(0.035, 0.035, 0.03, dark, [x, 0.035, z], null, body, 12).rotation.z = Math.PI / 2;
    for (const x of [-0.09, 0.09]) box(0.014, 0.4, 0.014, mat('#c4c9cf', { metalness: 0.9, roughness: 0.28 }), [x, 0.82, -0.08], null, body);
    rbox(0.22, 0.03, 0.035, 0.012, dark, [0, 1.02, -0.08], null, body);
    bake(g);
    return g;
  }
  function giveSuitcase(p, color) {
    const bag = suitcase(color);
    bag.position.set(0.3, 0, -0.3);
    p.group.add(bag);
    p.bag = bag;
    if (p.rig) p.rig.pose.pull = 1;
  }

  // 导览机器人“小法”
  function robot() {
    const g = new THREE.Group();
    const white = mat('#f1f3f5', { roughness: 0.3 });
    const red = mat('#c8102e', { roughness: 0.35 });
    cyl(0.27, 0.3, 0.12, mat('#1b1e23', { roughness: 0.45, metalness: 0.3 }), [0, 0.1, 0], null, g, 32);
    add(new THREE.LatheGeometry([[0, 0.14], [0.27, 0.14], [0.29, 0.3], [0.25, 0.62], [0.2, 0.86], [0.16, 0.94], [0, 0.95]].map(([a, b]) => new THREE.Vector2(a, b)), 40), white, [0, 0, 0], g);
    add(new THREE.TorusGeometry(0.262, 0.012, 8, 40), red, [0, 0.55, 0], g).rotation.x = Math.PI / 2;
    const head = new THREE.Group(); head.position.y = 1.13; g.add(head);
    rbox(0.42, 0.3, 0.26, 0.11, white, [0, 0, 0], null, head);
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const face = add(new THREE.PlaneGeometry(0.33, 0.206), new THREE.MeshBasicMaterial({ map: texture }), [0, 0, 0.131], head, false);
    face.material.color.setScalar(1.3); face.userData.live = true;
    const plate = document.createElement('canvas'); plate.width = 256; plate.height = 128;
    const pc = plate.getContext('2d');
    pc.fillStyle = '#c8102e'; pc.fillRect(0, 0, 256, 128); pc.fillStyle = '#fff'; pc.textAlign = 'center'; pc.font = `700 46px ${FONT}`; pc.fillText('小法', 128, 58); pc.font = `400 28px ${FONT}`; pc.fillText('普法导览', 128, 102);
    const plateTex = new THREE.CanvasTexture(plate); plateTex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ map: plateTex }), [0, 0.74, 0.232], g, false).rotation.x = -0.16;
    bake(g);
    let eyes = -1;
    function blink(closed) {
      if (eyes === closed) return;
      eyes = closed;
      ctx.fillStyle = '#07111f'; ctx.fillRect(0, 0, 256, 160); ctx.fillStyle = '#67e8f9'; ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (const x of [84, 172]) { ctx.beginPath(); ctx.ellipse(x, 70, 17, closed ? 3 : 23, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.beginPath(); ctx.arc(128, 100, 22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      texture.needsUpdate = true;
    }
    blink(0);
    return { group: g, head, update(t) { blink(t % 3.6 < 0.13 ? 1 : 0); } };
  }

  return { person, animate, giveSuitcase, robot };
}
