<!-- 《中国—东盟 AI 合规审查工作台（南宁 AI 边检站）》：第三人称 3D 审查大厅。
     审查官用 WASD 走进审查亭，旅客排队上前；开箱查验 → 盖章 → 弹出“事实 / 规范 / 理论锚点”三层解析。
     Three.js 只在开始值班时按需加载；WebGL 不可用时退回纯面板模式，流程不受影响。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef } from 'vue';
import { applyDecision, BAGS, DAYS, grade, OVERALL_ANCHOR, TRAVELERS } from '../data/checkpoint.js';
import { LAW_INDEX, lawsOf } from '../data/laws.js';
import { record } from '../store.js';
import LawCard from './LawCard.vue';

const QUALITY_KEY = 'gfzj.cp3d.quality';
const phase = ref('intro'); // intro | play | end
const loading = ref(false);
const fallback = ref(false);
const quality = ref(localStorage.getItem(QUALITY_KEY) === 'high' ? 'high' : 'low');
const sound = ref(localStorage.getItem('gfzj.cp3d.sound') !== 'off');
const seated = ref(false);
const prompt = ref('');
const currentId = ref(null);
const opened = ref(false);
const scanned = ref(false);
const bagState = ref('idle'); // idle | scanning | done
const openedItems = ref([]);
const BAG_COLORS = ['#7c2d12', '#1e3a8a', '#14532d', '#581c87', '#9f1239', '#334155'];
const XR_ICON = { laptop: '💻', drive: '💽', usb: '💾', sd: '💾', paper: '📄', poster: '🖼️', box: '📦', camera: '📷', speaker: '🔊', tablet: '📱', phone: '📱', card: '💳', pill: '💊', cooler: '🧊', tea: '🍵' };
const xrayPos = (i, n) => ({ left: 6 + i * (n > 3 ? 23 : 30) + '%', top: (i % 2 ? 42 : 14) + '%', fontSize: n > 3 ? '46px' : '', transform: 'rotate(' + (i % 2 ? 12 : -9) + 'deg)' });
const meters = reactive({ safety: 60, development: 60 });
const history = ref({});
const stage = ref(null);
const canvas = ref(null);
const world = shallowRef(null);
const touch = matchMedia('(pointer: coarse)').matches;
const DONE_KEY = 'gfzj.cp3d.days';
const dayIndex = ref(0);
const day = computed(() => DAYS[dayIndex.value]);
const packages = computed(() => day.value.packages);
const cleared = ref(readCleared());
function readCleared() {
  try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch { return []; }
}

const pkg = computed(() => packages.value.find(p => p.id === currentId.value));
const traveler = computed(() => TRAVELERS[currentId.value]);
const result = computed(() => history.value[currentId.value]);
const bag = computed(() => BAGS[currentId.value] || []);
const canStamp = computed(() => opened.value && bagState.value === 'done');
const done = computed(() => Object.keys(history.value).length);
const binder = computed(() => [...new Set(packages.value.flatMap(p => [...p.laws, ...(p.bagNote?.laws || [])]))].map(id => LAW_INDEX[id]));
const rules = computed(() => binder.value.map(l => `《${l.law.replace('中华人民共和国', '')}》${l.article.replace(/（.*?）/g, '')}`));
const correctCount = computed(() => Object.values(history.value).filter(h => h.correct).length);
const finalGrade = computed(() => grade(correctCount.value, packages.value.length));
const verdictText = v => (v === 'block' ? '违法拦截' : '合规放行');

async function start(index = dayIndex.value) {
  dayIndex.value = index;
  Object.assign(meters, { safety: 60, development: 60 });
  history.value = {};
  currentId.value = null;
  seated.value = false;
  phase.value = 'play';
  await nextTick();
  if (world.value) { world.value.dispose(); world.value = null; }
  loading.value = true;
  try {
    const [{ createWorld }, { loadCharacters }] = await Promise.all([import('../game3d/world.js'), import('../game3d/characters.js')]);
    // 人物模型加载失败时（离线、资源缺失）用几何体小人，不影响游戏
    const characters = await loadCharacters().catch(error => { console.warn('人物模型加载失败', error); return null; });
    if (!canvas.value) return;
    world.value = createWorld(canvas.value, {
      quality: quality.value,
      characters,
      travelers: packages.value.map(p => ({ id: p.id, look: TRAVELERS[p.id].look })),
      rules: rules.value,
      onPrompt: text => { prompt.value = text; },
      onSeated: value => { seated.value = value; },
      onArrive: arrive,
    });
    stage.value?.focus();
  } catch {
    fallback.value = true;
    seated.value = true;
    nextFallback();
  } finally {
    loading.value = false;
  }
}

