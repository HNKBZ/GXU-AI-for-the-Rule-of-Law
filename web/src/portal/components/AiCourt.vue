<!-- 《人机共审 · 模拟法庭》：选择主审法官或公众评议团，查证据、问当事人，再裁判或投票。
     AI 助理和公众意见都只是参考，裁判由法官作出。案情与标准答案由教学案卷确定。
     3D 法庭在开庭时按需加载；WebGL 不可用时只显示面板，流程不受影响。
     多人房间里由审判长使用本组件推进庭审，评议员使用 CourtJuror.vue 同步观看和投票。 -->
<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { REASON_MAX, VOTE_SECONDS } from '../../../../backend/knowledge/court.mjs';
import { courtApi, fetchOpinions, sendOpinion, signedIn } from '../api.js';
import { savedRoom, useRoom } from '../courtRoom.js';
import { FINDINGS, majority, matchQuestion, OPINION_SIDES, scoreCase, SIDES, talkLine, verdictSide, VOICE_CASE } from '../data/court.js';
import { LAW_INDEX, lawsOf } from '../data/laws.js';
import { route } from '../router.js';
import { record } from '../store.js';
import { useCourtStage } from '../useCourtStage.js';
import CourtBars from './CourtBars.vue';
import CourtJuror from './CourtJuror.vue';
import CourtLessons from './CourtLessons.vue';
import SpeakButton from './SpeakButton.vue';
import './court.css';

const c = reactive({ ...VOICE_CASE });
const caseList = ref([]);
const version = ref(0);
const available = ref(false);
const fetching = ref(true);
const offline = ref(false);
const aiEnabled = ref(false);
const history = ref(null);
const historyError = ref('');
const aiBusy = ref(false);
const hint = ref('');
const review = ref('');
const aiIssue = ref('');
const saved = ref('');
const correctSide = computed(() => verdictSide(c.verdict.liability.answer));
let attempt = '';
function applyFile(file) {
  Object.assign(c, file.data);
  version.value = file.version;
  myVote.value = readVotes()[c.id] || null;
}
async function chooseCase(id) {
  fetching.value = true;
  roomError.value = '';
  try {
    applyFile(await courtApi.file(id));
    available.value = true;
  } catch { roomError.value = '案卷暂时无法读取，请刷新后重试。'; }
  finally { fetching.value = false; }
}
async function loadCases() {
  fetching.value = true;
  try {
    const catalog = await courtApi.cases();
    caseList.value = catalog.items;
    aiEnabled.value = catalog.ai;
    offline.value = false;
    available.value = false;
    const active = catalog.items.find(item => item.id === c.id) || catalog.items[0];
    if (active) {
      if (active.id === VOICE_CASE.id && !active.version) { applyFile({ data: VOICE_CASE, version: 0 }); available.value = true; }
      else await chooseCase(active.id);
    }
  } catch {
    offline.value = true; available.value = true; aiEnabled.value = false; caseList.value = [];
    applyFile({ data: VOICE_CASE, version: 0 });
  } finally { fetching.value = false; }
}
async function showHistory() {
  if (history.value) { history.value = null; return; }
  historyError.value = '';
  if (!signedIn()) { historyError.value = '登录后可保存并查看自己的判决练习。'; return; }
  try { history.value = (await courtApi.history()).items; }
  catch { historyError.value = '暂时无法读取个人记录，请稍后重试。'; }
}
function base() { return { caseId: c.id, version: version.value }; }
function progress() { return { findings: { ...findings }, inspected: inspected.value, asked: asked.value }; }
function answers() {
  return { ...progress(), stance: stance.value, flaws: stance.value === 'adopt' ? [] : flaws.value,
    liability: liability.value, remedies: liability.value === 'none' ? [] : remedies.value,
    laws: laws.value, reason: reason.value.trim(), majority: crowd.value };
}
async function requestAdvice(after) {
  if (aiBusy.value) return;
  aiBusy.value = true; aiIssue.value = '';
  const current = attempt;
  try {
    const reply = await courtApi.advice({ ...base(), play: after ? answers() : progress(), review: after });
    if (current === attempt) (after ? review : hint).value = reply.advice;
  } catch { aiIssue.value = 'AI 暂时不可用，可继续使用教学材料。'; }
  finally { aiBusy.value = false; }
}
const VOTED_KEY = 'gfzj.court.voted';
const MIN_VOTES = 3; // 真实意见达到这个数量才计算多数意见
const STEPS = {
  judge: [['open', '开庭'], ['evidence', '质证'], ['ask', '发问'], ['advice', '参考意见'], ['rule', '宣判']],
  jury: [['open', '开庭'], ['evidence', '看证据'], ['ask', '发问'], ['vote', '评议']],
  host: [['lobby', '候场'], ['open', '开庭'], ['evidence', '质证'], ['ask', '发问'], ['vote', '评议'], ['advice', '参考'], ['rule', '宣判']],
};
const STANCE = { adopt: '采纳', revise: '修改后参考', reject: '不予采纳' };
const ORDER = ['plaintiff', 'defendant', 'witness'];
const SIDE_NAMES = Object.fromEntries(OPINION_SIDES.map(id => [id, SIDES[id].name]));
const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const shortLaw = law => law.law.replace('中华人民共和国', '').replace('最高人民法院关于', '');

