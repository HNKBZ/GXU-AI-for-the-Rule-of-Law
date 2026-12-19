// X 光安检图像。按真实安检机的伪彩色习惯绘制：橙色为有机物，绿色为混合物，蓝色为金属，重叠处颜色加深。
// 面板里的透视图和 3D 场景中的显示器共用这一份绘制代码。
const ORGANIC = '#eda65a', MIXED = '#8fc07c', METAL = '#6f9fdc', DENSE = '#3a62a8';

const rect = (g, x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const disc = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const frame = (g, x, y, w, h, r, color, width = 3) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };

// 每种物品以 (0,0) 为中心，大约占 100×80
const SHAPES = {
  laptop(g) { rect(g, -56, -38, 112, 76, 6, '#bfe0b4'); frame(g, -56, -38, 112, 76, 6, METAL); rect(g, -46, -28, 52, 36, 3, MIXED); for (let i = 0; i < 3; i++) rect(g, -46 + i * 31, 14, 28, 16, 3, METAL); disc(g, 30, -10, 13, METAL); disc(g, 30, -10, 5, DENSE); },
  tablet(g) { rect(g, -34, -44, 68, 88, 7, '#c5e2bb'); frame(g, -34, -44, 68, 88, 7, METAL); rect(g, -22, -10, 44, 42, 3, METAL); rect(g, -20, -34, 26, 16, 2, MIXED); },
  phone(g) { rect(g, -20, -38, 40, 76, 7, '#b9dcae'); frame(g, -20, -38, 40, 76, 7, METAL); rect(g, -13, -8, 26, 36, 3, METAL); disc(g, 9, -26, 5, DENSE); },
  drive(g) { rect(g, -34, -46, 68, 92, 6, METAL); frame(g, -34, -46, 68, 92, 6, DENSE, 4); disc(g, 0, -10, 24, '#98bbe8'); disc(g, 0, -10, 7, DENSE); rect(g, -20, 24, 40, 14, 2, MIXED); },
  usb(g) { rect(g, -30, -10, 42, 20, 4, MIXED); rect(g, 12, -7, 18, 14, 1, DENSE); rect(g, -22, -5, 24, 10, 1, METAL); },
  sd(g) { rect(g, -14, -18, 28, 36, 3, MIXED); for (let i = 0; i < 5; i++) rect(g, -11 + i * 5, -15, 3, 9, 0, DENSE); },
  paper(g) { for (let i = 0; i < 4; i++) rect(g, -32 + i * 3, -44 + i * 3, 60, 82, 1, '#f9dcb6'); for (let i = 0; i < 3; i++) frame(g, -33, -30 + i * 26, 8, 6, 2, METAL, 2); },
  poster(g) { rect(g, -60, -15, 120, 30, 15, '#f3bf84'); rect(g, -60, -8, 120, 16, 8, ORGANIC); rect(g, -66, -15, 8, 30, 3, MIXED); rect(g, 58, -15, 8, 30, 3, MIXED); },
  box(g) { rect(g, -38, -34, 76, 68, 3, '#f4cb97'); frame(g, -38, -34, 76, 68, 3, METAL, 5); rect(g, -22, -20, 44, 40, 4, METAL); disc(g, 0, 0, 12, DENSE); },
  camera(g) { rect(g, -42, -26, 84, 54, 7, MIXED); rect(g, -16, -36, 32, 12, 3, METAL); disc(g, 0, 2, 23, METAL); disc(g, 0, 2, 14, '#a9c7ee'); disc(g, 0, 2, 6, DENSE); rect(g, 26, -18, 12, 36, 2, DENSE); },
  speaker(g) { rect(g, -24, -44, 48, 88, 22, '#b6d8a8'); disc(g, 0, -18, 17, METAL); disc(g, 0, -18, 8, DENSE); disc(g, 0, 20, 17, METAL); disc(g, 0, 20, 8, DENSE); },
  card(g) { rect(g, -26, -17, 52, 34, 3, '#f5c893'); rect(g, -18, -6, 12, 10, 1, METAL); },
  pill(g) { for (let j = 0; j < 2; j++) { rect(g, -38 + j * 40, -26, 36, 52, 3, '#f7d7ad'); for (let i = 0; i < 8; i++) disc(g, -29 + j * 40 + (i % 2) * 17, -17 + Math.floor(i / 2) * 12, 5, ORGANIC); } },
  cooler(g) { rect(g, -46, -38, 92, 76, 9, '#f3c48c'); frame(g, -46, -38, 92, 76, 9, MIXED, 6); for (let i = 0; i < 24; i++) rect(g, -35 + (i % 8) * 9, -26 + Math.floor(i / 8) * 19, 6, 15, 3, i % 3 ? ORGANIC : METAL); },
  cloth(g) { for (let i = 0; i < 4; i++) rect(g, -46 + i * 4, -36 + i * 9, 84, 42, 12, '#fadfbb'); },
  gun(g) { rect(g, -46, -20, 92, 22, 4, METAL); rect(g, -42, -15, 78, 7, 2, DENSE); g.save(); g.translate(26, 0); g.rotate(-0.2); rect(g, -13, 0, 26, 44, 5, METAL); rect(g, -8, 6, 16, 32, 3, MIXED); g.restore(); frame(g, -6, 2, 20, 16, 7, DENSE, 4); },
  tea(g) { rect(g, -42, -32, 84, 64, 5, '#f5c990'); disc(g, -4, 0, 27, ORGANIC); disc(g, -4, 0, 12, '#e08f3c'); frame(g, -42, -32, 84, 64, 5, '#dca264', 3); },
};
// 异常密集的内藏物，叠在可疑物品上
const DENSE_CORE = {
  tea(g) { g.fillStyle = '#2e4f8c'; g.beginPath(); g.moveTo(4, 24); g.bezierCurveTo(44, 22, 44, -22, 16, -26); g.bezierCurveTo(30, -8, 20, 10, 0, 12); g.fill(); },
  box(g) { rect(g, -16, -14, 32, 28, 3, '#2e4f8c'); },
  gun(g) { rect(g, -44, -17, 60, 10, 2, '#2e4f8c'); },
  pill(g) { rect(g, -30, -8, 60, 16, 3, '#d98a3a'); },
  cooler(g) { for (let i = 0; i < 5; i++) rect(g, -34 + i * 15, -24, 9, 48, 4, '#c9772b'); },
};

