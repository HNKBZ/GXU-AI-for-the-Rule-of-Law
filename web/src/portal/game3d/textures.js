// 边检站的程序化贴图：石材、木纹、壮锦纹样、窗外全景、楼宇立面和棕榈叶。全部用 canvas 现场绘制，不加载图片。
import * as THREE from 'three';

export const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

// 固定种子的随机数，保证每次打开场景一致
export function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function paint(w, h, draw, { repeat, data = false, aniso = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (!data) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

// 多行文字牌。lines 的每项可以是字符串或 { text, size, bold, color }
export function drawText(ctx, lines, { w, h, bg = '#c8102e', fg = '#fff', size = 72, align = 'center', pad = 40, gap = 1.35 }) {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  const list = Array.isArray(lines) ? lines : [lines];
  let y = (h - list.reduce((s, l) => s + (l.size || size) * gap, 0)) / 2;
  for (const line of list) {
    const s = line.size || size;
    ctx.font = `${line.bold === false ? 400 : 700} ${s}px ${FONT}`;
    ctx.fillStyle = line.color || fg;
    y += (s * gap) / 2;
    ctx.fillText(line.text ?? line, align === 'left' ? pad : w / 2, y);
    y += (s * gap) / 2;
  }
}
export const textTexture = (lines, opts = {}) => {
  const o = { w: 1024, h: 256, ...opts };
  return paint(o.w, o.h, ctx => drawText(ctx, lines, o));
};

// 抛光花岗岩：4×4 块地砖，颜色与粗糙度各一张
export function graniteTextures(repeat) {
  const size = 1024, n = 4, tile = size / n;
  const rand = random(7);
  const color = paint(size, size, ctx => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 196 + Math.round(rand() * 10 - 5);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 11})`;
      ctx.fillRect(i * tile, j * tile, tile, tile);
    }
    const tones = ['92,86,80', '226,220,210', '132,122,110', '204,186,162', '58,56,56'];
    for (let k = 0; k < 26000; k++) {
      ctx.fillStyle = `rgba(${tones[Math.floor(rand() * tones.length)]},${0.12 + rand() * 0.3})`;
      const r = 0.6 + rand() * rand() * 3;
      ctx.fillRect(rand() * size, rand() * size, r, r * (0.6 + rand()));
    }
    ctx.strokeStyle = 'rgba(96,90,84,.8)'; ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, size); ctx.moveTo(0, i * tile); ctx.lineTo(size, i * tile); ctx.stroke();
    }
  }, { repeat });
  const rough = paint(512, 512, ctx => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 58 + rand() * 26;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(i * 128, j * 128, 128, 128);
    }
    for (let k = 0; k < 60; k++) {
      const x = rand() * 512, y = rand() * 512, r = 20 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(120,120,120,.22)'); g.addColorStop(1, 'rgba(120,120,120,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, 512); ctx.moveTo(0, i * 128); ctx.lineTo(512, i * 128); ctx.stroke(); }
  }, { repeat, data: true });
  return { color, rough };
}

// 墙面石板：大块浅色洞石，横向细纹
export function travertineTexture(repeat) {
  const rand = random(21);
  return paint(1024, 1024, (ctx, w, h) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      const v = 214 + rand() * 12;
      ctx.fillStyle = `rgb(${v},${v - 7},${v - 20})`;
      ctx.fillRect(i * w / 2, j * h / 4, w / 2, h / 4);
    }
    for (let k = 0; k < 900; k++) {
      const y = rand() * h;
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '160,140,112' : '250,244,232'},${0.03 + rand() * 0.08})`;
      ctx.fillRect(rand() * w, y, 60 + rand() * 420, 0.8 + rand() * 3);
    }
    ctx.strokeStyle = 'rgba(120,108,92,.55)'; ctx.lineWidth = 2.5;
    for (let j = 0; j <= 4; j++) { ctx.beginPath(); ctx.moveTo(0, j * h / 4); ctx.lineTo(w, j * h / 4); ctx.stroke(); }
    for (let i = 0; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * w / 2, 0); ctx.lineTo(i * w / 2, h); ctx.stroke(); }
  }, { repeat });
}

