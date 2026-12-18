<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import BadgeIcon from '../components/BadgeIcon.vue';
import Globe from '../components/Globe.vue';
import LawCard from '../components/LawCard.vue';
import Modal from '../components/Modal.vue';
import ParticleField from '../components/ParticleField.vue';
import SpeakButton from '../components/SpeakButton.vue';
import { CHANNELS, COMPASS, ROLES } from '../data/content.js';
import { portalContent, quizList, reloadContent, sourceLabel, viewNews } from '../content.js';
import { LAW_INDEX, LAWS, lawsOf } from '../data/laws.js';
import { aiName, consultResult, useLegalAI } from '../engine/useLegalAI.js';
import { remote, sendEvent } from '../api.js';
import { href, route } from '../router.js';
import { BADGES, badgeLit, litCount, record, state } from '../store.js';

// ---- 超级搜索与法理推演 ----
const question = ref((route.query.q || '').slice(0, 800));
const submitted = ref('');
const consult = useLegalAI('consult');
const result = computed(() => submitted.value && !consult.pending ? consultResult(submitted.value, consult.data) : null);
const board = ref(null);
const searchBox = ref(null);
const HINTS = ['老会员订酒店比新用户贵', '有人用 AI 换脸冒充我', '兼职要先交押金', '论文可以用 AI 吗'];

async function search(text = question.value, localOnly = false) {
  if (!text.trim()) return;
  question.value = submitted.value = text.trim();
  if (localOnly) consult.reset();
  else void consult.run({ text: submitted.value });
  state.counters.lessons++;
  void sendEvent('lessons');
  await nextTick();
  board.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function editQuestion() {
  consult.reset();
  submitted.value = '';
  searchBox.value?.focus();
}
// 链接可以预填问题，只有用户提交时才会向模型发送。
const toolHref = tool => tool.url || href(tool.path, tool.query);

// ---- 角色 ----
const role = computed(() => ROLES.find(r => r.id === state.role));
const setRole = id => { state.role = state.role === id ? '' : id; };

// ---- 运行脉搏 ----
const now = ref(new Date());
let clock;
onMounted(() => { clock = setInterval(() => { now.value = new Date(); }, 1000); });
onBeforeUnmount(() => clearInterval(clock));
const timeText = computed(() => now.value.toLocaleTimeString('zh-CN', { hour12: false }));

// ---- 主舞台动效：标语逐字出现，鼠标位置驱动聚光灯 ----
const SLOGAN = '以习近平法治思想为魂 · AI 赋能法治建设 · 法治规范 AI 发展';
const typed = ref(matchMedia('(prefers-reduced-motion: reduce)').matches ? SLOGAN : '');
let typer;
onMounted(() => {
  if (typed.value) return;
  let i = 0;
  setTimeout(() => {
    typer = setInterval(() => {
      typed.value = SLOGAN.slice(0, ++i);
      if (i >= SLOGAN.length) clearInterval(typer);
    }, 55);
  }, 500);
});
onBeforeUnmount(() => clearInterval(typer));
function spotlight(event) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--sx', event.clientX - rect.left + 'px');
  el.style.setProperty('--sy', event.clientY - rect.top + 'px');
}
const ticker = computed(() => [...portalContent.news].sort((a, b) => (b.heat || 0) - (a.heat || 0) || b.date.localeCompare(a.date)).slice(0, 8));

// ---- 罗盘 ----
const compassOpen = ref(null);
const spoke = i => {
  const a = -Math.PI / 2 + (i / COMPASS.length) * Math.PI * 2;
  return { x: 170 + Math.cos(a) * 128, y: 170 + Math.sin(a) * 128, lx: 170 + Math.cos(a) * 58, ly: 170 + Math.sin(a) * 58 };
};
const channelOf = id => CHANNELS.find(c => c.id === id);

// ---- 热榜 ----
const hotOffset = ref(0);
const refreshing = ref(false);
// 接入后端时热榜按累计阅读排序；未接入时在内置资讯里轮换
const hot = computed(() => {
  if (portalContent.loaded) return portalContent.hot;
  const ranked = portalContent.news;
  return Array.from({ length: Math.min(5, ranked.length) }, (_, i) => ranked[(i + hotOffset.value) % ranked.length]);
});
const lastFetch = ref(new Date());
const reading = ref(null);
function read(item) {
  reading.value = item;
  void viewNews(item);
}
async function refresh() {
  refreshing.value = true;
  const started = Date.now();
  await reloadContent();
  if (!portalContent.loaded) hotOffset.value = (hotOffset.value + 2) % Math.max(1, portalContent.news.length);
  await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - started))));
  lastFetch.value = new Date();
  refreshing.value = false;
}

