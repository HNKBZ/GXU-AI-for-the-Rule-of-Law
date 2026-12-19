<!-- 涉外法治地球：底层是卫星影像球体（earth.js），上层画布绘制从南宁连接北京和东盟各国首都的金色航线。可拖动旋转。
     浏览器不支持 WebGL2 或影像加载失败时，改画陆地点阵。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { landDots } from '../data/land.js';
import { createEarth } from '../earth.js';

const canvas = ref(null);
const surface = ref(null);
const ready = ref(false);
const HUB = { name: '南宁', lon: 108.37, lat: 22.82 };
const CITIES = [
  { name: '北京', lon: 116.4, lat: 39.9 },
  { name: '河内', lon: 105.85, lat: 21.03 },
  { name: '万象', lon: 102.6, lat: 17.97 },
  { name: '曼谷', lon: 100.5, lat: 13.75 },
  { name: '金边', lon: 104.92, lat: 11.56 },
  { name: '内比都', lon: 96.13, lat: 19.76 },
  { name: '吉隆坡', lon: 101.69, lat: 3.14 },
  { name: '新加坡', lon: 103.82, lat: 1.35 },
  { name: '雅加达', lon: 106.85, lat: -6.2 },
  { name: '斯里巴加湾', lon: 114.94, lat: 4.94 },
  { name: '马尼拉', lon: 120.98, lat: 14.6 },
];
// 只标这几个城市，文字分列两侧避免互相遮挡。
const LABELS = { 南宁: [9, -8, 'left'], 北京: [8, 4, 'left'], 曼谷: [-8, 4, 'right'], 新加坡: [8, 2, 'left'], 雅加达: [8, 12, 'left'], 马尼拉: [8, 4, 'left'] };
const RAD = Math.PI / 180;

function toVec(lon, lat) {
  return [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
}

let dots;
const landPoints = () => (dots ??= landDots().map(([lon, lat]) => toVec(lon, lat)));
// 陆地点按远近分三档亮度，同档一次画完，避免逐点切换颜色。
const SHADES = ['rgba(246,217,139,0.3)', 'rgba(246,217,139,0.62)', 'rgba(255,229,160,0.95)'];

const ARCS = CITIES.map(city => {
  const a = toVec(HUB.lon, HUB.lat);
  const b = toVec(city.lon, city.lat);
  const dot = Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
  const omega = Math.acos(dot);
  const steps = 40;
  const lift = 0.04 + omega * 0.5;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const s = Math.sin(omega) || 1;
    const k1 = Math.sin((1 - t) * omega) / s;
    const k2 = Math.sin(t * omega) / s;
    const h = 1 + lift * Math.sin(Math.PI * t);
    return [(a[0] * k1 + b[0] * k2) * h, (a[1] * k1 + b[1] * k2) * h, (a[2] * k1 + b[2] * k2) * h];
  });
});

let raf = 0;
let visible = true;
let drag = null;
let offset = 0;
let observer;
let earth = null;
let failed = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 备用画法：渐变海洋加陆地点阵。
function drawDots(ctx, { cx, cy, R, project, line }) {
  // 大气光晕与海洋。
  const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
  glow.addColorStop(0, 'rgba(120,170,255,0.28)');
  glow.addColorStop(1, 'rgba(120,170,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  body.addColorStop(0, '#2f66ad');
  body.addColorStop(0.5, '#173f78');
  body.addColorStop(0.86, '#0b2145');
  body.addColorStop(1, '#071531');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(226,200,138,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 陆地。
  const dot = Math.max(1.2, R * 0.0135);
  const shades = [[], [], []];
  for (const v of landPoints()) {
    const p = project(v);
    if (p[2] > 0.04) shades[p[2] < 0.35 ? 0 : p[2] < 0.7 ? 1 : 2].push(p);
  }
  shades.forEach((points, i) => {
    ctx.fillStyle = SHADES[i];
    const size = dot * (0.7 + i * 0.15);
    ctx.beginPath();
    for (const [x, y] of points) ctx.rect(x - size / 2, y - size / 2, size, size);
    ctx.fill();
  });

  // 经纬网。
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'rgba(190,215,255,0.13)';
  for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => toVec(i * 5, lat)));
  for (let lon = 0; lon < 360; lon += 30) line(Array.from({ length: 37 }, (_, i) => toVec(lon, -90 + i * 5)));
}

