<script setup>
import { computed, onMounted, ref } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import GameSlot from '../components/GameSlot.vue';
import LawCard from '../components/LawCard.vue';
import Modal from '../components/Modal.vue';
import SpeakButton from '../components/SpeakButton.vue';
import StarMap from '../components/StarMap.vue';
import { ACHIEVEMENTS, CASES, CHANNELS, NEW_REGULATIONS, TIMELINE } from '../data/content.js';
import { lawsOf } from '../data/laws.js';
import { route } from '../router.js';
import { record } from '../store.js';

const channel = CHANNELS.find(c => c.id === 'history');
const selected = ref({ track: 'law', node: TIMELINE.law[TIMELINE.law.length - 1] });
function pick(track, node) {
  selected.value = { track, node };
  record('history', 'timeline');
}

const picked = ref(null);
function onStar(node) {
  picked.value = node;
  record('history', 'starmap');
}

// 数字滚动。
const shown = ref(ACHIEVEMENTS.map(() => 0));
onMounted(() => {
  const start = performance.now();
  const step = time => {
    const t = Math.min(1, (time - start) / 1200);
    const ease = 1 - (1 - t) ** 3;
    shown.value = ACHIEVEMENTS.map(a => Math.round(a.value * ease));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  if (route.query.tool === 'cases') document.getElementById('cases')?.scrollIntoView();
});

const caseKind = ref('all');
const cases = computed(() => CASES.filter(c => caseKind.value === 'all' || c.kind === caseKind.value));
const openCase = ref(null);
function showCase(c) {
  openCase.value = c;
  record('history', 'case', 'lessons');
}
</script>

<template>
  <ChannelHero :channel="channel" intro="展现新中国法治建设的宏阔历程与习近平法治思想的形成演进，自然引出新时代我国人工智能治理法治的领跑实践。" />
  <div class="wrap page-body">
    <section v-reveal class="panel">
      <div class="panel-head"><h2>双轨交互编年史</h2><span class="aside">点击节点查看详解，支持语音朗读</span></div>
      <div class="timeline">
        <div>
          <p class="track-label"><span class="chip gold">上轨</span>新中国法治建设里程碑</p>
          <div class="track">
            <button v-for="n in TIMELINE.law" :key="n.year + n.title" class="node" type="button" :aria-pressed="selected.node === n" @click="pick('law', n)">
              <span class="year">{{ n.year }}</span><span class="dot" /><span class="t">{{ n.title }}</span>
            </button>
          </div>
        </div>
        <div>
          <p class="track-label"><span class="chip" style="background:#3a6fc2;color:#fff;border:0">下轨</span>数字与 AI 治理法规领跑史</p>
          <div class="track ai">
            <button v-for="n in TIMELINE.ai" :key="n.year + n.title" class="node" type="button" :aria-pressed="selected.node === n" @click="pick('ai', n)">
              <span class="year">{{ n.year }}</span><span class="dot" /><span class="t">{{ n.title }}</span>
            </button>
          </div>
        </div>
      </div>
      <div class="node-detail" aria-live="polite">
        <div style="flex:1">
          <p class="muted small">{{ selected.track === 'law' ? '法治建设' : 'AI 治理' }} · {{ selected.node.year }} 年</p>
          <h3>{{ selected.node.title }}</h3>
          <p style="margin-top:4px">{{ selected.node.detail }}</p>
        </div>
        <SpeakButton id="timeline" :text="selected.node.year + '年，' + selected.node.title + '。' + selected.node.detail" label="语音详解" />
      </div>
    </section>

    <section v-reveal class="panel section">
      <div class="panel-head"><h2>全屏动态法治知识星图</h2><span class="aside">拖拽节点 · 检索高亮推理路径</span></div>
      <StarMap @select="onStar" />
      <p v-if="picked" class="note" style="margin-top:12px">已选中：<b>{{ picked.label }}</b>。在检索框中输入关键词，可看到它与“习近平法治思想”之间的关联路径。</p>
    </section>

    <div v-reveal class="grid-2 section">
      <section v-reveal class="panel">
        <div class="panel-head"><h2>法治中国成就数字墙</h2></div>
        <div class="stat-wall" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div v-for="(a, i) in ACHIEVEMENTS" :key="a.label" class="stat">
            <p class="v">{{ shown[i] }}<small>{{ a.unit }}</small></p>
            <p class="l">{{ a.label }}</p>
            <p class="n">{{ a.note }}</p>
          </div>
        </div>
      </section>
      <section v-reveal class="panel">
        <div class="panel-head"><h2>最新法规速递</h2><span class="aside">一句话看懂</span></div>
        <ul class="reg-list">
          <li v-for="r in NEW_REGULATIONS" :key="r.name">
            <span class="d">{{ r.date }} 施行</span>
            <div><strong>{{ r.name }}</strong><p class="muted small">{{ r.oneLine }}</p></div>
          </li>
        </ul>
      </section>
    </div>

    <section id="cases" v-reveal class="panel section">
      <div class="panel-head">
        <h2>全国典藏判例卷宗库</h2>
        <div class="tabs" role="tablist">
          <button role="tab" type="button" :aria-selected="caseKind === 'all'" @click="caseKind = 'all'">全部</button>
          <button role="tab" type="button" :aria-selected="caseKind === 'civil'" @click="caseKind = 'civil'">经典民生法治判例</button>
          <button role="tab" type="button" :aria-selected="caseKind === 'ai'" @click="caseKind = 'ai'">全国典型 AI 治理判例</button>
        </div>
      </div>
      <div class="case-grid">
        <button v-for="c in cases" :key="c.id" v-tilt="6" class="case-card" type="button" @click="showCase(c)">
          <span class="meta">{{ c.court }} · {{ c.year }}</span>
          <h3>{{ c.title }}</h3>
          <p>{{ c.facts }}</p>
          <span class="chip" :class="c.kind === 'ai' ? 'gold' : ''" style="align-self:flex-start;margin-top:auto">{{ c.kind === 'ai' ? 'AI 治理' : '民生法治' }}</span>
        </button>
      </div>
      <p class="muted small" style="margin-top:10px">案情为公开报道的概括整理，完整内容请查阅裁判文书或法院发布的原文。</p>
    </section>

    <div v-reveal class="section">
      <GameSlot title="时空维权穿梭机" desc="零背诵门槛，任选一类广西日常维权难题，拖动时代滑块（1980s → 2000s → 2021 民法典 → AI 治理新时代），直观感受中国法治逐步兜底护民的历史巨变。" />
    </div>
  </div>

  <Modal v-if="openCase" :title="openCase.title" @close="openCase = null">
    <p class="muted small">{{ openCase.court }} · {{ openCase.year }}</p>
    <dl class="dossier">
      <dt>基本案情</dt><dd>{{ openCase.facts }}</dd>
      <dt>裁判要旨</dt><dd>{{ openCase.ruling }}</dd>
      <dt>AI 白话讲案</dt><dd>{{ openCase.plain }}</dd>
      <dt>关联法条</dt>
      <dd class="law-list"><LawCard v-for="law in lawsOf(openCase.laws)" :key="law.id" :law="law" :plain="false" /></dd>
    </dl>
    <div style="margin-top:14px"><SpeakButton id="case" :text="openCase.title + '。' + openCase.facts + '。' + openCase.ruling + '。白话说，' + openCase.plain" label="语音播报" /></div>
  </Modal>
</template>