// items 为 BAGS 中的条目；progress 为 0~1 的扫描进度，未扫到的部分留白
export function drawXray(ctx, w, h, items, { progress = 1, label = '' } = {}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#f4f6f1'; ctx.fillRect(0, 0, w, h);
  ctx.beginPath(); ctx.rect(0, 0, w * progress, h); ctx.clip();
  ctx.globalCompositeOperation = 'multiply';

  // 箱体：拉杆、轮子、箱壳和衣物
  const pad = h * 0.07, x0 = w * 0.05, bw = w * 0.9, bh = h - pad * 2;
  rect(ctx, x0, pad, bw, bh, h * 0.1, '#fdecd2');
  frame(ctx, x0, pad, bw, bh, h * 0.1, '#e4ba82', h * 0.018);
  frame(ctx, x0 + bw * 0.012, pad + bh * 0.03, bw * 0.976, bh * 0.94, h * 0.08, '#b9cfe9', 2);
  for (const k of [0.36, 0.64]) rect(ctx, x0 + bw * 0.04, pad + bh * k - 3, bw * 0.92, 6, 3, '#c3d6ef');
  for (const y of [pad + bh * 0.12, pad + bh * 0.88]) { disc(ctx, x0 + bw - 3, y, h * 0.05, METAL); disc(ctx, x0 + bw - 3, y, h * 0.018, DENSE); }
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = 'rgba(250,206,150,.42)';
    ctx.beginPath(); ctx.ellipse(x0 + bw * (0.12 + i * 0.127), pad + bh * (i % 2 ? 0.3 : 0.7), bw * 0.1, bh * 0.2, i, 0, Math.PI * 2); ctx.fill();
  }

  const boxes = [];
  items.forEach(([kind, , , , dense], i) => {
    const cell = bw / items.length;
    const s = Math.min(cell / 142, bh / 125);
    const cx = x0 + cell * (i + 0.5), cy = pad + bh * (i % 2 ? 0.56 : 0.45);
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(i % 2 ? 0.14 : -0.11); ctx.scale(s, s);
    (SHAPES[kind] || SHAPES.box)(ctx);
    if (dense) (DENSE_CORE[kind] || DENSE_CORE.box)(ctx);
    ctx.restore();
    if (dense) boxes.push([cx - 66 * s, cy - 56 * s, 132 * s, 112 * s]);
  });

  // 密集区域由机器自动框出，只提示“看不清”，不代表违规
  ctx.globalCompositeOperation = 'source-over';
  ctx.setLineDash([h * 0.04, h * 0.025]);
  for (const [x, y, bx, by] of boxes) frame(ctx, x, y, bx, by, 4, '#d3222a', Math.max(2, h * 0.013));
  ctx.setLineDash([]);
  ctx.restore();

  if (progress < 1) { ctx.fillStyle = 'rgba(56,130,220,.75)'; ctx.fillRect(w * progress - 2, 0, 4, h); }
  if (label) {
    ctx.fillStyle = '#12304f'; ctx.fillRect(0, h - 30, w, 30);
    ctx.fillStyle = '#e8f1ff'; ctx.font = '600 17px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 12, h - 14);
  }
}
