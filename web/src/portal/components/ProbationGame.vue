<!-- 普法互动影游《试用期》：以链接嵌入外部网站上的在线游戏。点击开始后才加载，不拖慢页面，也不提前连接外部网站。 -->
<script setup>
import { nextTick, ref } from 'vue';
import { record } from '../store.js';

// 分享码是访问凭证的一部分，去掉后会返回 403；换链接时只改这里
const GAME_URL = 'https://probation-legal-game-v2.app.workbuddy.host/?sharecode=R55MKS5OJK';
const POINTS = ['空白合同', '试用期工资', '入职押金', '社保', '加班费', '工伤', '违法辞退', '劳动仲裁'];

const open = ref(false);
const loading = ref(false);
const stage = ref(null);
const frame = ref(null);

async function start() {
  open.value = true;
  loading.value = true;
  record('popular', 'probation', 'lessons');
  await nextTick();
  stage.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function loaded() {
  loading.value = false;
  frame.value?.focus();
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.value?.requestFullscreen?.();
}
</script>

<template>
  <div v-if="!open" class="pg-cover">
    <p class="pg-kicker">普法互动影游 · 职场新人篇</p>
    <h3>试用期</h3>
    <p class="pg-lead">你刚毕业，入职了一家看起来不错的公司。合同没写全，社保没着落，你会怎么选？</p>
    <ul class="pg-points" aria-label="涉及的法律问题"><li v-for="p in POINTS" :key="p">{{ p }}</li></ul>
    <div class="pg-actions">
      <button class="btn primary" type="button" @click="start">开始游戏</button>
      <a class="btn" :href="GAME_URL" target="_blank" rel="noopener noreferrer">在新窗口打开</a>
    </div>
    <p class="pg-note">约 15–20 分钟，6 个结局，14 张普法卡。游戏由外部网站提供，需要联网。</p>
  </div>
  <template v-else>
    <div ref="stage" class="pg-stage">
      <p v-if="loading" class="pg-loading" role="status">正在加载《试用期》……</p>
      <iframe ref="frame" :src="GAME_URL" title="普法互动影游《试用期》" allow="fullscreen; autoplay" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-modals allow-downloads" @load="loaded" />
    </div>
    <div class="pg-bar">
      <button class="btn small" type="button" @click="fullscreen">全屏</button>
      <a class="btn small" :href="GAME_URL" target="_blank" rel="noopener noreferrer">在新窗口打开</a>
      <button class="btn small" type="button" @click="open = false">退出游戏</button>
      <span class="small muted">画面缺图或打不开时，请在新窗口打开。</span>
    </div>
  </template>
  <p class="small muted" style="margin-top:10px">剧情与人物均为虚构，游戏里的法条是要点摘录。遇到劳动争议，可拨打 12333 或 12348 咨询。</p>
</template>