// ---- 每日盲盒 ----
const dayIndex = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
// 后台有当日题目时第一题就是它，“再来一题”继续轮换内置题库
const quizzes = computed(quizList);
const quizIndex = ref(portalContent.quiz ? 0 : dayIndex % quizList().length);
const quiz = computed(() => quizzes.value[quizIndex.value % quizzes.value.length]);
const phase = ref('closed'); // closed | open | done
const chosen = ref(null);
const left = ref(30);
let countdown;
function openBox() {
  phase.value = 'open';
  chosen.value = null;
  left.value = 30;
  clearInterval(countdown);
  countdown = setInterval(() => {
    left.value--;
    if (left.value <= 0) answer(-1);
  }, 1000);
}
function answer(index) {
  clearInterval(countdown);
  chosen.value = index;
  phase.value = 'done';
  record('home', 'quiz', 'lessons');
  state.quizDay = String(dayIndex);
}
function nextQuiz() {
  quizIndex.value = (quizIndex.value + 1) % quizzes.value.length;
  openBox();
}
onBeforeUnmount(() => clearInterval(countdown));
</script>

<template>
  <section class="hero" @pointermove="spotlight">
    <ParticleField />
    <div class="hero-spotlight" aria-hidden="true" />
    <div class="hero-scan" aria-hidden="true" />
    <div class="wrap hero-inner">
      <div class="hero-copy">
        <p class="hero-kicker"><span>主题四 · 法治建设与 AI 治理规范</span><span>广西大学人工智能专业 · 课程实践</span></p>
        <h1 class="shimmer-title" data-text="桂法智鉴">桂法<em>智鉴</em></h1>
        <p class="slogan" :aria-label="SLOGAN"><span aria-hidden="true">{{ typed }}</span><i v-if="typed.length < SLOGAN.length" class="caret" aria-hidden="true" /></p>
        <form class="super-search" role="search" @submit.prevent="search()">
          <input ref="searchBox" v-model="question" maxlength="800" placeholder="例如，租房的热水器坏了，房东不修怎么办？" aria-label="AI 法治超级搜索" aria-describedby="consult-hint" />
          <button type="submit" :disabled="consult.pending || !question.trim()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 3Q10 13 1 13Q10 13 10 23Q10 13 19 13Q10 13 10 3ZM19 1v8M15 5h8"/></svg>
            {{ consult.pending ? '解答中' : 'AI 解答' }}
          </button>
        </form>
        <div class="search-privacy">
          <span id="consult-hint">问题将发给{{ aiName() }}，请隐去个人信息。</span>
          <button type="button" :disabled="!question.trim()" @click="search(question, true)">仅本地速查</button>
        </div>
        <div class="search-hints">
          <span>试试：</span>
          <button v-for="h in HINTS" :key="h" type="button" @click="search(h)">{{ h }}</button>
        </div>
        <div class="role-switch" role="group" aria-label="选择你的身份">
          <span>我是：</span>
          <button v-for="r in ROLES" :key="r.id" type="button" :aria-pressed="state.role === r.id" @click="setRole(r.id)">{{ r.name }}</button>
        </div>
        <p class="role-tip" aria-live="polite">{{ role ? role.tip : '选择身份后，将高亮为你推荐的频道。' }}</p>
      </div>
      <div class="globe-box">
        <span class="orbit o1" aria-hidden="true" />
        <span class="orbit o2" aria-hidden="true"><i /></span>
        <span class="orbit o3" aria-hidden="true"><i /></span>
        <Globe />
        <p class="globe-caption">南宁 · 连接北京与东盟十国</p>
      </div>
    </div>
    <div class="pulse-bar">
      <div class="wrap">
        <span class="live">运行脉搏</span>
        <span>收录权威法条<b v-count="LAWS.length" />条</span>
        <span>同步国内外法治资讯<b v-count="portalContent.news.length" />条</span>
        <span :title="remote.counters ? '全站所有访客的累计次数' : '后端未连接，显示本机次数'">{{ remote.counters ? '全站' : '本机' }}累计普法学习<b v-count="remote.counters?.lessons ?? state.counters.lessons" />次</span>
        <span :title="remote.counters ? '全站所有访客的累计次数' : '后端未连接，显示本机次数'">{{ remote.counters ? '全站' : '本机' }}累计合规体检<b v-count="remote.counters?.checks ?? state.counters.checks" />次</span>
        <span style="margin-left:auto" class="num clock">{{ timeText }}</span>
      </div>
    </div>
    <div class="ticker" aria-label="法治热点滚动播报">
      <span class="ticker-tag">热点速递</span>
      <div class="ticker-track">
        <div class="ticker-move">
          <button v-for="(n, i) in [...ticker, ...ticker]" :key="i" type="button" tabindex="-1" @click="read(n)">
            <i aria-hidden="true">◆</i>{{ n.title }}
          </button>
        </div>
      </div>
    </div>
  </section>

  <div class="wrap page-body">
    <section v-if="submitted" ref="board" class="panel reason-board" aria-live="polite">
      <div class="panel-head">
        <h2>法理推演板</h2>
        <span v-if="consult.pending" class="ai-working" role="status">正在检索法条并整理回答</span>
        <span v-else-if="consult.data" class="chip gold">{{ aiName(consult.data.source) }} · {{ result.retrieval === 'semantic' ? '语义检索' : '全库筛选' }}</span>
        <span v-else class="chip">本地规则速查</span>
        <button class="btn small ghost" type="button" @click="editQuestion">{{ consult.pending ? '取消' : '修改问题' }}</button>
      </div>
      <p class="asked">{{ submitted }}</p>
      <div v-if="consult.pending" class="ai-wait">
        <p>正在对照本站 {{ LAWS.length }} 条资料，通常需要十几秒。</p>
        <button class="btn small" type="button" @click="consult.reset">改用本地速查</button>
      </div>
      <template v-else-if="result">
        <div v-if="consult.error" class="ai-wait">
          <span>{{ consult.error }}以下为本地场景参考。</span>
          <button class="btn small" type="button" @click="search(submitted)">重新解答</button>
        </div>
        <div class="answer-layout">
          <div>
            <div class="answer-title"><strong>{{ result.name }}</strong><SpeakButton id="answer" :text="result.steps[3].body" /></div>
            <p class="answer-lead">{{ result.steps[3].body }}</p>
            <dl class="answer-analysis">
              <template v-for="step in result.steps.slice(0, 2)" :key="step.title">
                <dt>{{ step.title }}</dt><dd>{{ step.body }}</dd>
              </template>
            </dl>
            <div class="reason-tools">
              <a v-for="t in result.tools" :key="t.name" class="btn small" :href="toolHref(t)" :target="t.url ? '_blank' : undefined" rel="noopener noreferrer">{{ t.name }} →</a>
            </div>
          </div>
          <div class="answer-sources">
            <div class="answer-title"><strong>参考法条 · {{ result.laws.length }}</strong><a href="https://flk.npc.gov.cn/" target="_blank" rel="noopener noreferrer">国家法律法规数据库 ↗</a></div>
            <p v-if="!result.laws.length" class="note">{{ result.steps[2].body }}</p>
            <details v-for="(law, i) in lawsOf(result.laws)" :key="law.id" :open="i === 0">
              <summary>{{ law.law.replace('中华人民共和国', '') }} · {{ law.article }}</summary>
              <LawCard :law="law" :plain="false" />
            </details>
          </div>
        </div>
        <p class="muted small" style="margin-top:16px">仅供普法学习，请结合具体情况核实条文和适用条件。</p>
      </template>
    </section>

    <div class="home-columns">
      <section v-reveal="0" class="panel">
        <div class="panel-head"><h2>法治思想核心罗盘</h2><span class="aside">十一个坚持</span></div>
        <div class="compass">
          <svg viewBox="0 0 340 340" role="group" aria-label="习近平法治思想十一个坚持">
            <circle cx="170" cy="170" r="150" fill="none" stroke="var(--line-strong)" stroke-dasharray="2 4" />
            <circle cx="170" cy="170" r="128" fill="none" stroke="var(--gold)" stroke-opacity=".5" />
            <line v-for="(c, i) in COMPASS" :key="'l' + i" :x1="spoke(i).lx" :y1="spoke(i).ly" :x2="spoke(i).x" :y2="spoke(i).y" stroke="var(--line-strong)" />
            <circle cx="170" cy="170" r="56" fill="var(--navy)" />
            <text x="170" y="164" text-anchor="middle" fill="var(--panel)" font-size="13" font-weight="700" font-family="var(--serif)">习近平</text>
            <text x="170" y="183" text-anchor="middle" fill="var(--panel)" font-size="13" font-weight="700" font-family="var(--serif)">法治思想</text>
            <g
              v-for="(c, i) in COMPASS" :key="c.title" class="spoke" :class="{ on: compassOpen === c }" tabindex="0" role="button" :aria-label="c.title"
              @click="compassOpen = c" @keydown.enter="compassOpen = c"
            >
              <circle :cx="spoke(i).x" :cy="spoke(i).y" r="24" />
              <text :x="spoke(i).x" :y="spoke(i).y + 4" text-anchor="middle">{{ c.short }}</text>
            </g>
          </svg>
        </div>
        <p class="muted small" style="text-align:center">点击任意一项查看要义与对应频道</p>
      </section>

      <section v-reveal="1" class="panel">
        <div class="panel-head">
          <h2>实时法治热榜 Top 5</h2>
          <button class="btn small" type="button" :disabled="refreshing" @click="refresh">{{ refreshing ? '抓取中…' : '一键刷新' }}</button>
        </div>
        <ol class="hot-list" :style="{ opacity: refreshing ? .4 : 1, transition: 'opacity .2s' }">
          <li v-for="(n, i) in hot" :key="n.id">
            <span class="hot-rank">{{ i + 1 }}</span>
            <div>
              <p class="hot-title">{{ n.title }}</p>
              <p class="hot-meta">{{ n.date }} · {{ portalContent.loaded ? '阅读 ' + (n.views || 0) : '热度 ' + n.heat }}</p>
            </div>
            <button class="btn small" type="button" @click="read(n)">30 秒速读</button>
          </li>
        </ol>
        <p class="muted small" style="margin-top:8px">刷新于 {{ lastFetch.toLocaleTimeString('zh-CN', { hour12: false }) }} · 国内资讯{{ sourceLabel('domestic') }}</p>
      </section>

      <section v-reveal="2" class="panel blind-box">
        <div class="panel-head"><h2>今日法治情景盲盒</h2><span v-if="phase === 'open'" class="timer-ring num">⏱ {{ left }} 秒</span></div>
        <template v-if="phase === 'closed'">
          <svg class="box-art" viewBox="0 0 120 120" aria-hidden="true">
            <path d="M20 46h80v58H20z" fill="#1b2f57" />
            <path d="M14 34h92v16H14z" fill="#24467c" />
            <path d="M54 34h12v70H54z" fill="#c9a55f" />
            <path d="M60 34c-10-18-30-16-26-4 3 7 26 4 26 4zm0 0c10-18 30-16 26-4-3 7-26 4-26 4z" fill="none" stroke="#c9a55f" stroke-width="4" />
            <path d="M30 60 40 70 30 80 20 70zM90 60l10 10-10 10-10-10z" fill="none" stroke="#c9a55f" stroke-opacity=".6" />
            <text x="60" y="88" text-anchor="middle" fill="#f1dfae" font-size="22" font-weight="700">?</text>
          </svg>
          <p class="muted small">每天一道校园或生活法律小判断，限时 30 秒</p>
          <button class="btn primary" type="button" style="margin-top:12px" @click="openBox">开启今日盲盒</button>
        </template>
        <template v-else>
          <p class="quiz-q">{{ quiz.q }}</p>
          <div class="quiz-options">
            <button
              v-for="(o, i) in quiz.options" :key="o" type="button" :disabled="phase === 'done'"
              :class="{ right: phase === 'done' && i === quiz.answer, wrong: phase === 'done' && i === chosen && i !== quiz.answer }"
              @click="answer(i)"
            >{{ o }}</button>
          </div>
          <div v-if="phase === 'done'" style="margin-top:12px;text-align:left">
            <p :style="{ color: chosen === quiz.answer ? 'var(--green)' : 'var(--red)', fontWeight: 700 }">
              {{ chosen === quiz.answer ? '回答正确！' : chosen === -1 ? '时间到！' : '再想想～' }}
            </p>
            <p v-if="LAW_INDEX[quiz.law]" class="small" style="margin-top:4px">依据《{{ LAW_INDEX[quiz.law].law }}》{{ LAW_INDEX[quiz.law].article }}：{{ LAW_INDEX[quiz.law].plain }}</p>
            <p v-if="quiz.explanation" class="small" style="margin-top:4px">解析：{{ quiz.explanation }}</p>
            <button class="btn small" type="button" style="margin-top:8px" @click="nextQuiz">再来一题</button>
          </div>
        </template>
        <div style="margin-top:16px;text-align:left">
          <p class="small muted" style="display:flex;justify-content:space-between"><span>全站法治徽章</span><span class="num">{{ litCount() }} / {{ BADGES.length }}</span></p>
          <div class="progress" style="margin-top:6px"><span :style="{ width: litCount() / BADGES.length * 100 + '%' }" /></div>
          <a class="badge-row" :href="href('/honor')" aria-label="查看徽章">
            <span v-for="b in BADGES" :key="b.id" style="width:30px;height:30px" :title="b.name"><BadgeIcon :char="b.name[0]" :lit="badgeLit(b)" :style="{ opacity: badgeLit(b) ? 1 : .35 }" /></span>
          </a>
        </div>
      </section>
    </div>

    <section v-reveal class="section">
      <div class="panel-head"><h2>五大频道</h2><span class="aside">1 个全景首页 + 5 大深度业务频道</span></div>
      <div class="channel-cards">
        <a v-for="(c, i) in CHANNELS" :key="c.id" v-tilt v-reveal="i" class="channel-card" :class="{ hl: role?.channels.includes(c.id) }" :href="href(c.path)">
          <span class="card-sheen" aria-hidden="true" />
          <span class="card-index" aria-hidden="true">0{{ i + 1 }}</span>
          <span class="seal"><BadgeIcon :char="c.name[0]" :lit="badgeLit(BADGES.find(b => b.id === c.id))" /></span>
          <span class="no">{{ c.no }}</span>
          <h3>{{ c.name }}</h3>
          <p>{{ c.desc }}</p>
          <span class="go">进入频道 →</span>
        </a>
      </div>
    </section>
  </div>

  <Modal v-if="compassOpen" :title="compassOpen.title" @close="compassOpen = null">
    <p><span class="chip gold">精炼要义</span></p>
    <p style="margin-top:8px">{{ compassOpen.essence }}</p>
    <p style="margin-top:14px"><span class="chip">在本站</span></p>
    <p style="margin-top:8px" class="muted">{{ compassOpen.here }}</p>
    <div style="display:flex;gap:8px;margin-top:18px">
      <a class="btn primary" :href="href(channelOf(compassOpen.channel).path)" @click="compassOpen = null">前往「{{ channelOf(compassOpen.channel).name }}」</a>
      <SpeakButton id="compass" :text="compassOpen.title + '。' + compassOpen.essence" />
    </div>
  </Modal>

  <Modal v-if="reading" title="30 秒 AI 法理速读" @close="reading = null">
    <h3>{{ reading.title }}</h3>
    <p class="muted small">{{ reading.date }}<template v-if="reading.sourceName"> · {{ reading.sourceName }}</template></p>
    <dl class="dossier">
      <dt>事件速览</dt><dd>{{ reading.brief }}</dd>
      <dt>涉案法条</dt>
      <dd>
        <span v-if="!reading.laws.length" class="muted">政策文件，无直接适用条文。</span>
        <span v-for="law in lawsOf(reading.laws)" :key="law.id" class="chip gold" style="margin:0 6px 6px 0">《{{ law.law }}》{{ law.article }}</span>
      </dd>
      <template v-if="reading.comment"><dt>思政微评</dt><dd>{{ reading.comment }}</dd></template>
    </dl>
    <div style="margin-top:16px;display:flex;gap:8px">
      <SpeakButton id="hot-read" :text="reading.title + '。' + reading.brief + (reading.comment ? '。思政微评：' + reading.comment : '')" label="听读" />
      <a v-if="reading.source" class="btn" :href="reading.source" target="_blank" rel="noopener noreferrer">查看原文 ↗</a>
      <a class="btn" :href="href('/global')" @click="reading = null">更多资讯 →</a>
    </div>
  </Modal>
</template>