function draw(time) {
  const el = canvas.value;
  if (!el) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const size = el.clientWidth;
  if (el.width !== Math.round(size * dpr)) { el.width = el.height = Math.round(size * dpr); }
  const ctx = el.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.42;
  const lon0 = (108 + (reduced ? 0 : Math.sin(time / 9000) * 32) + offset) * RAD;
  const lat0 = 18 * RAD;
  const cosL = Math.cos(lon0), sinL = Math.sin(lon0), cosT = Math.cos(lat0), sinT = Math.sin(lat0);
  const project = ([x, y, z]) => {
    const x1 = x * cosL - z * sinL;
    const z1 = x * sinL + z * cosL;
    const y2 = y * cosT - z1 * sinT;
    const z2 = y * sinT + z1 * cosT;
    return [cx + R * x1, cy - R * y2, z2];
  };

  if (earth?.lost) { earth = null; failed = true; ready.value = false; }
  if (earth) earth.draw(el.width, 0.84, lon0, lat0);
  const line = points => {
    let open = false;
    ctx.beginPath();
    for (const p of points) {
      const [x, y, z] = project(p);
      if (z > 0) { open ? ctx.lineTo(x, y) : ctx.moveTo(x, y); open = true; } else open = false;
    }
    ctx.stroke();
  };
  if (failed) drawDots(ctx, { cx, cy, R, project, line });

  // 航线与流光。
  ARCS.forEach((arc, index) => {
    ctx.strokeStyle = 'rgba(255,214,120,0.22)';
    ctx.lineWidth = 4;
    line(arc);
    ctx.strokeStyle = 'rgba(255,224,150,0.9)';
    ctx.lineWidth = 1.1;
    line(arc);
    const t = ((time / 2600 + index * 0.17) % 1);
    const p = project(arc[Math.floor(t * (arc.length - 1))]);
    if (p[2] > 0) {
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2); ctx.fill();
    }
  });

  // 城市。
  ctx.font = '600 12px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.lineJoin = 'round';
  for (const city of [HUB, ...CITIES]) {
    const [x, y, z] = project(toVec(city.lon, city.lat));
    if (z <= 0.05) continue;
    const hub = city === HUB;
    if (hub) {
      const pulse = (time / 1400) % 1;
      ctx.strokeStyle = 'rgba(255,107,94,' + (1 - pulse) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 4 + pulse * 14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = hub ? '#ff5346' : '#fff3cf';
    ctx.beginPath(); ctx.arc(x, y, hub ? 4 : 2.2, 0, Math.PI * 2); ctx.fill();
    const label = LABELS[city.name];
    if (label && z > 0.3) {
      // 深色描边让城市名在浅色陆地上也看得清。
      ctx.textAlign = label[2];
      ctx.strokeStyle = 'rgba(4,14,34,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(city.name, x + label[0], y + label[1]);
      ctx.fillStyle = hub ? '#fff' : '#fdeec4';
      ctx.fillText(city.name, x + label[0], y + label[1]);
    }
  }
}

// 约 30 帧/秒；离开视野或标签页隐藏时不绘制。拖动时全速以保证跟手。
let lastFrame = 0;
function loop(time) {
  if (visible && !document.hidden && (drag || time - lastFrame >= 33)) { lastFrame = time; draw(time); }
  if (!reduced || drag) raf = requestAnimationFrame(loop);
}

function onDown(event) {
  drag = { x: event.clientX, start: offset };
  canvas.value.setPointerCapture(event.pointerId);
}
function onMove(event) {
  if (!drag) return;
  offset = drag.start - (event.clientX - drag.x) * 0.35;
  if (reduced) draw(performance.now());
}
function onUp() { drag = null; }

onMounted(() => {
  observer = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; });
  observer.observe(canvas.value);
  raf = requestAnimationFrame(loop);
  if (reduced) draw(0);
  createEarth(surface.value).then(
    result => { if (gone) result.dispose(); else { earth = result; ready.value = true; } },
    () => { failed = true; },
  ).finally(() => { if (reduced && !gone) draw(0); });
});
let gone = false;
onBeforeUnmount(() => { gone = true; cancelAnimationFrame(raf); observer?.disconnect(); earth?.dispose(); });
</script>

<template>
  <div class="globe">
    <canvas ref="surface" class="globe-earth" :class="{ ready }" aria-hidden="true" />
    <canvas
      ref="canvas" role="img" aria-label="涉外法治地球：航线从南宁连接北京及东盟十国首都"
      @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
    />
  </div>
</template>
