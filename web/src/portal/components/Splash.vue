<!-- 开场动画：每次打开浏览器标签页时播放一次，金线描出站徽与菱纹，标题渐显后淡出。点击可跳过。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const KEY = 'gfzj.splash';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen = false;
try { seen = sessionStorage.getItem(KEY) === '1'; } catch { /* 无痕模式下每次都播放 */ }
const show = ref(!seen && !reduced);
const leaving = ref(false);
let timers = [];

function close() {
  if (leaving.value) return;
  leaving.value = true;
  try { sessionStorage.setItem(KEY, '1'); } catch { /* 忽略 */ }
  timers.push(setTimeout(() => { show.value = false; }, 700));
}

onMounted(() => { if (show.value) timers.push(setTimeout(close, 2600)); });
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>

<template>
  <div v-if="show" class="splash" :class="{ leaving }" role="presentation" @click="close">
    <svg class="splash-mark" viewBox="0 0 200 200" aria-hidden="true">
      <circle class="draw d1" cx="100" cy="100" r="92" />
      <circle class="draw d2" cx="100" cy="100" r="80" />
      <path class="draw d3" d="M100 30 170 100 100 170 30 100Z" />
      <path class="draw d4" d="M100 55 145 100 100 145 55 100Z" />
      <path class="draw d5" d="M100 62v76M70 74h60M76 74l-13 28h26zM124 74l-13 28h26zM84 140h32" />
    </svg>
    <p class="splash-title">桂法智鉴</p>
    <p class="splash-sub">AI 赋能法治建设 · 法治规范 AI 发展</p>
    <span class="splash-skip">点击任意处进入</span>
  </div>
</template>
