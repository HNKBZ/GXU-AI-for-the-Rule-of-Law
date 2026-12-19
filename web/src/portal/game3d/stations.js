// 查验窗口与 X 光安检机。参数 parts 由 hall.js 提供（材质、放置工具和场景根节点）。
import * as THREE from 'three';
import { bake } from './kit.js';
import { brocadeTexture, drawText } from './textures.js';

// 查验窗口。返回桌上两台显示器的画布（0 为查验系统，1 为 X 光图像）
export const IDLE_SCREEN = [{ text: '旅客查验系统', size: 40, color: '#f6d98b' }, { text: '等待旅客……', size: 30, bold: false }];

export function buildBooth(parts, x, no) {
  const { mat, add, box, rbox, cyl, sign, root, oak, steel, black, lamp, pane, live, small } = parts;
  const navy = mat('#1c2f4a', { roughness: 0.45 });
  const counter = mat('#e9e6df', { roughness: 0.22 });
  const g = new THREE.Group();
  g.position.x = x;
  root.add(g);

  // 台体：木饰面、壮锦饰条、踢脚灯带
  box(4.4, 0.98, 0.36, navy, [0, 0.56, 0.72], null, g);
  for (let i = 0; i < 34; i++) box(0.08, 0.72, 0.03, oak, [-2.1 + i * 0.127, 0.5, 0.915], null, g);
  add(new THREE.PlaneGeometry(4.4, 0.18), new THREE.MeshStandardMaterial({ map: brocadeTexture([12, 1]), roughness: 0.85 }), [0, 0.95, 0.935], g, false);
  box(4.3, 0.03, 0.05, lamp, [0, 0.09, 0.9], null, g).castShadow = false;
  rbox(4.56, 0.055, 0.72, 0.02, counter, [0, 1.08, 0.62], null, g);
  for (const s of [-1, 1]) {
    box(0.16, 1.05, 2.5, navy, [s * 2.2, 0.525, -0.35], null, g);
    box(0.22, 0.04, 2.56, counter, [s * 2.2, 1.07, -0.35], null, g);
    pane(2.5, 0.95, [s * 2.2, 1.57, -0.35], Math.PI / 2, g);
    box(0.03, 0.03, 2.5, steel, [s * 2.2, 2.06, -0.35], null, g);
    cyl(0.035, 0.035, 2.9, steel, [s * 2.2, 1.45, 0.82], null, g, 12);
  }
  // 正面玻璃，下方留递物口
  pane(4.3, 0.72, [0, 1.72, 0.86], 0, g);
  box(4.3, 0.025, 0.03, steel, [0, 2.09, 0.86], null, g);
  // 灯箱门头
  rbox(4.7, 0.46, 0.3, 0.06, black, [0, 2.95, 0.82], null, g);
  sign([{ text: no + ' 号查验窗口', size: 92 }], 2.4, 0.36, [-0.85, 2.95, 0.98], { w: 1024, h: 154, bg: '#a80e26', glow: 1.5 }, 0, g);
  sign([{ text: '正在受理', size: 92, color: '#86efac' }], 1.5, 0.36, [1.25, 2.95, 0.98], { w: 640, h: 154, bg: '#0b1220', glow: 1.5 }, 0, g);
  box(4.5, 0.03, 0.2, lamp, [0, 2.71, 0.8], null, g).castShadow = false;

  // 双屏
  const screens = [0.98, 1.56].map((mx, i) => {
    const m = live(new THREE.Group());
    m.position.set(x + mx, 1.11, 0.5); m.rotation.y = Math.PI + (i ? 0.42 : 0.2);
    root.add(m);
    rbox(0.52, 0.32, 0.025, 0.01, black, [0, 0.32, 0], null, m);
    box(0.05, 0.18, 0.03, black, [0, 0.1, -0.03], null, m);
    rbox(0.2, 0.015, 0.15, 0.006, black, [0, 0.008, -0.01], null, m);
    bake(m);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 308;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.49, 0.29), new THREE.MeshBasicMaterial({ map: texture }), [0, 0.32, 0.015], m, false);
    return {
      show(draw) { draw(canvas.getContext('2d'), canvas.width, canvas.height); texture.needsUpdate = true; },
      text(lines, bg = '#10233d') { this.show(ctx => drawText(ctx, lines, { w: 512, h: 308, bg })); },
    };
  });
  screens[0].text(IDLE_SCREEN);
  screens[1].text([{ text: 'X 光机  待机', size: 34, color: '#93c5fd' }], '#08131f');

  // 桌面用品
  const desk = new THREE.Group();
  g.add(desk);
  rbox(0.42, 0.022, 0.14, 0.008, black, [1.15, 1.12, 0.3], null, desk);
  rbox(0.07, 0.025, 0.11, 0.012, black, [0.82, 1.12, 0.32], null, desk);
  rbox(0.36, 0.05, 0.28, 0.015, mat('#d7dadd', { roughness: 0.4 }), [-0.62, 1.13, 0.5], null, desk);
  cyl(0.04, 0.035, 0.1, mat('#f4f1ea', { roughness: 0.3 }), [0.62, 1.16, 0.42], null, desk);
  // 案头法规：一排法律文本
  ['#a80e26', '#8f0b20', '#1c2f4a', '#a80e26', '#12603c', '#8f0b20', '#7a5a18', '#1c2f4a'].forEach((c, i) => {
    box(0.042, 0.24 - (i % 3) * 0.015, 0.17, mat(c, { roughness: 0.6 }), [-1.92 + i * 0.045, 1.22, 0.5], null, desk);
  });
  box(0.02, 0.2, 0.18, steel, [-1.55, 1.2, 0.5], null, desk);
  // 台灯
  cyl(0.07, 0.08, 0.02, black, [-1.32, 1.12, 0.62], null, desk);
  cyl(0.008, 0.008, 0.34, black, [-1.32, 1.28, 0.62], null, desk);
  rbox(0.3, 0.02, 0.05, 0.008, black, [-1.2, 1.45, 0.58], null, desk);
  box(0.27, 0.006, 0.035, lamp, [-1.2, 1.438, 0.58], null, desk);
  small(desk);
  // 值班电话：来电时听筒会震动
  rbox(0.2, 0.05, 0.18, 0.015, mat('#a80e26', { roughness: 0.35 }), [0.3, 1.13, 0.5], null, desk);
  const phone = live(new THREE.Group());
  phone.position.set(x + 0.3, 1.185, 0.5);
  root.add(phone);
  rbox(0.21, 0.028, 0.05, 0.012, black, [0, 0, 0], null, phone);
  for (const s of [-0.085, 0.085]) cyl(0.028, 0.03, 0.03, black, [s, -0.014, 0], null, phone, 16);

  // 办公椅
  const cz = -0.45;
  const fabric = mat('#2b3038', { roughness: 0.9 });
  rbox(0.5, 0.09, 0.5, 0.04, fabric, [0, 0.5, cz], null, g);
  rbox(0.46, 0.5, 0.07, 0.03, fabric, [0, 0.86, cz - 0.27], null, g);
  cyl(0.03, 0.03, 0.4, steel, [0, 0.27, cz], null, g, 10);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    box(0.05, 0.035, 0.3, steel, [Math.sin(a) * 0.15, 0.07, cz + Math.cos(a) * 0.15], null, g).rotation.y = a;
  }
  return { screens, phone };
}