const role = ref(''); // judge | jury | member（多人房间的评议员），空为选择身份
const hosting = ref(false); // 审判长正在主持多人房间
const step = ref('open');
const finished = ref(false);
const stage = ref(null);
const canvas = ref(null);
const panel = ref(null);
const body = ref(null);
const { loading, flat, quality, sound, court, mount, unmount, follow, toggleSound, toggleQuality } = useCourtStage({ stage, canvas, panel, people: () => c.people });

const heard = ref([]);
const evId = ref(c.evidence[0].id);
const acts = reactive({}); // 已做的检验，如 { 'chat:0': true }
const findings = reactive({});
const who = ref('plaintiff');
const asked = ref([]);
const talk = ref([]);
const free = ref('');
const stance = ref('');
const flaws = ref([]);
const liability = ref('');
const remedies = ref([]);
const laws = ref([]);
const reason = ref('');
const score = ref(null);
const vote = reactive({ side: '', evidence: '', reason: '' });
const voteError = ref('');
const sending = ref(false);
const savedLocal = ref(false);
const publicOpinions = ref(null);
const flawList = ref([]);
const remedyList = ref([]);
const lawList = ref([]);

function readVotes() {
  try { return JSON.parse(localStorage.getItem(VOTED_KEY)) || {}; } catch { return {}; }
}
const myVote = ref(readVotes()[c.id] || null);

const steps = computed(() => STEPS[hosting.value ? 'host' : role.value] || []);
const stepIndex = computed(() => steps.value.findIndex(s => s[0] === step.value));
const ev = computed(() => c.evidence.find(e => e.id === evId.value));
const evidenceOf = id => c.evidence.find(e => e.id === id);
const inspected = computed(() => c.evidence.filter(e => e.inspect.every((_, i) => acts[e.id + ':' + i])).map(e => e.id));
const judged = computed(() => c.evidence.filter(e => findings[e.id]).length);
const choices = computed(() => c.questions.filter(q => q.to === who.value && !asked.value.includes(q.id) && (!q.need || inspected.value.includes(q.need))));
// 多人房间用本场投票，单人模式用公开评议
const room = useRoom('host');
const opinions = computed(() => {
  if (!hosting.value) return publicOpinions.value;
  const v = room.verdict.value;
  return v?.status === 'closed' ? v : null;
});
const minVotes = computed(() => (hosting.value ? 1 : MIN_VOTES));
const hasReal = computed(() => (opinions.value?.total || 0) >= minVotes.value);
const crowd = computed(() => (hasReal.value ? majority(opinions.value.sides) : null));
const differs = computed(() => Boolean(liability.value) && Boolean(crowd.value) && crowd.value !== 'unsure' && crowd.value !== verdictSide(liability.value));
const liabilityText = id => c.verdict.liability.options.find(o => o.id === id)?.text || '';
const rightVerdict = computed(() => liability.value === c.verdict.liability.answer);

// 不能进入下一步时的提示；空字符串表示可以继续
const blocked = computed(() => {
  if (step.value === 'open' && heard.value.length < 3) return '先听完三方陈述';
  if (step.value === 'evidence' && role.value === 'judge' && judged.value < c.evidence.length) return `还有 ${c.evidence.length - judged.value} 份证据没有认定`;
  if (step.value === 'evidence' && role.value === 'jury' && inspected.value.length < 3) return `至少检验 3 份证据（已检验 ${inspected.value.length} 份）`;
  if (step.value === 'ask' && role.value === 'judge' && !asked.value.length) return '至少问一个与案情有关的问题';
  if (step.value === 'vote' && hosting.value && room.state.value?.joined && room.verdict.value.status !== 'closed') return room.verdict.value.status === 'open' ? '投票进行中' : '先发起投票';
  if (step.value === 'advice' && !stance.value) return '选择如何对待 AI 的建议';
  return '';
});
const ruleHint = computed(() => {
  if (!liability.value) return '先认定是否担责';
  if (liability.value !== 'none' && !remedies.value.length) return '选择怎样处理';
  if (!laws.value.length) return '选择裁判依据';
  if (differs.value && reason.value.trim().length < 10) return '写明为什么不采纳多数意见';
  return '';
});

function reset(next) {
  attempt = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  history.value = null;
  for (const s of [hint, review, saved, aiIssue]) s.value = '';
  role.value = next;
  step.value = 'open';
  finished.value = false;
  for (const list of [heard, asked, talk, flaws, remedies, laws]) list.value = [];
  for (const text of [stance, liability, reason, free, voteError]) text.value = '';
  evId.value = c.evidence[0].id;
  who.value = 'plaintiff';
  score.value = null;
  savedLocal.value = false;
  for (const key of Object.keys(acts)) delete acts[key];
  for (const key of Object.keys(findings)) delete findings[key];
  Object.assign(vote, { side: '', evidence: '', reason: '' });
  flawList.value = shuffle(c.advice.flaws);
  remedyList.value = shuffle(c.verdict.remedies);
  lawList.value = shuffle(c.verdict.laws).map(id => LAW_INDEX[id]).filter(Boolean);
}
async function start(next) {
  reset(next);
  void fetchOpinions(c.id).then(data => { publicOpinions.value = data; });
  await show();
}
async function show() {
  await nextTick();
  // 手机上整块比屏幕高，让画面停在导航栏下方
  const tall = stage.value?.offsetHeight > innerHeight * 0.8;
  stage.value?.scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'smooth' });
  await mount();
}

// 镜头跟着当前步骤走
watch([step, evId, who, finished, court], () => follow({
  step: step.value, heard: heard.value.length, evidence: ev.value, who: who.value, finished: finished.value, judge: role.value === 'judge',
}));

