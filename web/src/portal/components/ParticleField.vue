<!-- 星连线粒子背景（轻量版）：粒子数量有上限、约 30 帧/秒、所有连线一次绘制，离开视野或标签页隐藏时暂停。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { state } from '../store.js';

const props = defineProps({ density: { type: Number, default: 1 }, color: { type: String, default: '226,200,138' } });
// 明亮炫彩皮肤的横幅是彩色渐变，粒子用白色更清楚。
const colorOf = () => (state.theme === 'vivid' ? '255,255,255' : props.color);
const canvas = ref(null);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LINK = 110;
let raf = 0;
let particles = [];
let mouse = null;
let width = 0;
let height = 0;
let visible = true;
let last = 0;
let resizeObserver;
let intersection;

function seed() {
  const el = canvas.value;
  width = el.clientWidth;
  height = el.clientHeight;
  el.width = width;
  el.height = height;
  const count = Math.round(Math.min(45, (width * height) / 18000) * props.density);
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    r: Math.random() * 1.5 + 0.8,
  }));
  if (reduced) draw();
}

function draw() {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;
  const color = colorOf();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = `rgba(${color},.75)`;
  ctx.beginPath();
  for (const p of particles) { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); }
  ctx.fill();
  ctx.strokeStyle = `rgba(${color},.18)`;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j];
      const dx = a.x - b.x, dy = a.y - b.y;
      if (dx * dx + dy * dy < LINK * LINK) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    }
  }
  ctx.stroke();
}

function frame(time) {
  raf = requestAnimationFrame(frame);
  if (!visible || document.hidden || time - last < 33) return;
  last = time;
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy;
    if (mouse) {
      const dx = mouse.x - p.x, dy = mouse.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 160 && d > 1) { p.x += dx / d * 0.5; p.y += dy / d * 0.5; }
    }
    if (p.x < -10) p.x = width + 10; else if (p.x > width + 10) p.x = -10;
    if (p.y < -10) p.y = height + 10; else if (p.y > height + 10) p.y = -10;
  }
  draw();
}

function onMove(event) {
  const rect = canvas.value.getBoundingClientRect();
  mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function onLeave() { mouse = null; }

onMounted(() => {
  seed();
  const host = canvas.value.parentElement;
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);
  resizeObserver = new ResizeObserver(() => seed());
  resizeObserver.observe(canvas.value);
  intersection = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; });
  intersection.observe(canvas.value);
  if (!reduced) raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  resizeObserver?.disconnect();
  intersection?.disconnect();
  const host = canvas.value?.parentElement;
  host?.removeEventListener('pointermove', onMove);
  host?.removeEventListener('pointerleave', onLeave);
});
</script>

<template>
  <canvas ref="canvas" class="particle-field" aria-hidden="true" />
</template>