export function buildXray(parts, at) {
  const { mat, box, rbox, cyl, sign, root, steel, small, live } = parts;
  const g = new THREE.Group();
  g.position.set(at.x, 0, at.z);
  root.add(g);
  const casing = mat('#d5d8da', { roughness: 0.4, metalness: 0.1 });
  rbox(1.16, 0.62, 2.3, 0.05, casing, [0, 0.45, 0], null, g);
  for (const s of [-1, 1]) rbox(0.18, 0.92, 2.3, 0.05, casing, [s * 0.52, 1.3, 0], null, g);
  rbox(1.22, 0.22, 2.3, 0.08, casing, [0, 1.82, 0], null, g);
  box(1.23, 0.1, 2.1, mat('#2b4d78', { roughness: 0.4 }), [0, 1.58, 0], null, g);
  box(0.86, 0.02, 4.4, mat('#17191c', { roughness: 0.95 }), [0, at.belt - 0.03, 0], null, g);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      box(0.05, 0.14, 1.1, steel, [e * 0.47, 0.86, s * 1.65], null, g);
      box(0.06, 0.8, 0.06, steel, [e * 0.45, 0.4, s * 2.1], null, g);
    }
    for (let i = 0; i < 9; i++) cyl(0.032, 0.032, 0.86, steel, [0, 0.885, s * (1.2 + i * 0.115)], null, g, 10).rotation.z = Math.PI / 2;
    // 铅帘
    for (let i = 0; i < 11; i++) box(0.072, 0.72, 0.012, mat(i % 2 ? '#23272d' : '#2c3138', { roughness: 0.9 }), [-0.39 + i * 0.078, 1.3, s * 1.12 + (i % 2) * 0.014], null, g);
  }
  const xrLamp = new THREE.MeshStandardMaterial({ color: '#7a1f10', emissive: '#ff6a2a', emissiveIntensity: 0.15 });
  live(cyl(0.05, 0.06, 0.12, xrLamp, [0.3, 1.99, 0.7], null, g));
  small(cyl(0.03, 0.03, 0.03, mat('#c8102e', { roughness: 0.4 }), [-0.62, 1.2, -0.9], null, g)).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    sign([{ text: '行李 X 光检查', size: 92 }, { text: 'BAGGAGE X-RAY', size: 46, bold: false }], 1.3, 0.34, [s * 0.617, 1.3, 0.1], { w: 1024, h: 268, bg: '#2b4d78', gap: 1.2 }, s * Math.PI / 2, g);
  }
  // 置物筐
  for (let i = 0; i < 5; i++) rbox(0.42, 0.07, 0.56, 0.03, mat('#8b98a5', { roughness: 0.6 }), [at.x + 0.95, 0.04 + i * 0.045, at.z + 1.6], null, root);
  return { xrLamp };
}
