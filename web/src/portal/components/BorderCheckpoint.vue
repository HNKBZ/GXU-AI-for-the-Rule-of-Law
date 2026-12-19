<!-- 《法治边境线——南宁智慧边检站》：第三人称 3D 边检大厅，主线是全面依法治国，AI 只是其中一类情境。
     两种关卡：执法情境（先核实，再四选一，见 IncidentPanel.vue）和查验案件（询问 → 查验 → 行李过机 → 选依据、盖章）。
     玩家检查旅客，法律也约束玩家：越权的处置会记入执法监督记录，并影响评价。
     Three.js 只在开始值班时按需加载；WebGL 不可用时退回纯面板模式，流程不受影响。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue';
import { applyDecision, BAGS, OVERALL_ANCHOR } from '../data/checkpoint.js';
import { BASIS, basisOptions, clampMeter, PATROL, QUESTIONS, reviewProcedure } from '../data/duty.js';
import { decideIncident, evaluate, METERS, NIGHT, nightEvents, SHIFTS, THEMES, themeScores } from '../data/shifts.js';
import { drawXray } from '../game3d/xray.js';
import { LAW_INDEX, lawsOf } from '../data/laws.js';
import { record } from '../store.js';
import IncidentPanel from './IncidentPanel.vue';
import LawCard from './LawCard.vue';

const QUALITY_KEY = 'gfzj.cp3d.quality';
const phase = ref('intro'); // intro | play | end
const loading = ref(false);
const fallback = ref(false);
const touch = matchMedia('(pointer: coarse)').matches;
// 电脑默认高画质，卡顿时场景会自动降级；触屏设备默认流畅
const quality = ref(localStorage.getItem(QUALITY_KEY) || (touch ? 'low' : 'high'));
const notice = ref('');
const sound = ref(localStorage.getItem('gfzj.cp3d.sound') !== 'off');
const seated = ref(false);
const prompt = ref('');
const promptAction = ref(false);
const currentId = ref(null);
const opened = ref(false);
const scanned = ref(false);
const bagState = ref('idle'); // idle | scanning | done
const openedItems = ref([]);
const BAG_COLORS = ['#7c2d12', '#1e3a8a', '#14532d', '#581c87', '#9f1239', '#334155'];
const asked = ref([]);
const basisOpen = ref(false);
const patrolSeen = ref([]);
const patrolId = ref(null);
const xrayCanvas = ref(null);
const heard = ref(true); // 来电是否已经接听
const meters = reactive({ safety: 60, rights: 60, procedure: 60 });
const history = ref({});
const stage = ref(null);
const canvas = ref(null);
const world = shallowRef(null);
const DONE_KEY = 'gfzj.cp3d.shifts';
const dayIndex = ref(0);
const nightShift = ref({ ...NIGHT, events: nightEvents() });
const shifts = computed(() => [...SHIFTS, nightShift.value]);
const day = computed(() => shifts.value[dayIndex.value]);
const events = computed(() => day.value.events);
const cleared = ref(readCleared());
function readCleared() {
  try { return JSON.parse(localStorage.getItem(DONE_KEY)) || []; } catch { return []; }
}

