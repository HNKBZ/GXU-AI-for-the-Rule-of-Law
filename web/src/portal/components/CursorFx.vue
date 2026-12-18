<!-- 点击彩色小烟花：只在点击后运行不到一秒，平时不占任何渲染。触屏或“减少动态效果”时不启用。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { state } from '../store.js';

const canvas = ref(null);
const PALETTES = {
  vivid: ['#c8102e', '#ec6f6f', '#f59e0b'],
  ocean: ['#e2c88a', '#8ab4f8', '#f6e3a8'],
  ivory: ['#c9a24f', '#a8322d', '#2a4677'],
};
const enabled = !matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(hover: hover) and (pointer: fine)').matches;
let sparks = [];
let raf = 0;
let ctx;

const pick = () => { const p = PALETTES[state.theme] || PALETTES.vivid; return p[Math.floor(Math.random() * p.length)]; };

function resize() {
  canvas.value.width = innerWidth;
  canvas.value.height = innerHeight;
}

function loop() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  sparks = sparks.filter(s => s.life > 0);
  for (const s of sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.12; s.vx *= 0.96; s.life -= 0.035;
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  raf = sparks.length ? requestAnimationFrame(loop) : 0;
}

function onClick(event) {
  if (sparks.length > 60) return;
  const { clientX: x, clientY: y } = event;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const speed = 2.5 + Math.random() * 2.5;
    sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1, r: 3 + Math.random() * 3, life: 1, color: pick() });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}

onMounted(() => {
  if (!enabled) return;
  ctx = canvas.value.getContext('2d');
  resize();
  addEventListener('resize', resize);
  addEventListener('pointerdown', onClick, { passive: true });
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  removeEventListener('resize', resize);
  removeEventListener('pointerdown', onClick);
});
</script>

<template>
  <canvas v-if="enabled" ref="canvas" class="cursor-fx" aria-hidden="true" />
</template>