function arrive(id) {
  currentId.value = id;
  opened.value = false;
  scanned.value = false;
  bagState.value = 'idle';
  openedItems.value = [];
}
function scanBag() {
  bagState.value = 'scanning';
  const id = currentId.value;
  const finish = () => { if (currentId.value === id) bagState.value = 'done'; };
  // 3D 动画暂停（页面不可见或卡顿）时，最多 4 秒也会给出透视结果
  setTimeout(finish, world.value ? 4000 : 800);
  world.value?.scanBag(BAG_COLORS[packages.value.findIndex(p => p.id === id) % BAG_COLORS.length], finish);
}
function nextFallback() {
  const next = packages.value.find(p => !history.value[p.id]);
  if (next) arrive(next.id);
}
function stamp(choice) {
  const { correct, meters: next } = applyDecision(meters, pkg.value, choice);
  Object.assign(meters, next);
  history.value = { ...history.value, [pkg.value.id]: { choice, correct } };
  world.value?.stamp(choice);
}
function nextTraveler() {
  const choice = result.value.choice;
  currentId.value = null;
  if (done.value >= packages.value.length) {
    world.value?.dismiss(choice);
    phase.value = 'end';
    record('global', day.value.action, 'checks');
    if (!cleared.value.includes(day.value.id)) {
      cleared.value = [...cleared.value, day.value.id];
      localStorage.setItem(DONE_KEY, JSON.stringify(cleared.value));
    }
    return;
  }
  if (fallback.value) nextFallback();
  else world.value?.dismiss(choice);
}
function toggleSound() {
  sound.value = !sound.value;
  try { localStorage.setItem('gfzj.cp3d.sound', sound.value ? 'on' : 'off'); } catch { /* 忽略 */ }
  world.value?.setSound(sound.value);
}
function setQuality(q) {
  quality.value = q;
  localStorage.setItem(QUALITY_KEY, q);
  world.value?.setQuality(q);
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.value?.requestFullscreen?.();
}
onBeforeUnmount(() => world.value?.dispose());