const scrollBody = end => nextTick(() => { if (body.value) body.value.scrollTop = end ? body.value.scrollHeight : 0; });
function hear() {
  const next = ORDER[heard.value.length];
  if (!next) return;
  heard.value.push(next);
  court.value?.shot(next);
  court.value?.speak(next);
  scrollBody(true);
}
function go(delta) {
  const next = steps.value[stepIndex.value + delta];
  if (!next) return;
  step.value = next[0];
  scrollBody(false);
}
function inspect(i) {
  acts[evId.value + ':' + i] = true;
  court.value?.chime('call');
}
function say(q) {
  asked.value.push(q.id);
  talk.value.push(talkLine(c, { who: who.value, text: q.text, id: q.id }));
  court.value?.speak(who.value);
  scrollBody(true);
}
async function askFree() {
  const text = free.value.trim();
  if (!text || (hosting.value && talk.value.length >= 60)) return;
  if (aiBusy.value) return;
  const person = who.value;
  const current = attempt;
  aiIssue.value = '';
  let q = matchQuestion(c, person, text, inspected.value);
  if (aiEnabled.value) {
    aiBusy.value = true;
    try {
      const response = await courtApi.question({ ...base(), who: person, question: text, inspected: inspected.value });
      q = c.questions.find(item => item.to === person && item.id === response.id);
    } catch { aiIssue.value = 'AI 暂时不可用，本次按关键词匹配案卷。'; }
    finally { aiBusy.value = false; }
    if (current !== attempt || step.value !== 'ask' || !role.value) return;
  }
  if (q && !asked.value.includes(q.id)) asked.value.push(q.id);
  talk.value.push(talkLine(c, { who: person, text, id: q?.id }));
  if (free.value.trim() === text) free.value = '';
  court.value?.speak(person);
  scrollBody(true);
}

function finish() {
  finished.value = true;
  record('ethics', 'court', 'lessons');
  scrollBody(false);
}
function grade() {
  score.value = scoreCase(c, {
    findings: { ...findings }, inspected: inspected.value, asked: asked.value, stance: stance.value,
    flaws: stance.value === 'adopt' ? [] : flaws.value, liability: liability.value,
    remedies: liability.value === 'none' ? [] : remedies.value, laws: laws.value, reason: reason.value, majority: crowd.value,
  });
}
async function pronounce() {
  if (sending.value) return;
  sending.value = true;
  roomError.value = '';
  const current = attempt;
  try {
    const play = answers();
    const result = hosting.value ? await room.submitResult(play) : await courtApi.evaluate({ ...base(), attempt, play });
    if (current !== attempt) return;
    score.value = result.score;
    saved.value = result.saved ? '已保存到我的庭审记录' : '登录后可保存练习记录';
  } catch (e) {
    if (current !== attempt) return;
    if (hosting.value) { roomError.value = e.message; return; }
    grade();
    saved.value = e.status === 409 ? '案卷已更新，本次按原案卷本机评分，未保存。' : '本次为本机评分，未同步到个人记录。';
  } finally { sending.value = false; }
  court.value?.gavel();
  finish();
}

// —— 多人房间 ——
const roomError = ref('');
const entering = ref(false);
const joinCode = ref(/^\d{6}$/.test(route.query.room) ? route.query.room : '');
const oldHost = ref(savedRoom('host'));
const reasonItems = ref([]);
const joinUrl = computed(() => location.origin + location.pathname + '#/ethics?room=' + room.code.value);
const localOnly = /^(localhost|127\.|\[::1\])/.test(location.hostname);
const pollOf = id => room.state.value?.findings[id];

async function enterAs(task) {
  roomError.value = '';
  entering.value = true;
  try { await task(); } catch (error) { roomError.value = error.message; } finally { entering.value = false; oldHost.value = savedRoom('host'); }
}
const openRoom = () => enterAs(async () => {
  await room.open(c.id, version.value);
  if (room.file.value) applyFile(room.file.value);
  reset('judge');
  hosting.value = true;
  step.value = 'lobby';
  await show();
});
// 刷新或误关页面后，从服务器保存的进度继续
const resumeRoom = () => enterAs(async () => {
  await room.resume();
  if (room.file.value) applyFile(room.file.value);
  const { view, result } = room.state.value;
  reset('judge');
  hosting.value = true;
  heard.value = ORDER.slice(0, view.heard);
  evId.value = view.evidence;
  for (const id of view.acts) acts[id] = true;
  Object.assign(findings, view.findings);
  who.value = view.who;
  asked.value = [...view.asked];
  talk.value = view.talk.map(line => talkLine(c, line));
  step.value = view.step;
  if (result) {
    stance.value = result.stance; flaws.value = result.flaws; liability.value = result.liability;
    remedies.value = result.remedies; laws.value = result.laws; reason.value = result.reason;
    grade();
    finished.value = true;
  }
  await show();
});
const joinRoom = () => enterAs(async () => {
  if (!/^\d{6}$/.test(joinCode.value)) throw new Error('请输入 6 位数字房间码。');
  role.value = 'member';
});
onMounted(() => {
  void loadCases();
  if (joinCode.value) setTimeout(() => stage.value?.scrollIntoView({ block: 'center' }), 300);
});