const pkg = computed(() => events.value.find(p => p.id === currentId.value));
const isIncident = computed(() => Boolean(pkg.value?.options));
const result = computed(() => history.value[currentId.value]);
const bag = computed(() => BAGS[currentId.value] || []);
const canStamp = computed(() => opened.value && bagState.value === 'done');
const done = computed(() => Object.keys(history.value).length);
const binder = computed(() => [...new Set(events.value.flatMap(p => [...p.laws, ...(p.bagNote?.laws || [])]))].map(id => LAW_INDEX[id]));
const rules = computed(() => binder.value.map(lawName));
const correctCount = computed(() => Object.values(history.value).filter(h => h.correct).length);
const breaches = computed(() => events.value.filter(e => history.value[e.id]?.breach));
const finalGrade = computed(() => evaluate(correctCount.value, events.value.length, breaches.value.length));
const scores = computed(() => themeScores(events.value, history.value));
const lawName = law => `《${law.law.replace('中华人民共和国', '')}》${law.article.replace(/（.*?）/g, '')}`;
const patrolCard = computed(() => PATROL[patrolId.value]);
const lawFull = law => `《${law.law.replace('中华人民共和国', '')}》${law.article}`;
const verdictText = v => (v === 'block' ? '依法拦截' : '依法放行');
const decisionText = e => (e.options ? e.options[history.value[e.id].picked].text : verdictText(history.value[e.id].choice));
const shouldText = e => (e.options ? e.options.find(o => o.ok).text : verdictText(e.verdict));