const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function printReport() {
  const rows = packages.value.map(p => {
    const h = history.value[p.id];
    const laws = lawsOf(p.laws).map(l => '《' + l.law + '》' + l.article).join('；');
    return `<tr><td>${p.no}<br>${escapeHtml(TRAVELERS[p.id].who)}<br>${escapeHtml(p.declared)}</td><td>${verdictText(h.choice)}${h.correct ? '' : '<br><b>（应' + verdictText(p.verdict) + '）</b>'}</td>`
      + `<td>${escapeHtml(p.fact)}</td><td>${escapeHtml(laws)}</td><td><b>${escapeHtml(p.anchor.title)}</b><br>${escapeHtml(p.anchor.body)}</td></tr>`;
  }).join('');
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><meta charset="utf-8"><title>南宁 AI 边检站审查报告</title>
<style>body{font:14px/1.7 "Microsoft YaHei",sans-serif;margin:32px;color:#222}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #bbb;padding:8px;vertical-align:top;text-align:left}th{background:#f3e7e5}.sum{margin-top:12px;padding:10px 14px;background:#faf5f2;border-left:4px solid #c8102e}</style>
<h1>中国—东盟 AI 合规审查工作台 · ${escapeHtml(day.value.title)} · 审查报告</h1>
<p>审查结论：${escapeHtml(finalGrade.value.title)}，判断正确 ${correctCount.value} / ${packages.value.length}；安全 ${meters.safety}，发展 ${meters.development}。</p>
<table><tr><th>旅客与包裹</th><th>审查决定</th><th>事实</th><th>规范依据</th><th>理论锚点</th></tr>${rows}</table>
<p class="sum"><b>总锚点：${OVERALL_ANCHOR.title}。</b>${escapeHtml(OVERALL_ANCHOR.body)}</p>
<p style="color:#888;font-size:12px">教学模拟案例，人物与企业均为虚构，法条以国家法律法规数据库为准。</p>`);
  win.document.close();
  win.focus();
  win.print();
}
</script>

<template>
  <section class="checkpoint panel" aria-labelledby="cp-title">
    <div class="panel-head">
      <h2 id="cp-title">中国—东盟 AI 合规审查工作台 · 南宁 AI 边检站</h2>
      <span class="aside">3D 互动游戏 · 约 8 分钟</span>
    </div>

    <div ref="stage" class="cp3d" tabindex="-1">
      <canvas v-show="phase !== 'intro' && !fallback" ref="canvas" class="cp3d-canvas" aria-label="审查大厅 3D 场景" />

      <!-- 开场 -->
      <div v-if="phase === 'intro'" class="cp3d-intro">
        <p class="cp-kicker">{{ day.title }}</p>
        <h3>你是南宁 AI 审查站的值班审查官</h3>
        <p>{{ day.brief }}</p>
        <ul class="cp3d-howto">
          <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动，<kbd>Shift</kbd> 跑步</li>
          <li>按住鼠标拖动转视角，滚轮拉近拉远</li>
          <li>走进 1 号审查窗口，按 <kbd>E</kbd> 入座</li>
          <li>每位旅客都要查验申报物品，并让行李过 X 光机、开包查看</li>
        </ul>
        <p class="small">放过违规内容，<b>安全</b>值下降；误拦合规内容，<b>发展</b>值下降。两条都守住，才是好审查官。</p>
        <div class="cp3d-days" role="group" aria-label="选择值班日">
          <button v-for="(d, i) in DAYS" :key="d.id" type="button" :class="{ on: i === dayIndex }" @click="dayIndex = i">
            {{ d.title }}<span v-if="cleared.includes(d.id)" class="tick">✓ 已完成</span>
          </button>
        </div>
        <button class="btn primary" type="button" @click="start()">开始值班</button>
      </div>

      <template v-if="phase !== 'intro'">
        <p v-if="loading" class="cp3d-loading">正在加载审查大厅……</p>
        <div class="cp3d-hud">
          <p class="day">{{ day.title }}</p>
          <div class="meter safety"><span>安全</span><b :style="{ width: meters.safety + '%' }" /><em class="num">{{ meters.safety }}</em></div>
          <div class="meter development"><span>发展</span><b :style="{ width: meters.development + '%' }" /><em class="num">{{ meters.development }}</em></div>
          <p class="num">已审查 {{ done }} / {{ packages.length }}</p>
        </div>
        <div v-if="!fallback" class="cp3d-tools">
          <button type="button" :class="{ on: quality === 'low' }" @click="setQuality('low')">流畅</button>
          <button type="button" :class="{ on: quality === 'high' }" @click="setQuality('high')">高画质</button>
          <button type="button" :title="sound ? '关闭音效' : '开启音效'" :aria-pressed="sound" @click="toggleSound">{{ sound ? '🔊' : '🔇' }}</button>
          <button type="button" title="全屏" @click="fullscreen">⛶</button>
        </div>
        <p v-if="prompt && !currentId && phase === 'play'" class="cp3d-prompt">{{ prompt }}</p>
        <div v-if="phase === 'play' && !seated && !fallback" class="cp3d-skip">
          <span v-if="!touch" class="small">WASD 移动 · 拖动转视角 · E 互动</span>
          <button class="btn small" type="button" @click="world?.seat()">{{ touch ? '直接入座开始审查' : '跳过走动，直接入座' }}</button>
        </div>
        <p v-if="fallback" class="cp3d-prompt">当前浏览器不支持 3D，已切换为面板模式</p>

        <!-- 审查面板 -->
        <aside v-if="pkg && phase === 'play'" class="cp3d-panel" @keydown.stop>
          <div class="speech">
            <b>{{ traveler.who }}</b>
            <p>“{{ traveler.line }}”</p>
          </div>
          <div class="cp-manifest">
            <span class="chip gold">申报单</span>
            <b>{{ pkg.no }}</b><span>{{ pkg.from }} → {{ pkg.to }}</span><span>{{ pkg.declared }}</span><span v-if="pkg.carry" class="carry">行李申报：{{ pkg.carry }}</span>
          </div>

          <div v-if="!result" class="cp3d-steps">
            <button class="btn small" :class="{ primary: !opened }" type="button" :disabled="opened" @click="opened = true">① {{ opened ? '已查验申报物品' : '查验申报物品' }}</button>
            <button class="btn small" :class="{ primary: opened && bagState === 'idle' }" type="button" :disabled="bagState !== 'idle'" @click="scanBag">
              ② {{ bagState === 'idle' ? '行李过机' : bagState === 'scanning' ? '行李正在过机……' : '行李已过机' }}
            </button>
          </div>
          <template v-if="opened">
            <div v-if="pkg.kind === 'image'" class="ev-image">
              <div class="poster" :aria-label="pkg.evidence.caption">
                <i class="m1" /><i class="m2" /><i class="m3" /><i class="river" />
                <span class="cap">{{ pkg.evidence.caption }}</span>
                <span v-if="pkg.evidence.label" class="ai-label">AI 生成</span>
              </div>
              <dl class="ev-meta"><template v-for="[k, v] in pkg.evidence.meta" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template></dl>
            </div>
            <div v-else-if="pkg.kind === 'text'" class="ev-text">
              <p v-for="[lang, line] in pkg.evidence.lines" :key="line"><span class="chip">{{ lang }}</span>{{ line }}</p>
              <p class="muted small">{{ pkg.evidence.footer }}</p>
            </div>
            <pre v-else-if="pkg.kind === 'code'" class="ev-code"><code><span
              v-for="(line, i) in pkg.evidence.lines" :key="i" :class="{ hit: scanned && pkg.evidence.bad.includes(i) }"
            >{{ String(i + 1).padStart(2) }}  {{ line }}
</span></code></pre>
            <div v-else-if="pkg.kind === 'data'" class="ev-data">
              <p class="small"><b>接收方</b>{{ pkg.evidence.dest }}<span class="muted"> · {{ pkg.evidence.volume }}</span></p>
              <table>
                <thead><tr><th>传输字段</th><th>样例</th><th>信息类别</th></tr></thead>
                <tbody>
                  <tr v-for="[name, sample, type] in pkg.evidence.fields" :key="name" :class="scanned && type !== '一般' ? 'hot' : ''">
                    <td>{{ name }}</td><td class="mono">{{ sample }}</td><td>{{ scanned ? type : '？' }}</td>
                  </tr>
                </tbody>
              </table>
              <p class="small muted">随附材料</p>
              <ul class="docs">
                <li v-for="[name, ok] in pkg.evidence.docs" :key="name" :class="ok ? 'ok' : 'miss'">{{ ok ? '📎 ' : '✗ 未提供：' }}{{ name }}</li>
              </ul>
            </div>
            <div v-else class="ev-audio">
              <div class="wave" aria-hidden="true"><i v-for="n in 36" :key="n" :style="{ height: 14 + ((n * 37) % 23) * 1.6 + 'px' }" /></div>
              <p class="small muted">时长 {{ pkg.evidence.duration }}</p>
              <p>{{ pkg.evidence.transcript }}</p>
              <dl class="ev-meta"><template v-for="[k, v] in pkg.evidence.meta" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template></dl>
            </div>

            <button v-if="!scanned" class="btn small" type="button" @click="scanned = true">规则扫描（辅助）</button>
            <ul v-else class="scan-list" aria-live="polite">
              <li v-for="s in pkg.scan" :key="s.text" :class="s.ok ? 'ok' : 'bad'">{{ s.ok ? '✓' : '✗' }} {{ s.text }}</li>
            </ul>

          </template>

          <div v-if="bagState === 'done'" class="xray">
            <p class="xray-title">X 光透视 · {{ traveler.who.split(' · ')[1] }}的行李（{{ bag.length }} 件）</p>
            <div class="xray-view" aria-hidden="true">
              <span v-for="(item, i) in bag" :key="i" class="xr-item" :class="{ dense: item[4] }" :style="xrayPos(i, bag.length)">{{ XR_ICON[item[0]] }}</span>
            </div>
            <p v-if="bag.some(item => item[4])" class="small muted">橙色阴影是高密度物品，开包核实后再判断；合法物品也可能显影。</p>
            <ul class="xray-list">
              <li v-for="(item, i) in bag" :key="i" :class="{ flag: openedItems.includes(i) && item[3] }">
                <span class="ico">{{ XR_ICON[item[0]] }}</span>
                <b>{{ item[1] }}</b>
                <button v-if="!openedItems.includes(i)" class="btn small" type="button" @click="openedItems.push(i)">开包查看</button>
                <span v-else class="note">{{ item[3] ? '⚠ ' : '' }}{{ item[2] }}</span>
              </li>
            </ul>
          </div>

            <details v-if="!result" class="cp-binder">
              <summary>翻看案头法规（{{ binder.length }} 条）</summary>
              <details v-for="law in binder" :key="law.id">
                <summary>{{ law.law.replace('中华人民共和国', '') }} · {{ law.article }}</summary>
                <LawCard :law="law" :plain="false" />
              </details>
            </details>

            <div v-if="!result && canStamp" class="cp-stamps">
              <button class="stamp-btn pass" type="button" @click="stamp('pass')">合规放行</button>
              <button class="stamp-btn block" type="button" @click="stamp('block')">违法拦截</button>
            </div>
            <p v-else-if="!result" class="small muted">完成 ① 申报物品查验和 ② 行李检查后，才能盖章。</p>

          <div v-if="result" class="cp-verdict" :class="result.correct ? 'right' : 'wrong'" role="status">
            <p class="head">{{ result.correct ? '判断正确' : '判断有误' }} · 应当{{ verdictText(pkg.verdict) }}</p>
            <ol class="anchors">
              <li><span>事实</span>{{ pkg.fact }}</li>
              <li><span>规范</span>{{ pkg.norm }}<em v-for="law in lawsOf(pkg.laws)" :key="law.id" class="chip gold">《{{ law.law.replace('中华人民共和国', '') }}》{{ law.article }}</em></li>
              <li v-if="pkg.bagNote"><span>行李</span>{{ pkg.bagNote.text }}<em v-for="law in lawsOf(pkg.bagNote.laws)" :key="law.id" class="chip gold">《{{ law.law.replace('中华人民共和国', '') }}》{{ law.article }}</em></li>
              <li class="theory"><span>理论锚点</span><b>{{ pkg.anchor.title }}</b>{{ pkg.anchor.body }}</li>
            </ol>
            <button class="btn primary" type="button" @click="nextTraveler">{{ done >= packages.length ? '下班，查看审查报告' : '请下一位' }}</button>
          </div>
        </aside>
      </template>
    </div>

    <!-- 结算 -->
    <div v-if="phase === 'end'" class="cp-end">
      <div class="cp-end-head">
        <div>
          <p class="cp-kicker">{{ day.title }} · 值班结束</p>
          <h3>{{ finalGrade.title }}</h3>
          <p class="muted">{{ finalGrade.note }} 判断正确 {{ correctCount }} / {{ packages.length }}。</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" type="button" @click="printReport">打印 / 导出审查报告</button>
          <button v-if="DAYS[dayIndex + 1]" class="btn primary" type="button" @click="start(dayIndex + 1)">进入{{ DAYS[dayIndex + 1].title.split(' · ')[0] }}</button>
          <button class="btn" type="button" @click="start()">再值一班</button>
          <button class="btn" type="button" @click="phase = 'intro'">选择其他日</button>
        </div>
      </div>
      <table class="cp-report">
        <thead><tr><th>旅客与包裹</th><th>你的决定</th><th>规范依据</th><th>理论锚点</th></tr></thead>
        <tbody>
          <tr v-for="p in packages" :key="p.id" :class="{ miss: !history[p.id]?.correct }">
            <td><b>{{ TRAVELERS[p.id].who }}</b><br><span class="small muted">{{ p.no }} · {{ p.declared }}</span></td>
            <td>{{ verdictText(history[p.id]?.choice) }}<span v-if="!history[p.id]?.correct" class="small" style="color:var(--red)"><br>应{{ verdictText(p.verdict) }}</span></td>
            <td class="small">{{ lawsOf(p.laws).map(l => '《' + l.law.replace('中华人民共和国', '') + '》' + l.article).join('；') }}</td>
            <td class="small"><b>{{ p.anchor.title }}</b></td>
          </tr>
        </tbody>
      </table>
      <p class="note" style="margin-top:12px"><b>总锚点 · {{ OVERALL_ANCHOR.title }}：</b>{{ OVERALL_ANCHOR.body }}</p>
    </div>
  </section>
</template>
