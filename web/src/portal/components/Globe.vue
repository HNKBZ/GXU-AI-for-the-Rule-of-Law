<!-- 深蓝烫金 3D 涉外法治地球：正交投影绘制经纬网与点阵球面，金色航线从南宁连接北京和东盟各国首都。可拖动旋转。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const canvas = ref(null);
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
const RAD = Math.PI / 180;

function toVec(lon, lat) {
  return [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
}

// 斐波那契点阵，形成均匀的数字化球面。
const DOT_COUNT = 900;
const DOTS = Array.from({ length: DOT_COUNT }, (_, i) => {
  const y = 1 - (i / (DOT_COUNT - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(theta) * r, y, Math.sin(theta) * r];
});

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
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(time) {
  const el = canvas.value;
  if (!el) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const size = el.clientWidth;
  if (el.width !== Math.round(size * dpr)) { el.width = el.height = Math.round(size * dpr); }
  const ctx = el.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.36;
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

  // 大气光晕与球体。
  const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
  glow.addColorStop(0, 'rgba(120,170,255,0.28)');
  glow.addColorStop(1, 'rgba(120,170,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  body.addColorStop(0, '#2b5596');
  body.addColorStop(0.55, '#173563');
  body.addColorStop(1, '#0a1a36');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(226,200,138,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 点阵。
  for (const v of DOTS) {
    const [x, y, z] = project(v);
    if (z <= 0) continue;
    ctx.fillStyle = 'rgba(190,215,255,' + (0.08 + z * 0.32) + ')';
    ctx.fillRect(x, y, 1.3, 1.3);
  }

  // 经纬网。
  ctx.lineWidth = 0.6;
  const line = points => {
    let open = false;
    ctx.beginPath();
    for (const p of points) {
      const [x, y, z] = project(p);
      if (z > 0) { open ? ctx.lineTo(x, y) : ctx.moveTo(x, y); open = true; } else open = false;
    }
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(226,200,138,0.16)';
  for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => toVec(i * 5, lat)));
  for (let lon = 0; lon < 360; lon += 30) line(Array.from({ length: 37 }, (_, i) => toVec(lon, -90 + i * 5)));

  // 航线与流光。
  ARCS.forEach((arc, index) => {
    ctx.strokeStyle = 'rgba(226,200,138,0.75)';
    ctx.lineWidth = 1.3;
    line(arc);
    const t = ((time / 2600 + index * 0.17) % 1);
    const p = project(arc[Math.floor(t * (arc.length - 1))]);
    if (p[2] > 0) {
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2); ctx.fill();
    }
  });

  // 城市。
  ctx.font = '12px "Microsoft YaHei", "PingFang SC", sans-serif';
  for (const city of [HUB, ...CITIES]) {
    const [x, y, z] = project(toVec(city.lon, city.lat));
    if (z <= 0.05) continue;
    const hub = city === HUB;
    if (hub) {
      const pulse = (time / 1400) % 1;
      ctx.strokeStyle = 'rgba(224,90,79,' + (1 - pulse) + ')';
      ctx.beginPath(); ctx.arc(x, y, 4 + pulse * 14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = hub ? '#e05a4f' : '#f1dfae';
    ctx.beginPath(); ctx.arc(x, y, hub ? 4.2 : 2.6, 0, Math.PI * 2); ctx.fill();
    if (hub || ['北京', '新加坡', '雅加达', '马尼拉', '曼谷'].includes(city.name)) {
      ctx.fillStyle = hub ? '#ffd9b8' : 'rgba(241,223,174,0.9)';
      ctx.fillText(city.name, x + 6, y - 5);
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
});
onBeforeUnmount(() => { cancelAnimationFrame(raf); observer?.disconnect(); });
</script>

<template>
  <canvas
    ref="canvas" role="img" aria-label="涉外法治地球：航线从南宁连接北京及东盟十国首都"
    @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
  />
</template>