async function start(index = dayIndex.value) {
  dayIndex.value = index;
  if (day.value.id === NIGHT.id) nightShift.value = { ...NIGHT, events: nightEvents() };
  Object.assign(meters, { safety: 60, rights: 60, procedure: 60 });
  patrolSeen.value = [];
  patrolId.value = null;
  notice.value = '';
  prompt.value = '';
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
      mood: day.value.mood,
      travelers: events.value.map((p, i) => ({ id: p.id, look: p.look, color: BAG_COLORS[i % BAG_COLORS.length] })),
      rules: rules.value,
      onPrompt: (text, action) => { prompt.value = text; promptAction.value = action; },
      onSeated: value => { seated.value = value; },
      onArrive: arrive,
      onInspect: inspect,
      onQuality: q => { quality.value = q; notify('画面有些卡，已自动切换到流畅模式'); },
    });
    world.value.setSound(sound.value);
    stage.value?.focus();
  } catch (error) {
    console.warn('3D 场景启动失败，改用面板模式', error);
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
  asked.value = [];
  basisOpen.value = false;
  heard.value = pkg.value.cue !== 'phone';
  world.value?.cue(pkg.value.cue);
  if (isIncident.value) world.value?.showCase(pkg.value.cue === 'alarm'
    ? [{ text: '系统报警', size: 48, color: '#fca5a5' }, { text: pkg.value.title, size: 40 }, { text: '机器提示，须人工复核', size: 26, bold: false }]
    : [{ text: pkg.value.no, size: 44, color: '#f6d98b' }, { text: THEMES[pkg.value.theme].name, size: 36 }, { text: '旅客正在窗口办理', size: 26, bold: false }], pkg.value.cue === 'alarm' ? '#5f1220' : undefined);
  else world.value?.showCase([{ text: pkg.value.no, size: 44, color: '#f6d98b' }, { text: pkg.value.from + ' → ' + pkg.value.to, size: 32 }, { text: pkg.value.declared, size: 26, bold: false }]);
}
let noticeTimer = 0;
function notify(text) {
  notice.value = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.value = ''; }, 5000);
}
// —— 巡岗 ——
const patrolClose = ref(null);
async function inspect(id) {
  patrolId.value = id;
  world.value?.setPaused(true);
  if (!patrolSeen.value.includes(id)) {
    patrolSeen.value = [...patrolSeen.value, id];
    meters.procedure = clampMeter(meters.procedure + 2);
  }
  await nextTick();
  patrolClose.value?.focus();
}
function closePatrol() {
  patrolId.value = null;
  world.value?.setPaused(false);
  stage.value?.focus();
}
function answerCall() {
  heard.value = true;
  world.value?.cue(null);
}
function ask(i) {
  asked.value.push(i);
  world.value?.talk();
}
// 面板里的透视图与 3D 场景中的显示器使用同一套绘制
watch([bagState, currentId], async () => {
  if (bagState.value !== 'done') return;
  await nextTick();
  const c = xrayCanvas.value;
  if (c) drawXray(c.getContext('2d'), c.width, c.height, bag.value);
});
// 作出决定后把解析滚到面板顶部
const panel = ref(null);
const verdict = ref(null);
watch(result, async value => {
  if (!value) return;
  await nextTick();
  if (panel.value && verdict.value) panel.value.scrollTop = verdict.value.offsetTop - 12;
});
function scanBag() {
  bagState.value = 'scanning';
  const id = currentId.value;
  const finish = () => { if (currentId.value === id) bagState.value = 'done'; };
  // 3D 动画暂停（页面不可见或卡顿）时，最多 4 秒也会给出透视结果
  setTimeout(finish, world.value ? 4000 : 800);
  world.value?.scanBag(bag.value, finish);
}
function nextFallback() {
  const next = events.value.find(p => !history.value[p.id]);
  if (next) arrive(next.id);
}
// 记录本次处置，并算出三项数值各变化了多少
function settle(next, entry) {
  const changes = Object.keys(METERS).map(key => [METERS[key], next[key] - meters[key]]).filter(([, d]) => d);
  Object.assign(meters, next);
  history.value = { ...history.value, [pkg.value.id]: { ...entry, changes } };
}
function decide(picked) {
  const option = pkg.value.options[picked];
  const { meters: next, ...outcome } = decideIncident(meters, pkg.value, picked, asked.value.length);
  settle(next, { ...outcome, picked, choice: option.exit });
  if (option.breach && breaches.value.length === 2) notify('督察提醒：本班已有两次越权记录，请先想清楚依据再决定');
  if (option.exit === 'pass') world.value?.stamp('pass');
  else world.value?.talk();
}
function stamp(choice, basis = null) {
  const { correct, meters: next } = applyDecision(meters, pkg.value, choice);
  const { checks, delta } = reviewProcedure(pkg.value, { choice, basis, asked: asked.value.length, opened: openedItems.value.length, total: bag.value.length });
  basisOpen.value = false;
  settle({ ...next, procedure: clampMeter(meters.procedure + delta) }, { choice, correct, checks });
  world.value?.stamp(choice);
}
function nextTraveler() {
  const choice = result.value.choice;
  currentId.value = null;
  if (done.value >= events.value.length) {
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
function toIntro() {
  world.value?.dispose();
  world.value = null;
  phase.value = 'intro';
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
onBeforeUnmount(() => { clearTimeout(noticeTimer); world.value?.dispose(); });

const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function printReport() {
  const rows = events.value.map(e => {
    const h = history.value[e.id];
    return `<tr><td>${e.no}<br>${escapeHtml(e.who)}<br>${escapeHtml(e.title || e.declared)}</td><td>${THEMES[e.theme].name}</td><td>${escapeHtml(decisionText(e))}${h.correct ? '' : '<br><b>应当：' + escapeHtml(shouldText(e)) + '</b>'}<br>${h.checks.map(c => (c.ok ? '✓ ' : '✗ ') + c.text).join('<br>')}</td>`
      + `<td>${escapeHtml(lawsOf(e.laws).map(lawFull).join('；'))}<br>${escapeHtml(e.norm)}</td><td><b>${escapeHtml(e.anchor.title)}</b><br>${escapeHtml(e.anchor.body)}<br><small>专题04 第 ${e.slide[0]} 页 · ${escapeHtml(e.slide[1])}</small></td></tr>`;
  }).join('');
  const supervision = breaches.value.length
    ? '<ul>' + breaches.value.map(e => `<li>${escapeHtml(e.who)}：${escapeHtml(decisionText(e))}（${escapeHtml(lawFull(LAW_INDEX[history.value[e.id].breach]))}）</li>`).join('') + '</ul>'
    : '<p>本班没有越权记录。</p>';
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><meta charset="utf-8"><title>法治边境线执法报告</title>
<style>body{font:14px/1.7 "Microsoft YaHei",sans-serif;margin:32px;color:#222}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:20px 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #bbb;padding:8px;vertical-align:top;text-align:left}th{background:#f3e7e5}.sum{margin-top:12px;padding:10px 14px;background:#faf5f2;border-left:4px solid #c8102e}</style>
<h1>法治边境线——南宁智慧边检站 · ${escapeHtml(day.value.title)} · 执法报告</h1>
<p>评价：${escapeHtml(finalGrade.value.title)}，处置得当 ${correctCount.value} / ${events.value.length}；安全 ${meters.safety}，权利 ${meters.rights}，规范 ${meters.procedure}。${scores.value.map(t => t.name + ' ' + t.correct + '/' + t.total).join('，')}。</p>
<table><tr><th>旅客与事项</th><th>主题</th><th>你的处置</th><th>规范依据</th><th>理论锚点</th></tr>${rows}</table>
<h2>执法监督记录</h2>${supervision}
<p class="sum"><b>总锚点：${OVERALL_ANCHOR.title}。</b>${escapeHtml(OVERALL_ANCHOR.body)}</p>
<p style="color:#888;font-size:12px">教学模拟案例。岗位、人物和情境均为虚构，现实中边检、海关等机关各有分工；法条以国家法律法规数据库为准。</p>`);
  win.document.close();
  win.focus();
  win.print();
}
</script>

<template>
  <section class="checkpoint panel" aria-labelledby="cp-title">
    <div class="panel-head">
      <h2 id="cp-title">法治边境线——南宁智慧边检站</h2>
      <span class="aside">3D 互动游戏 · 每班约 10 分钟</span>
    </div>

    <div ref="stage" class="cp3d" tabindex="-1">
      <canvas v-show="phase !== 'intro' && !fallback" ref="canvas" class="cp3d-canvas" aria-label="边检大厅 3D 场景" />

      <!-- 开场 -->
      <div v-if="phase === 'intro'" class="cp3d-intro">
        <p class="cp-kicker">{{ day.title }}</p>
        <h3>你检查旅客，法律也约束你</h3>
        <p>{{ day.brief }}</p>
        <ul class="cp3d-howto">
          <li v-if="touch">点地面走过去，拖动画面转视角</li>
          <li v-else><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动，<kbd>Shift</kbd> 跑步</li>
          <li v-if="!touch">按住鼠标拖动转视角，滚轮拉近拉远</li>
          <li>跟着金色标记巡岗，再走进 1 号查验窗口，<template v-if="touch">点提示</template><template v-else>按 <kbd>E</kbd></template> 查看或入座</li>
          <li>有的旅客要查行李，有的会给你出难题：先核实，再决定</li>
        </ul>
        <p class="small">放过违法，<b>安全</b>值下降；侵犯旅客权利，<b>权利</b>值下降；不按程序、没有依据，<b>规范</b>值下降。越权的处置会记入执法监督记录。</p>
        <div class="cp3d-days" role="group" aria-label="选择值班日">
          <button v-for="(d, i) in shifts" :key="d.id" type="button" :class="{ on: i === dayIndex }" @click="dayIndex = i">
            {{ d.title }}<span v-if="cleared.includes(d.id)" class="tick">✓ 已完成</span>
          </button>
        </div>
        <button class="btn primary" type="button" @click="start()">开始值班</button>
        <p class="small cp3d-note">岗位、人物和情境均为教学虚构，现实中边检、海关等机关各有分工。</p>
      </div>

      <template v-if="phase !== 'intro'">
        <p v-if="loading" class="cp3d-loading">正在加载边检大厅……</p>
        <div class="cp3d-hud" :class="{ busy: pkg && phase === 'play' }">
          <p class="day">{{ day.title }}</p>
          <div class="meter safety"><span>安全</span><b :style="{ width: meters.safety + '%' }" /><em class="num">{{ meters.safety }}</em></div>
          <div class="meter rights"><span>权利</span><b :style="{ width: meters.rights + '%' }" /><em class="num">{{ meters.rights }}</em></div>
          <div class="meter procedure"><span>规范</span><b :style="{ width: meters.procedure + '%' }" /><em class="num">{{ meters.procedure }}</em></div>
          <p class="num">已处理 {{ done }} / {{ events.length }}<template v-if="breaches.length"> · <span class="breach">越权 {{ breaches.length }} 次</span></template><template v-if="!fallback && !seated"> · 巡岗 {{ patrolSeen.length }} / {{ Object.keys(PATROL).length }}</template></p>
        </div>
        <div v-if="!fallback" class="cp3d-tools">
          <button type="button" :class="{ on: quality === 'low' }" @click="setQuality('low')">流畅</button>
          <button type="button" :class="{ on: quality === 'high' }" @click="setQuality('high')">高画质</button>
          <button type="button" :title="sound ? '关闭音效' : '开启音效'" :aria-pressed="sound" @click="toggleSound">{{ sound ? '🔊' : '🔇' }}</button>
          <button type="button" title="全屏" @click="fullscreen">⛶</button>
        </div>
        <button v-if="prompt && promptAction && !currentId && phase === 'play'" class="cp3d-prompt action" type="button" @click="world?.interact()"><kbd v-if="!touch">E</kbd>{{ prompt }}</button>
        <p v-else-if="prompt && !currentId && phase === 'play'" class="cp3d-prompt">{{ prompt }}</p>
        <div v-if="phase === 'play' && !seated && !fallback" class="cp3d-skip">
          <span class="small">{{ touch ? '点地面走动 · 拖动转视角' : 'WASD 移动 · 拖动转视角 · E 互动' }}</span>
          <button class="btn small" type="button" @click="world?.seat()">{{ touch ? '直接入座' : '跳过走动，直接入座' }}</button>
        </div>
        <p v-if="notice" class="cp3d-notice" role="status">{{ notice }}</p>
        <div v-if="patrolCard" class="cp3d-card" role="dialog" aria-modal="true" :aria-label="patrolCard.title" @keydown.stop @keydown.esc="closePatrol" @keydown.e="closePatrol">
          <p class="cp-kicker">巡岗 {{ patrolSeen.length }} / {{ Object.keys(PATROL).length }}</p>
          <h4>{{ patrolCard.title }}</h4>
          <p>{{ patrolCard.text }}</p>
          <LawCard :law="LAW_INDEX[patrolCard.law]" />
          <button ref="patrolClose" class="btn primary" type="button" @click="closePatrol">继续巡岗</button>
        </div>
        <p v-if="fallback" class="cp3d-prompt">当前浏览器不支持 3D，已切换为面板模式</p>

        <!-- 办理面板 -->
        <aside v-if="pkg && phase === 'play'" ref="panel" class="cp3d-panel" @keydown.stop>
          <p v-if="isIncident" class="cp-topic"><span class="chip gold">{{ THEMES[pkg.theme].name }}</span><b>{{ pkg.title }}</b><span class="num small muted">{{ pkg.no }}</span></p>
          <div class="speech">
            <b>{{ pkg.who }}</b>
            <p>“{{ pkg.line }}”</p>
            <template v-if="!isIncident">
            <template v-for="i in asked" :key="i">
              <p class="q">问：{{ QUESTIONS[pkg.id][i][0] }}</p>
              <p>“{{ QUESTIONS[pkg.id][i][1] }}”</p>
            </template>
            <div v-if="!result && asked.length < 3" class="cp-ask" role="group" aria-label="询问旅客">
              <template v-for="(q, i) in QUESTIONS[pkg.id]" :key="i"><button v-if="!asked.includes(i)" type="button" @click="ask(i)">{{ q[0] }}</button></template>
            </div>
            </template>
          </div>

          <IncidentPanel v-if="isIncident" :event="pkg" :checked="asked" :heard="heard" :result="result" @answer="answerCall" @check="ask" @decide="decide" />

          <template v-else>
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
            <dl v-else-if="pkg.kind === 'form'" class="ev-meta ev-text form"><template v-for="[k, v] in pkg.evidence.rows" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template></dl>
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
            <p class="xray-title">X 光透视 · {{ pkg.who.split(' · ')[1] }}的行李（{{ bag.length }} 件）</p>
            <canvas ref="xrayCanvas" class="xray-view" width="860" height="290" role="img" :aria-label="'透视图：' + bag.map(item => item[1]).join('、')" />
            <p v-if="bag.some(item => item[4])" class="small muted">红框表示机器看不清，需要开包核实；合法物品也可能被框出。</p>
            <ul class="xray-list">
              <li v-for="(item, i) in bag" :key="i" :class="{ flag: openedItems.includes(i) && item[3] }">
                <span class="ico num">{{ i + 1 }}</span>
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

            <div v-if="!result && canStamp && basisOpen" class="cp-basis">
              <p><b>拦截依据是哪一条？</b><span class="small muted">没有依据就不能拦截。</span></p>
              <button v-for="law in lawsOf(basisOptions(pkg.id))" :key="law.id" type="button" @click="stamp('block', law.id)">
                <b>{{ lawName(law) }}</b><span>{{ law.plain }}</span>
              </button>
              <button class="back" type="button" @click="basisOpen = false">都不适用，重新判断</button>
            </div>
            <div v-else-if="!result && canStamp" class="cp-stamps">
              <button class="stamp-btn pass" type="button" @click="stamp('pass')">依法放行</button>
              <button class="stamp-btn block" type="button" @click="basisOpen = true">依法拦截</button>
            </div>
            <p v-if="!result && canStamp && openedItems.length < bag.length" class="small muted">还有 {{ bag.length - openedItems.length }} 件行李没有开包。</p>
            <p v-else-if="!result && !canStamp" class="small muted">完成 ① 申报物品查验和 ② 行李检查后，才能盖章。</p>
          </template>

          <div v-if="result" ref="verdict" class="cp-verdict" :class="result.correct ? 'right' : 'wrong'" role="status">
            <p class="head"><template v-if="isIncident">{{ result.correct ? '处置得当' : '处置不当' }}</template><template v-else>{{ result.correct ? '判断正确' : '判断有误' }} · 应当{{ verdictText(pkg.verdict) }}</template></p>
            <div v-if="isIncident" class="cp-outcome">
              <p><b>你的处置：</b>{{ decisionText(pkg) }}</p>
              <p>{{ pkg.options[result.picked].why }}</p>
              <div v-if="!result.correct" class="best">
                <p><b>更合适的做法：</b>{{ shouldText(pkg) }}</p>
                <p>{{ pkg.options.find(o => o.ok).why }}</p>
              </div>
              <div v-if="result.breach" class="cp-breach">
                <p><b>记入执法监督记录</b></p>
                <p>约束你的条文是{{ lawFull(LAW_INDEX[result.breach]) }}：{{ LAW_INDEX[result.breach].plain }}</p>
              </div>
            </div>
            <ul class="cp-checks" aria-label="办案程序">
              <li v-for="c in result.checks" :key="c.text" :class="c.ok ? 'ok' : 'miss'">{{ c.ok ? '✓' : '✗' }} {{ c.text }}</li>
              <li v-for="[name, d] in result.changes" :key="name" class="num">{{ name }} {{ d > 0 ? '+' : '−' }}{{ Math.abs(d) }}</li>
            </ul>
            <p v-if="!isIncident && result.choice === 'block' && pkg.verdict === 'block' && !result.checks[2].ok" class="small">准确的依据是{{ lawName(LAW_INDEX[BASIS[pkg.id][0]]) }}。</p>
            <ol class="anchors">
              <li v-if="pkg.fact"><span>事实</span>{{ pkg.fact }}</li>
              <li><span>规范</span>{{ pkg.norm }}<em v-for="law in lawsOf(pkg.laws)" :key="law.id" class="chip gold">《{{ law.law.replace('中华人民共和国', '') }}》{{ law.article }}</em></li>
              <li v-if="pkg.bagNote"><span>行李</span>{{ pkg.bagNote.text }}<em v-for="law in lawsOf(pkg.bagNote.laws)" :key="law.id" class="chip gold">《{{ law.law.replace('中华人民共和国', '') }}》{{ law.article }}</em></li>
              <li class="theory"><span>理论锚点</span><b>{{ pkg.anchor.title }}</b>{{ pkg.anchor.body }}<small>专题04《法治建设与 AI 治理规范》第 {{ pkg.slide[0] }} 页 · {{ pkg.slide[1] }}</small></li>
            </ol>
            <button class="btn primary" type="button" @click="nextTraveler">{{ done >= events.length ? '下班，查看执法报告' : '请下一位' }}</button>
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
          <p class="muted">{{ finalGrade.note }} 处置得当 {{ correctCount }} / {{ events.length }}；安全 {{ meters.safety }}，权利 {{ meters.rights }}，规范 {{ meters.procedure }}。</p>
          <p class="cp-scores"><span v-for="t in scores" :key="t.id" class="chip" :class="{ gold: t.correct === t.total }">{{ t.name }} {{ t.correct }} / {{ t.total }}</span></p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" type="button" @click="printReport">打印 / 导出执法报告</button>
          <button v-if="shifts[dayIndex + 1]" class="btn primary" type="button" @click="start(dayIndex + 1)">进入{{ shifts[dayIndex + 1].title.split(' · ')[0] }}</button>
          <button class="btn" type="button" @click="start()">再值一班</button>
          <button class="btn" type="button" @click="toIntro">选择其他班次</button>
        </div>
      </div>
      <div class="cp-watch" :class="{ clean: !breaches.length }">
        <h4>法律也在约束你</h4>
        <p v-if="!breaches.length">本班没有越权记录。每一次处置都有依据、按程序，旅客不服也能找到救济的途径。</p>
        <ul v-else>
          <li v-for="e in breaches" :key="e.id"><b>{{ e.title }}</b>你选择了“{{ decisionText(e) }}”<em class="chip gold">{{ lawFull(LAW_INDEX[history[e.id].breach]) }}</em><span class="small muted">{{ LAW_INDEX[history[e.id].breach].plain }}</span></li>
        </ul>
      </div>
      <table class="cp-report">
        <thead><tr><th>旅客与事项</th><th>你的处置</th><th>办案程序</th><th>规范依据</th><th>理论锚点</th></tr></thead>
        <tbody>
          <tr v-for="p in events" :key="p.id" :class="{ miss: !history[p.id]?.correct }">
            <td><b>{{ p.who }}</b><br><span class="small muted">{{ p.no }} · {{ p.title || p.declared }}</span></td>
            <td data-label="你的处置">{{ decisionText(p) }}<span v-if="!history[p.id]?.correct" class="small" style="color:var(--red)"><br>应当：{{ shouldText(p) }}</span></td>
            <td class="small checks"><template v-for="c in history[p.id]?.checks" :key="c.text"><span :style="c.ok ? '' : 'color:var(--red)'">{{ c.ok ? '✓' : '✗' }} {{ c.text }}</span><br></template></td>
            <td class="small" data-label="规范依据">{{ lawsOf(p.laws).map(lawName).join('；') }}</td>
            <td class="small" data-label="理论锚点"><b>{{ p.anchor.title }}</b></td>
          </tr>
        </tbody>
      </table>
      <p class="note" style="margin-top:12px"><b>总锚点 · {{ OVERALL_ANCHOR.title }}：</b>{{ OVERALL_ANCHOR.body }}</p>
    </div>
  </section>
</template>
