<script setup>
import { computed, nextTick, ref } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import BorderCheckpoint from '../components/BorderCheckpoint.vue';
import SpeakButton from '../components/SpeakButton.vue';
import WordSphere from '../components/WordSphere.vue';
import { ASEAN, ASEAN_LEVEL, CHANNELS, GOVERNANCE, NEWS_CATEGORIES } from '../data/content.js';
import { portalContent, reloadContent, sourceLabel, viewNews } from '../content.js';
import { lawsOf } from '../data/laws.js';
import { record } from '../store.js';

const channel = CHANNELS.find(c => c.id === 'global');

// ---- 资讯中心 ----
const category = ref('domestic');
const word = ref('');
const newsPanel = ref(null);
const wordPanel = ref(null);
const wordSummary = ref(null);
const listMode = ref(false);
const syncing = ref(false);
const syncedAt = ref(new Date());
const news = computed(() => portalContent.news.filter(n => (word.value ? n.words.includes(word.value) : n.category === category.value)));
function setCategory(id) { category.value = id; word.value = ''; record('global', 'news'); }
function showPanel(panel, focusTarget) {
  if (!panel) return;
  focusTarget?.focus({ preventScroll: true });
  // 窄屏上导航会换行，给吸顶栏留出实际高度。
  const headerHeight = document.querySelector('.site-header')?.offsetHeight ?? 0;
  panel.style.scrollMarginTop = (headerHeight + 16) + 'px';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
}
async function pickWord(w) {
  word.value = w;
  record('global', 'words');
  // 等资讯卡片更新完再定位，避免列表高度变化影响滚动位置。
  await nextTick();
  showPanel(newsPanel.value, wordSummary.value);
}
function changeWord() {
  showPanel(wordPanel.value, wordPanel.value?.querySelector('[aria-pressed="true"]') || wordPanel.value);
}
// 重新获取后台已发布的资讯；后端不可用时保留当前内容
async function sync() {
  syncing.value = true;
  await Promise.all([reloadContent(), new Promise(r => setTimeout(r, 500))]);
  syncing.value = false;
  syncedAt.value = new Date();
}
const speakText = n => n.title + '。事件速览：' + n.brief + (n.comment ? '。思政微评：' + n.comment : '');

// ---- 东盟地图 ----
const W = 680;
const H = 520;
const xy = (lon, lat) => [(lon - 92) / 34 * W, (42 - lat) / 52 * H];
const hub = xy(108.37, 22.82);
const beijing = xy(116.4, 39.9);
const ZONES = [
  { name: '南宁片区', lon: 108.37, lat: 22.82 },
  { name: '钦州港片区', lon: 108.62, lat: 21.95 },
  { name: '崇左片区', lon: 107.36, lat: 22.38 },
];
const country = ref(ASEAN[0]);
function selectCountry(c) { country.value = c; record('global', 'map'); }
const curve = c => {
  const [x, y] = xy(c.lon, c.lat);
  const mx = (hub[0] + x) / 2 + (y - hub[1]) * 0.18;
  const my = (hub[1] + y) / 2 - (x - hub[0]) * 0.18;
  return `M${hub[0]},${hub[1]} Q${mx},${my} ${x},${y}`;
};

// ---- 态势统计 ----
const stats = computed(() => NEWS_CATEGORIES.map(c => {
  const items = portalContent.news.filter(n => n.category === c.id);
  return { name: c.name, count: items.length, heat: items.length ? Math.round(items.reduce((s, n) => s + (n.heat || 0), 0) / items.length) : 0 };
}));
const words = computed(() => [...new Set(portalContent.news.flatMap(n => n.words))]);

const showMatrix = () => record('global', 'matrix');
</script>