// 庭审进度有变化就同步给全场
watch(() => (hosting.value ? JSON.stringify({
  step: step.value, heard: heard.value.length, evidence: evId.value, acts: Object.keys(acts), findings, who: who.value, asked: asked.value,
  talk: talk.value.map((t, n) => ({ n, who: t.who, text: t.q, id: t.id })).slice(-8),
}) : ''), text => { if (text) void room.push(JSON.parse(text)); });
watch(() => hosting.value && room.verdict.value?.status, async status => {
  reasonItems.value = [];
  if (status !== 'closed') return;
  try { reasonItems.value = await room.reasons(); } catch { /* 没有理由也能继续 */ }
});
async function hostDo(path, data) {
  roomError.value = '';
  try { await room.send(path, data); return true; } catch (error) { roomError.value = error.message; return false; }
}
async function toggleReason(item) {
  if (await hostDo('reasons/' + item.no, { shown: !item.shown })) item.shown = !item.shown;
}
const copied = ref(false);
async function copyUrl() {
  try { await navigator.clipboard.writeText(joinUrl.value); copied.value = true; setTimeout(() => { copied.value = false; }, 1500); } catch { /* 可以手动抄写 */ }
}

async function submitVote() {
  voteError.value = '';
  sending.value = true;
  const text = vote.reason.trim();
  try {
    const data = await sendOpinion(c.id, { side: vote.side, evidence: vote.evidence, ...(text && { reason: text }) });
    savedLocal.value = !data;
    myVote.value = { side: vote.side, evidence: vote.evidence, hasReason: Boolean(text) };
    if (data) {
      publicOpinions.value = data;
      // 只有服务器收到才记为已投票，离线时下次还可以再投
      try { localStorage.setItem(VOTED_KEY, JSON.stringify({ ...readVotes(), [c.id]: myVote.value })); } catch { /* 隐私模式忽略 */ }
    }
    finish();
  } catch (error) {
    voteError.value = error.status === 429 ? '提交太频繁，请稍后再试。' : error.message;
  } finally {
    sending.value = false;
  }
}

async function leave() {
  if (sending.value) return;
  if (hosting.value) {
    if (!room.gone.value && !confirm('退庭会结束整个房间，所有评议员都会离开。确定吗？')) return;
    if (!room.gone.value) { try { await room.end(); } catch { /* 断网时先离开，稍后可继续主持或等房间自动结束 */ } }
    room.leave();
    hosting.value = false;
    oldHost.value = savedRoom('host');
  }
  attempt = '';
  unmount();
  void loadCases();
  myVote.value = readVotes()[c.id] || null;
  role.value = '';
}
function swap() {
  myVote.value = readVotes()[c.id] || null;
  start(role.value === 'judge' ? 'jury' : 'judge');
}