export function woodTexture(base = [176, 128, 84], repeat) {
  const rand = random(33);
  return paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${base})`; ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 260; k++) {
      const x = rand() * w, dark = rand() > 0.45;
      ctx.strokeStyle = dark ? `rgba(84,50,24,${0.05 + rand() * 0.13})` : `rgba(255,226,186,${0.04 + rand() * 0.09})`;
      ctx.lineWidth = 0.6 + rand() * 3;
      const sway = 3 + rand() * 9, ph = rand() * 6;
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 24) ctx.lineTo(x + Math.sin(y / 90 + ph) * sway, y);
      ctx.stroke();
    }
  }, { repeat });
}

// 壮锦纹样：菱形、回字和锯齿的几何组合，红底金线配青、白
export function brocadeTexture(repeat) {
  return paint(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9d1226'; ctx.fillRect(0, 0, w, h);
    const diamond = (x, y, r, color) => {
      ctx.fillStyle = color; ctx.beginPath();
      // 锦纹是织出来的，边缘呈台阶状
      const step = r / 6;
      for (let i = -6; i <= 6; i++) { const half = r - Math.abs(i) * step; ctx.rect(x - half, y + i * step - step / 2, half * 2, step + 0.5); }
      ctx.fill();
    };
    for (let x = 0; x <= w; x += 128) {
      diamond(x, 128, 92, '#e3b04b'); diamond(x, 128, 78, '#7c0d1d'); diamond(x, 128, 62, '#1f6f78');
      diamond(x, 128, 46, '#f3e6c8'); diamond(x, 128, 32, '#b3172e'); diamond(x, 128, 15, '#f2c85b');
      for (const y of [44, 212]) { diamond(x + 64, y, 30, '#e3b04b'); diamond(x + 64, y, 20, '#14324a'); diamond(x + 64, y, 9, '#f3e6c8'); }
    }
    for (const y of [0, h - 16]) {
      ctx.fillStyle = '#14324a'; ctx.fillRect(0, y, w, 16);
      ctx.fillStyle = '#e3b04b';
      for (let x = 0; x < w; x += 16) ctx.fillRect(x, y + 4, 8, 8);
    }
  }, { repeat });
}

// 棕榈 / 散尾葵叶片，带透明通道
export function frondTexture() {
  const rand = random(5);
  return paint(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = h - 16 - t * (h - 50);
      const len = Math.sin(Math.PI * (0.16 + t * 0.8)) * 112;
      for (const s of [-1, 1]) {
        const g = 96 + rand() * 62;
        ctx.strokeStyle = `rgb(${44 + rand() * 34},${g},${42 + rand() * 24})`;
        ctx.lineWidth = 7 * (1 - t * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(w / 2, y);
        ctx.quadraticCurveTo(w / 2 + s * len * 0.55, y - len * 0.42, w / 2 + s * len, y - len * 0.5 + rand() * 12);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#7d8f4a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w / 2, h); ctx.lineTo(w / 2, 34); ctx.stroke();
  });
}

// 楼宇立面：一张图是一个 8 层 × 8 列的重复单元
export function facadeTextures(night) {
  const rand = random(11);
  const lit = Array.from({ length: 64 }, () => rand());
  const cell = (ctx, f) => { for (let i = 0; i < 64; i++) f(ctx, (i % 8) * 32, Math.floor(i / 8) * 32, lit[i]); };
  const map = paint(256, 256, ctx => {
    ctx.fillStyle = night ? '#2a3140' : '#c3cad1'; ctx.fillRect(0, 0, 256, 256);
    cell(ctx, (c, x, y, v) => {
      const g = c.createLinearGradient(0, y, 0, y + 32);
      g.addColorStop(0, night ? '#1a2230' : `hsl(208 ${30 + v * 18}% ${48 + v * 22}%)`);
      g.addColorStop(1, night ? '#10161f' : `hsl(206 28% ${36 + v * 16}%)`);
      c.fillStyle = g; c.fillRect(x + 3, y + 6, 26, 21);
    });
  }, { repeat: [1, 1] });
  const glow = paint(256, 256, ctx => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 256);
    if (night) cell(ctx, (c, x, y, v) => { if (v > 0.5) { c.fillStyle = v > 0.82 ? '#cfe3ff' : `rgb(255,${196 + v * 30},${120 + v * 40})`; c.fillRect(x + 4, y + 7, 24, 19); } });
  }, { repeat: [1, 1] });
  return { map, glow };
}

// 窗外远景：天空、云、喀斯特峰林和朦胧的城市轮廓。只画看得到的 210 度。
export function panoramaTexture(mode) {
  const pal = {
    morning: { sky: ['#4f93d1', '#9cc7ea', '#e4eef3'], cloud: '255,255,255', hills: ['#b5cbd8', '#96b4bf', '#76998f'], city: '#a6bac9', glow: null },
    dusk: { sky: ['#41538f', '#d98a6a', '#ffd79a'], cloud: '255,176,130', hills: ['#b98d8f', '#8e6c7f', '#5f4f68'], city: '#8a6c80', glow: '255,206,130' },
    night: { sky: ['#070c18', '#141d33', '#39405a'], cloud: '58,66,92', hills: ['#1d2538', '#171e2f', '#121826'], city: '#1b2336', glow: '255,170,90' },
  }[mode];
  const rand = random(mode.length * 31);
  return paint(4096, 1024, (ctx, w, h) => {
    const horizon = h * 0.8;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, pal.sky[0]); sky.addColorStop(0.62, pal.sky[1]); sky.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    if (mode === 'dusk') {
      const g = ctx.createRadialGradient(w * 0.62, horizon - 60, 10, w * 0.62, horizon - 60, 900);
      g.addColorStop(0, 'rgba(255,238,190,.95)'); g.addColorStop(0.08, 'rgba(255,214,140,.7)'); g.addColorStop(1, 'rgba(255,170,100,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, horizon);
    }
    // 云：每朵由多团柔边圆叠成，底部略平
    for (let c = 0; c < (mode === 'night' ? 26 : 20); c++) {
      const cx = rand() * w, cy = 90 + rand() * 440, span = 110 + rand() * 260, far = cy / 530;
      for (let i = 0; i < 34; i++) {
        const x = cx + (rand() - 0.5) * span * 2, off = 1 - Math.abs(x - cx) / span;
        const r = (16 + rand() * 46) * (0.5 + off * 0.8) * (1.15 - far * 0.6);
        const y = cy - rand() * 46 * off;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const a = (0.16 + off * 0.2) * (mode === 'dusk' ? 0.7 : 0.9);
        g.addColorStop(0, `rgba(${pal.cloud},${a})`); g.addColorStop(1, `rgba(${pal.cloud},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // 喀斯特峰林：一座座圆顶陡壁的孤峰
    pal.hills.forEach((color, layer) => {
      const peaks = Array.from({ length: 30 - layer * 5 }, () => ({ x: rand() * w, r: 60 + rand() * 120, y: (70 + rand() * 130) * (1 - layer * 0.2) }));
      const base = horizon + layer * 14;
      const g = ctx.createLinearGradient(0, base - 200, 0, base + 10);
      g.addColorStop(0, color); g.addColorStop(1, pal.sky[2]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) {
        let top = 14;
        for (const p of peaks) { const d = Math.abs(x - p.x) / p.r; if (d < 1) top = Math.max(top, p.y * (1 - d ** 2.6)); }
        ctx.lineTo(x, base - top - Math.sin(x / 19 + layer) * 3);
      }
      ctx.lineTo(w, h); ctx.fill();
    });
    // 远处城市
    for (let x = 0; x < w;) {
      const bw = 14 + rand() * 34, bh = 20 + rand() * rand() * 170;
      ctx.globalAlpha = 0.55 + rand() * 0.35;
      ctx.fillStyle = pal.city; ctx.fillRect(x, horizon + 26 - bh, bw, bh + 10);
      ctx.globalAlpha = 1;
      if (mode !== 'morning') for (let yy = horizon + 30 - bh; yy < horizon + 20; yy += 7) for (let xx = x + 3; xx < x + bw - 3; xx += 6) {
        if (rand() > (mode === 'night' ? 0.55 : 0.85)) { ctx.fillStyle = `rgba(255,${190 + rand() * 50},${120 + rand() * 60},.85)`; ctx.fillRect(xx, yy, 2.4, 3); }
      }
      x += bw + rand() * 22;
    }
    const haze = ctx.createLinearGradient(0, horizon - 120, 0, h);
    haze.addColorStop(0, 'rgba(0,0,0,0)'); haze.addColorStop(0.6, pal.sky[2]); haze.addColorStop(1, pal.sky[2]);
    ctx.globalAlpha = 0.5; ctx.fillStyle = haze; ctx.fillRect(0, horizon - 120, w, h); ctx.globalAlpha = 1;
  });
}