<template>
  <ChannelHero :channel="channel" intro="紧扣“统筹推进国内法治和涉外法治”，实时汇聚全球与国内法治热点，突出广西面向东盟开放合作的区位特色。" />
  <div class="wrap page-body">
    <section ref="newsPanel" class="panel news-panel">
      <div class="panel-head">
        <h2>国内外实时法治资讯中心</h2>
        <span class="aside">同步于 {{ syncedAt.toLocaleTimeString('zh-CN', { hour12: false }) }} <button class="btn small" type="button" :disabled="syncing" style="margin-left:8px" @click="sync">{{ syncing ? '同步中…' : '实时更新' }}</button></span>
      </div>
      <div class="tabs" role="tablist">
        <button v-for="c in NEWS_CATEGORIES" :key="c.id" role="tab" type="button" :aria-selected="!word && category === c.id" @click="setCategory(c.id)">{{ c.name }}</button>
      </div>
      <div v-if="word" class="word-filter">
        <strong ref="wordSummary" tabindex="-1" role="status">「{{ word }}」相关资讯 · {{ news.length }} 条</strong>
        <button type="button" class="btn small" @click="changeWord">换个热词</button>
        <button type="button" class="btn small" aria-label="清除热词筛选" @click="word = ''">清除筛选</button>
      </div>
      <p v-if="!news.length" class="note" style="margin-top:14px">{{ word ? '当前没有匹配的资讯，请换个热词或清除筛选。' : '本栏目暂无资讯。' }}</p>
      <div class="news-grid" :style="{ opacity: syncing ? .45 : 1 }">
        <article v-for="n in news" :key="n.id" v-tilt="5" class="news-card">
          <div class="top">
            <span class="muted small">{{ n.date }}</span>
            <h3>{{ n.title }}</h3>
          </div>
          <div class="news-part"><b>事件速览</b>{{ n.brief }}</div>
          <div class="news-part"><b>涉案法条</b>
            <span v-if="!n.laws.length" class="muted">政策文件 / 国际动态</span>
            <span v-for="law in lawsOf(n.laws)" :key="law.id">《{{ law.law.replace('中华人民共和国', '') }}》{{ law.article }}　</span>
          </div>
          <div v-if="n.comment" class="news-part"><b>思政微评</b>{{ n.comment }}</div>
          <footer>
            <span class="chip">{{ portalContent.loaded ? '阅读 ' + (n.views || 0) : '热度 ' + n.heat }}</span>
            <a v-if="n.source" class="btn small" :href="n.source" target="_blank" rel="noopener noreferrer" @click="viewNews(n)">原文{{ n.sourceName ? ' · ' + n.sourceName : '' }} ↗</a>
            <SpeakButton :id="'news-' + n.id" :text="speakText(n)" label="听读" />
          </footer>
        </article>
      </div>
      <p class="muted small" style="margin-top:10px">{{ word ? '已跨栏目筛选。' : '本栏目' + sourceLabel(category) + '。' }}资讯经管理员核对原文后发布，内置内容为整理的示例资讯。</p>
    </section>

    <section v-reveal class="panel section">
      <div class="panel-head"><h2>中国—东盟涉外法治交互地图</h2><span class="aside">点选国家，对比数据跨境与 AI 治理政策</span></div>
      <div class="map-layout">
        <div class="asean-map">
          <svg :viewBox="`0 0 ${W} ${H}`" role="group" aria-label="中国与东盟主要城市示意图">
            <line v-for="lon in [95, 100, 105, 110, 115, 120, 125]" :key="'x' + lon" class="grid-line" :x1="xy(lon, 0)[0]" :x2="xy(lon, 0)[0]" y1="0" :y2="H" />
            <line v-for="lat in [-5, 0, 10, 20, 30, 40]" :key="'y' + lat" class="grid-line" x1="0" :x2="W" :y1="xy(0, lat)[1]" :y2="xy(0, lat)[1]" />
            <text :x="xy(92.5, 0)[0]" :y="xy(0, 0)[1] - 4" fill="rgb(220 230 245 / .4)" font-size="10">赤道</text>
            <path :d="`M${hub[0]},${hub[1]} Q${hub[0] + 40},${(hub[1] + beijing[1]) / 2} ${beijing[0]},${beijing[1]}`" class="route" />
            <path v-for="c in ASEAN.slice(1)" :key="'r' + c.id" class="route" :d="curve(c)" />
            <g v-for="z in ZONES" :key="z.name">
              <circle class="zone" :cx="xy(z.lon, z.lat)[0]" :cy="xy(z.lon, z.lat)[1]" r="16" />
            </g>
            <g class="city" :transform="`translate(${beijing[0]},${beijing[1]})`">
              <circle r="5" /><text x="9" y="4">北京</text>
            </g>
            <g
              v-for="c in ASEAN" :key="c.id" class="city" :class="{ hub: c.id === 'cn', on: country.id === c.id }"
              :transform="`translate(${xy(c.lon, c.lat)[0]},${xy(c.lon, c.lat)[1]})`" tabindex="0" role="button" :aria-label="c.name"
              @click="selectCountry(c)" @keydown.enter="selectCountry(c)"
            >
              <circle :r="c.id === 'cn' ? 7 : 5.5" />
              <text :x="c.id === 'cn' ? -12 : 9" :y="c.id === 'cn' ? -12 : 4" :text-anchor="c.id === 'cn' ? 'end' : 'start'">{{ c.id === 'cn' ? '南宁 · 中国—东盟信息港' : c.name }}</text>
            </g>
          </svg>
          <p class="map-note">示意图，仅标注城市相对位置，不表示国界。红圈为广西自贸试验区三片区。</p>
        </div>
        <div class="policy-card">
          <h3 style="font-size:20px">{{ country.name }}<span class="muted small" style="margin-left:8px;font-family:var(--sans)">{{ country.city }}</span></h3>
          <dl>
            <dt>数据保护与跨境流动</dt><dd>{{ country.data }}</dd>
            <dt>AI 治理政策</dt><dd>{{ country.ai }}</dd>
          </dl>
          <p class="note" style="margin-top:16px">{{ ASEAN_LEVEL }}</p>
          <div class="tabs" style="margin-top:14px">
            <button v-for="c in ASEAN" :key="c.id" type="button" :aria-selected="country.id === c.id" style="padding:3px 10px;font-size:13px" @click="selectCountry(c)">{{ c.name }}</button>
          </div>
        </div>
      </div>
    </section>

    <div v-reveal class="grid-2 section">
      <section v-reveal class="panel">
        <div class="panel-head"><h2>法治态势图表</h2><span class="aside">按资讯分类统计</span></div>
        <div class="bars">
          <p class="muted small">资讯数量</p>
          <div v-for="s in stats" :key="s.name" class="bar-row">
            <span>{{ s.name }}</span><span class="bar-track"><span :style="{ width: s.count / 4 * 100 + '%' }" /></span><span class="num">{{ s.count }} 条</span>
          </div>
          <p class="muted small" style="margin-top:8px">平均热度</p>
          <div v-for="s in stats" :key="'h' + s.name" class="bar-row">
            <span>{{ s.name }}</span><span class="bar-track"><span class="gold" :style="{ width: s.heat + '%' }" /></span><span class="num">{{ s.heat }}</span>
          </div>
        </div>
      </section>
      <section ref="wordPanel" v-reveal class="panel word-panel" tabindex="-1" aria-label="互动法治热词球">
        <div class="panel-head">
          <h2>互动法治热词球</h2>
          <span v-if="words.length" class="aside">点击热词查看资讯</span>
          <button v-if="words.length" class="btn small" type="button" @click="listMode = !listMode">{{ listMode ? '显示词球' : '列表选词' }}</button>
        </div>
        <p v-if="!words.length" class="muted">当前资讯暂无热词。</p>
        <div v-else-if="listMode" class="word-list">
          <button v-for="w in words" :key="w" class="chip" type="button" :aria-pressed="word === w" @click="pickWord(w)">{{ w }}</button>
        </div>
        <WordSphere v-else :words="words" :selected="word" @pick="pickWord" />
      </section>
    </div>

    <section v-reveal class="panel section" @mouseenter.once="showMatrix" @focusin.once="showMatrix">
      <div class="panel-head"><h2>中 / 欧 / 美 / 东盟 AI 治理模式对比矩阵</h2></div>
      <div class="matrix-wrap">
        <table class="matrix">
          <thead><tr><th scope="col">维度</th><th v-for="c in GOVERNANCE.columns" :key="c" scope="col">{{ c }}</th></tr></thead>
          <tbody>
            <tr v-for="r in GOVERNANCE.rows" :key="r.label">
              <th scope="row">{{ r.label }}</th>
              <td v-for="(cell, i) in r.cells" :key="i" :class="{ cn: i === 0 }">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="note" style="margin-top:14px">中国方案的鲜明特点是“统筹发展与安全、以人民为中心”：既以专门规则快速回应新问题，又通过《全球人工智能治理倡议》推动各国共商共建共享。</p>
    </section>

    <div v-reveal class="section">
      <BorderCheckpoint />
    </div>
  </div>
</template>

<style scoped>
.word-panel .panel-head, .word-filter, .word-list { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.word-panel h2, .word-filter strong { margin-right: auto; }
.word-filter { margin-top: 14px; padding: 10px 14px; border-radius: 8px; background: var(--gold-soft); color: var(--gold-ink); }
.word-filter strong, .word-list button { overflow-wrap: anywhere; }
.word-list button { min-height: 34px; white-space: normal; font-size: 14px; }
@media (max-width: 520px) {
  .news-panel .panel-head { flex-wrap: wrap; gap: 6px; }
  .word-panel .aside { order: 3; flex-basis: 100%; }
  .word-filter strong { flex-basis: 100%; }
}
</style>