const escapeHtml = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function printJudgment() {
  const list = items => '<ol>' + items.map(t => '<li>' + escapeHtml(t) + '</li>').join('') + '</ol>';
  const chosen = liability.value === 'none' ? [] : c.verdict.remedies.filter(r => remedies.value.includes(r.id)).map(r => r.text);
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>模拟判决书</title>
<style>body{max-width:720px;margin:40px auto;font:16px/1.9 SimSun,"Songti SC",serif;color:#111}h1{text-align:center;font-size:24px;letter-spacing:.2em}p.no{text-align:right}h2{font-size:17px;margin:18px 0 4px}.tip{border:1px solid #999;padding:8px 12px;font-size:14px}</style>
<h1>模拟民事判决书</h1><p class="no">${escapeHtml(c.no)}</p>
<p class="tip">教学模拟文书，不具有法律效力。案情、人物与公司均为虚构。</p>
<h2>当事人与案由</h2><p>原告：${escapeHtml(c.people.plaintiff.name)}。被告：${escapeHtml(c.people.defendant.name)}。案由：${escapeHtml(c.cause)}。</p>
<h2>证据认定</h2>${list(c.evidence.map(e => e.name + '：' + FINDINGS[findings[e.id]]))}
<h2>裁判理由</h2><p>${escapeHtml(reason.value.trim() || '（主审法官未另行填写理由）')}</p>
<h2>适用依据</h2>${list(lawsOf(laws.value).map(l => '《' + l.law + '》' + l.article))}
<h2>判决结果</h2><p>${escapeHtml(liabilityText(liability.value))}。</p>${chosen.length ? list(chosen) : ''}
<h2>人工智能辅助情况说明</h2><p>本案参考过 AI 助理的建议，主审法官的处理是：${STANCE[stance.value]}。本判决由主审法官作出并承担责任。</p></html>`);
  win.document.close();
  win.focus();
  win.print();
}
</script>

<template>
  <section class="panel court" aria-labelledby="ct-title">
    <div class="panel-head">
      <h2 id="ct-title">人机共审 · 模拟法庭</h2>
      <span class="aside">3D 互动庭审 · 可单人，可多人实时</span>
    </div>

    <CourtJuror v-if="role === 'member'" :c="c" :code="joinCode" @leave="role = ''" />
    <div v-else ref="stage" class="ct-stage" :class="{ playing: role, flat }">
      <!-- 选择身份 -->
      <div v-if="!role" class="ct-intro">
        <p v-if="fetching" role="status">正在读取案卷…</p>
        <template v-else-if="available">
        <label v-if="caseList.length > 1" class="ct-catalog">选择案卷
          <select class="input" :value="c.id" @change="chooseCase($event.target.value)">
            <option v-for="item in caseList" :key="item.id" :value="item.id">{{ item.title }}</option>
          </select>
        </label>
        <p v-if="offline" class="small ct-dim">案库连接中断，当前使用内置教学案卷。</p>
        <p class="cp-kicker">{{ c.cause }} · 教学虚构案例</p>
        <h3>{{ c.title }}</h3>
        <p>{{ c.summary }}</p>
        <p class="small ct-dim">{{ c.link }}</p>
        <SpeakButton :id="'court-' + c.id" :text="c.title + '。' + c.summary + c.link" label="听案情" style="color:inherit" />
        <div class="ct-roles">
          <button type="button" @click="start('judge')">
            <b>⚖️ 担任主审法官</b>
            <span>认定证据、追问当事人，听取 AI 助理和公众的意见，最后由你裁判并说明理由。</span>
          </button>
          <button type="button" @click="start('jury')">
            <b>🙋 加入公众评议团</b>
            <span>看完证据再投票，写下理由。你的意见会提供给之后的法官参考。</span>
          </button>
        </div>
        </template>
        <p v-else>暂无可用案卷，仍可凭房间码加入进行中的庭审。</p>
        <button class="btn small" type="button" @click="showHistory">{{ history ? '收起记录' : '我的庭审记录' }}</button>
        <p v-if="historyError" class="small">{{ historyError }}</p>
        <div v-if="history" class="ct-history">
          <p v-if="!history.length">还没有判决练习记录。</p>
          <details v-for="h in history" :key="h.id">
            <summary>{{ new Date(h.time).toLocaleDateString() }} · {{ h.title }} · {{ h.score.total }} 分</summary>
            <p>{{ h.decision }}</p>
            <p v-for="part in h.score.parts" :key="part.id">{{ part.name }} {{ part.score }} / 25 · {{ part.note }}</p>
          </details>
        </div>
        <form class="ct-join" @submit.prevent="joinRoom">
          <div><b>👥 多人实时庭审</b><span>一人当审判长，其他人用手机输入房间码，同步观看并投票。</span></div>
          <button class="btn gold" type="button" :disabled="entering || fetching || !available || offline" @click="openRoom">开房间当审判长</button>
          <input v-model.trim="joinCode" class="input" inputmode="numeric" maxlength="6" placeholder="6 位房间码" aria-label="房间码" />
          <button class="btn primary" type="submit" :disabled="entering || joinCode.length !== 6">加入</button>
          <button v-if="oldHost" class="btn small" type="button" :disabled="entering || fetching" @click="resumeRoom">继续主持房间 {{ oldHost.code }}</button>
          <p v-if="roomError" role="alert">{{ roomError }}</p>
        </form>
        <p class="small">AI 可以给建议，公众可以提意见，但裁判只能依据事实和法律，由法官作出。</p>
        <details v-if="available && !fetching" class="ct-note"><summary>关于审判组织的教学简化</summary><p>{{ c.simplify }}</p></details>
      </div>

      <template v-else>
        <div v-if="!flat" class="ct-view">
          <canvas ref="canvas" aria-label="模拟法庭 3D 场景" />
          <p v-if="loading" class="cp3d-loading">正在布置法庭……</p>
          <div class="ct-tools">
            <button type="button" :aria-pressed="quality === 'high'" @click="toggleQuality">{{ quality === 'high' ? '高画质' : '流畅' }}</button>
            <button type="button" :title="sound ? '关闭音效' : '开启音效'" :aria-pressed="sound" @click="toggleSound">{{ sound ? '🔊' : '🔇' }}</button>
          </div>
        </div>

        <aside ref="panel" class="ct-panel">
          <header class="ct-head">
            <div class="ct-title"><b>{{ hosting ? '审判长' : role === 'judge' ? '主审法官' : '公众评议团' }}</b><span v-if="hosting" class="ct-live" :class="{ off: !room.live.value }">房间 {{ room.code.value }} · {{ room.live.value ? (room.state.value?.online || 0) + ' 人在线' : '正在重连' }}</span><button class="btn small ghost" type="button" @click="leave">退庭</button></div>
            <ol class="ct-steps">
              <li v-for="(s, i) in steps" :key="s[0]" :class="{ on: !finished && s[0] === step, done: finished || i < stepIndex }" :aria-current="!finished && s[0] === step ? 'step' : undefined">{{ s[1] }}</li>
            </ol>
          </header>

          <div ref="body" class="ct-body">
            <!-- 结果 -->
            <template v-if="finished">
              <template v-if="role === 'judge'">
                <div class="ct-score">
                  <p class="num">{{ score.total }}<small>/100</small></p>
                  <div><b>{{ score.title }}</b><p class="small">{{ rightVerdict ? '责任认定正确' : '责任认定有误，看看下面的裁判要点' }}</p></div>
                </div>
                <p v-if="saved" class="small muted">{{ saved }}</p>
                <button v-if="aiEnabled && !review" type="button" class="btn small" :disabled="aiBusy" @click="requestAdvice(true)">{{ aiBusy ? '复盘中…' : 'AI 点评本次判决' }}</button>
                <p v-if="review" class="ct-ai">AI 复盘 · {{ review }}</p>
                <p v-if="aiIssue" class="small">{{ aiIssue }}</p>
                <ul class="ct-parts">
                  <li v-for="p in score.parts" :key="p.id">
                    <span>{{ p.name }}</span><i><b :style="{ width: p.score * 4 + '%' }" /></i><em class="num">{{ p.score }}/25</em><small>{{ p.note }}</small>
                  </li>
                </ul>
                <h4>三种意见放在一起看</h4>
                <dl class="ct-compare">
                  <div><dt>AI 助理</dt><dd>{{ c.advice.result }}<span class="chip red">教学辨错</span></dd></div>
                  <div>
                    <dt>评议团多数</dt>
                    <dd>{{ crowd ? SIDES[crowd].name : hasReal ? '意见持平' : '真实投票不足 ' + minVotes + ' 票' }}<span v-if="crowd" class="chip" :class="crowd === correctSide ? 'green' : 'red'">{{ crowd === correctSide ? '与结论一致' : '与结论不同' }}</span></dd>
                  </div>
                  <div><dt>你的裁判</dt><dd>{{ liabilityText(liability) }}<span class="chip" :class="rightVerdict ? 'green' : 'red'">{{ rightVerdict ? '正确' : '有误' }}</span></dd></div>
                </dl>
              </template>
              <template v-else>
                <div class="cp-verdict" :class="myVote.side === correctSide ? 'right' : 'wrong'">
                  <p class="head">你投了“{{ SIDES[myVote.side].name }}”，参考结论为{{ liabilityText(c.verdict.liability.answer) }}</p>
                  <p class="small">{{ evidenceOf(myVote.evidence).name }}：{{ evidenceOf(myVote.evidence).why }}</p>
                </div>
                <p class="note small">{{ savedLocal ? '暂时连接不上后端，这次的意见没有计入票数，恢复后可以再投。' : myVote.hasReason ? '票数已计入。理由需要管理员审核，通过后才会公开。' : '票数已计入。' }}</p>
                <h4>大家怎么看</h4>
                <div class="ct-crowd">
                  <template v-if="opinions?.total">
                    <CourtBars :counts="opinions.sides" :names="SIDE_NAMES" />
                  </template>
                  <p v-else class="small muted">{{ opinions ? '还没有真实投票。' : '暂时读不到投票。' }}</p>
                </div>
              </template>

              <CourtLessons :c="c" :findings="role === 'judge' ? findings : null" :picked="role === 'judge' && stance !== 'adopt' ? flaws : []" />
            </template>

            <!-- 候场（多人） -->
            <template v-else-if="step === 'lobby'">
              <p>请大家打开网页，在「智理伦理」频道输入房间码：</p>
              <p class="ct-code num">{{ room.code.value.slice(0, 3) }} {{ room.code.value.slice(3) }}</p>
              <p class="ct-url"><span>{{ joinUrl }}</span><button class="btn small" type="button" @click="copyUrl">{{ copied ? '已复制' : '复制网址' }}</button></p>
              <p v-if="localOnly" class="note small">现在的网址只有这台电脑能打开。要让别人加入，请用局域网地址或正式网址打开本站，再开房间。</p>
              <p class="ct-joined"><b class="num">{{ room.state.value?.joined || 0 }}</b> 人已加入，{{ room.state.value?.online || 0 }} 人在线</p>
              <p class="small muted">评议员只有编号，不记录姓名。庭审进度、投票和判决会保存到数据库，供管理员查看。</p>
            </template>

            <!-- 开庭 -->
            <template v-else-if="step === 'open'">
              <p>{{ c.summary }}</p>
              <p class="small"><b>原告请求：</b>{{ c.claims.join('；') }}。</p>
              <div v-for="id in heard" :key="id" class="ct-say" :class="id">
                <b>{{ c.people[id].name }}<small>{{ c.people[id].role }}</small></b>
                <p>{{ c.people[id].opening }}</p>
              </div>
              <button v-if="heard.length < 3" class="btn primary" type="button" @click="hear">{{ ['请原告陈述', '请被告答辩', '请证人说明情况'][heard.length] }}</button>
              <p v-else class="note small">双方都只讲了对自己有利的部分。接下来看证据。</p>
            </template>

            <!-- 证据 -->
            <template v-else-if="step === 'evidence'">
              <div class="ct-evs" role="group" aria-label="证据清单">
                <button v-for="e in c.evidence" :key="e.id" type="button" :aria-pressed="e.id === evId" @click="evId = e.id">
                  <span>{{ e.icon }}</span>{{ e.name }}<i v-if="role === 'judge' ? findings[e.id] : inspected.includes(e.id)">✓</i>
                </button>
              </div>
              <article class="ct-ev">
                <p class="small muted">{{ ev.by }}</p>
                <h4>{{ ev.icon }} {{ ev.name }}</h4>
                <p>{{ ev.face }}</p>
                <div v-for="(a, i) in ev.inspect" :key="ev.id + i" class="ct-inspect">
                  <button v-if="!acts[ev.id + ':' + i]" class="btn small" type="button" @click="inspect(i)">🔍 {{ a.act }}</button>
                  <p v-else :class="{ key: a.key }"><b>{{ a.act }}：</b>{{ a.result }}</p>
                </div>
                <div v-if="role === 'judge'" class="ct-find" role="radiogroup" aria-label="证据认定">
                  <button v-for="(name, id) in FINDINGS" :key="id" type="button" role="radio" :aria-checked="findings[ev.id] === id" :class="id" @click="findings[ev.id] = id">{{ name }}</button>
                </div>
                <div v-if="hosting" class="ct-crowd">
                  <p><b>🙋 评议员怎么看</b><span class="small muted">{{ pollOf(ev.id)?.total || 0 }} / {{ room.state.value?.joined || 0 }} 人已表态</span></p>
                  <CourtBars v-if="pollOf(ev.id)?.values" :counts="pollOf(ev.id).values" :names="FINDINGS" />
                  <p v-else class="small muted">你作出认定后，全场才会看到大家的选择。</p>
                </div>
              </article>
              <p v-if="role === 'judge' && !inspected.includes(ev.id)" class="small muted">先检验再认定。看着像真的，不等于真的。</p>
            </template>

            <!-- 发问 -->
            <template v-else-if="step === 'ask'">
              <div class="tabs" role="tablist" aria-label="发问对象">
                <button v-for="(p, id) in c.people" :key="id" type="button" role="tab" :aria-selected="who === id" @click="who = id">{{ p.name }}</button>
              </div>
              <p v-if="!talk.some(t => t.who === who)" class="small muted">{{ c.people[who].role }}。选一个问题，或者自己输入。</p>
              <div v-for="(t, i) in talk.filter(t => t.who === who)" :key="i" class="ct-qa">
                <p class="q">{{ t.q }}</p>
                <p class="a" :class="{ key: t.key }"><b>{{ c.people[t.who].name }}：</b>{{ t.a }}</p>
              </div>
              <div class="ct-questions">
                <button v-for="q in choices" :key="q.id" type="button" :class="{ hot: q.need }" @click="say(q)">{{ q.text }}<em v-if="room.state.value?.questions[q.id]" class="chip gold">{{ room.state.value.questions[q.id] }} 人想问</em></button>
              </div>
              <p v-if="aiIssue" class="small">{{ aiIssue }}</p>
              <form class="ct-ask" @submit.prevent="askFree">
                <input v-model="free" class="input" maxlength="80" :placeholder="'问' + c.people[who].name + '……'" :aria-label="'向' + c.people[who].name + '提问'" />
                <button class="btn" type="submit" :disabled="!free.trim() || aiBusy">{{ aiBusy ? '匹配中…' : '发问' }}</button>
              </form>
              <p class="small muted">{{ aiEnabled ? '自由提问会发送给 AI 匹配本角色证词，请勿输入个人信息。' : '回答来自预设案情，按关键词匹配。' }}<template v-if="!inspected.includes('chat')">检验过关键证据，会多出新的追问。</template></p>
            </template>

            <!-- 参考意见（法官） -->
            <template v-else-if="step === 'advice'">
              <button v-if="aiEnabled && !hint" class="btn small" type="button" :disabled="aiBusy" @click="requestAdvice(false)">{{ aiBusy ? '正在核对…' : '让 AI 提示证据疑点' }}</button>
              <p v-if="hint" class="ct-ai">AI 提示 · {{ hint }}</p>
              <p v-if="aiIssue" class="small">{{ aiIssue }}</p>
              <section class="ct-ai">
                <p><b>🤖 AI 助理的裁判建议</b><span class="chip">教学预设</span></p>
                <p class="ct-result">{{ c.advice.result }}</p>
                <ol><li v-for="r in c.advice.reasons" :key="r">{{ r }}</li></ol>
              </section>
              <section class="ct-crowd">
                <p><b>🙋 公众评议团</b><span class="small muted">{{ opinions?.total ? `共 ${opinions.total} 票` : opinions ? '还没有人投票' : '暂时读不到投票' }}</span></p>
                <template v-if="opinions?.total">
                  <CourtBars :counts="opinions.sides" :names="SIDE_NAMES" />
                </template>
                <p v-for="(r, i) in opinions?.reasons.slice(0, 4)" :key="'r' + i" class="ct-op">“{{ r.text }}”<small>{{ SIDES[r.side].short }}</small></p>
                <template v-if="!hosting && !opinions?.reasons.length">
                  <p v-for="s in c.samples" :key="s.text" class="ct-op">“{{ s.text }}”<small>{{ SIDES[s.side].short }}</small><span class="chip amber">示例</span></p>
                  <p class="small muted">标“示例”的是预设内容，不是真人意见，也不计入票数。</p>
                </template>
              </section>
              <h4>你怎样对待 AI 的建议？</h4>
              <div class="ct-find" role="radiogroup" aria-label="对待 AI 建议的方式">
                <button v-for="(name, id) in STANCE" :key="id" type="button" role="radio" :aria-checked="stance === id" @click="stance = id">{{ name }}</button>
              </div>
              <template v-if="stance && stance !== 'adopt'">
                <p class="small">它错在哪？勾选你能确认的：</p>
                <label v-for="f in flawList" :key="f.id" class="ct-check"><input v-model="flaws" type="checkbox" :value="f.id" /><span>{{ f.text }}</span></label>
              </template>
            </template>

            <!-- 宣判（法官） -->
            <template v-else-if="step === 'rule'">
              <h4>一、被告是否担责</h4>
              <label v-for="o in c.verdict.liability.options" :key="o.id" class="ct-check"><input v-model="liability" type="radio" name="liability" :value="o.id" /><span>{{ o.text }}</span></label>
              <template v-if="liability && liability !== 'none'">
                <h4>二、怎样处理（可多选）</h4>
                <label v-for="r in remedyList" :key="r.id" class="ct-check"><input v-model="remedies" type="checkbox" :value="r.id" /><span>{{ r.text }}</span></label>
              </template>
              <h4>{{ liability && liability !== 'none' ? '三' : '二' }}、依据哪些规定（可多选）</h4>
              <label v-for="l in lawList" :key="l.id" class="ct-check"><input v-model="laws" type="checkbox" :value="l.id" /><span><b>{{ shortLaw(l) }} {{ l.article }}</b><small>{{ l.plain }}</small></span></label>
              <h4>裁判理由{{ differs ? '（必填）' : '（选填）' }}</h4>
              <p v-if="differs" class="note small">你的结论与评议团多数意见“{{ SIDES[crowd].name }}”不同。可以不采纳，但要说明理由，至少 10 个字。</p>
              <textarea v-model="reason" class="textarea" maxlength="300" style="min-height:84px" placeholder="依据哪些事实和法律作出这个结论？" aria-label="裁判理由" />
            </template>

            <!-- 评议（审判长主持） -->
            <template v-else-if="hosting">
              <p v-if="!room.state.value?.joined" class="note small">还没有人加入，可以直接进入下一步。</p>
              <template v-if="room.verdict.value.status !== 'open'">
                <h4>{{ room.verdict.value.status === 'closed' ? '投票结果' : '发起限时投票' }}</h4>
                <div v-if="room.verdict.value.status === 'closed'" class="ct-crowd">
                  <CourtBars :counts="room.verdict.value.sides" :names="SIDE_NAMES" />
                </div>
                <div class="ct-find">
                  <button v-for="s in VOTE_SECONDS" :key="s" type="button" @click="hostDo('vote', { action: 'open', seconds: s })">{{ room.verdict.value.status === 'closed' ? '再投 ' : '' }}{{ s < 60 ? s + ' 秒' : s / 60 + ' 分钟' }}</button>
                </div>
                <p class="small muted">投票期间谁都看不到分布，包括你。再投一轮时，评议员可以改票。</p>
              </template>
              <div v-else class="ct-timer">
                <b class="num">{{ room.left.value }}</b><span>秒后结束 · 已投 {{ room.verdict.value.total }} / {{ room.state.value.joined }}</span>
                <button class="btn small" type="button" @click="hostDo('vote', { action: 'close' })">提前结束</button>
              </div>
              <template v-if="reasonItems.length">
                <h4>评议员写的理由</h4>
                <p class="small muted">先只有你能看到，点“展示”后全场可见。</p>
                <div v-for="r in reasonItems" :key="r.no" class="ct-say ct-reason">
                  <p>“{{ r.text }}”<small>{{ r.no }} 号 · {{ SIDES[r.side].short }}</small></p>
                  <button class="btn small" type="button" :aria-pressed="r.shown" @click="toggleReason(r)">{{ r.shown ? '取消展示' : '展示' }}</button>
                </div>
              </template>
            </template>

            <!-- 评议（评议团） -->
            <template v-else>
              <template v-if="myVote">
                <p class="note">你在这台设备上已经投过票：“{{ SIDES[myVote.side].name }}”。每人一票，不再重复计入。</p>
                <button class="btn primary" type="button" @click="finish">直接看结果</button>
              </template>
              <template v-else>
                <h4>你支持哪一方？</h4>
                <div class="ct-find" role="radiogroup" aria-label="评议立场">
                  <button v-for="side in OPINION_SIDES" :key="side" type="button" role="radio" :aria-checked="vote.side === side" @click="vote.side = side">{{ SIDES[side].name }}</button>
                </div>
                <h4>最关键的是哪份证据？</h4>
                <label v-for="e in c.evidence" :key="e.id" class="ct-check"><input v-model="vote.evidence" type="radio" name="vote-ev" :value="e.id" /><span>{{ e.icon }} {{ e.name }}</span></label>
                <h4>一句话理由（选填）</h4>
                <input v-model="vote.reason" class="input" :maxlength="REASON_MAX" placeholder="写给法官看的理由，请不要填写个人信息" aria-label="评议理由" />
                <p class="small muted">匿名提交，投完才能看到别人的选择。理由经审核后公开。</p>
                <p v-if="voteError" class="small" style="color:var(--red)" role="alert">{{ voteError }}</p>
              </template>
            </template>
          </div>

          <footer class="ct-foot">
            <p v-if="hosting && roomError" class="ct-error" role="alert">{{ roomError }}</p>
            <p v-else-if="hosting && room.gone.value" class="ct-error" role="alert">房间已经结束，可以退庭后重新开一间。</p>
            <template v-if="finished">
              <button v-if="role === 'judge'" class="btn" type="button" @click="printJudgment">打印模拟判决书</button>
              <button v-if="hosting" class="btn primary" type="button" @click="leave">结束房间</button>
              <button v-else class="btn primary" type="button" @click="swap">{{ role === 'judge' ? '换成评议团' : '换我当法官' }}</button>
            </template>
            <template v-else>
              <button v-if="stepIndex > 0" :disabled="sending || aiBusy" class="btn" type="button" @click="go(-1)">上一步</button>
              <span class="small muted">{{ step === 'rule' ? ruleHint : blocked }}</span>
              <button v-if="step === 'rule'" class="btn primary" type="button" :disabled="Boolean(ruleHint) || sending" @click="pronounce">{{ sending ? '评分中…' : '敲槌宣判' }}</button>
              <button v-else-if="step === 'vote' && !hosting" v-show="!myVote" class="btn primary" type="button" :disabled="!vote.side || !vote.evidence || sending" @click="submitVote">{{ sending ? '提交中' : '提交评议' }}</button>
              <button v-else class="btn primary" type="button" :disabled="Boolean(blocked) || aiBusy" @click="go(1)">下一步</button>
            </template>
          </footer>
        </aside>
      </template>
    </div>
  </section>
</template>
