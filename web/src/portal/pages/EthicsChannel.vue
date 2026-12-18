<script setup>
import { computed, nextTick, reactive, ref } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import AiCourt from '../components/AiCourt.vue';
import { CHANNELS, DEBATES, PLEDGES } from '../data/content.js';
import { LAW_INDEX } from '../data/laws.js';
import { simulateAlgorithm } from '../engine/tools.js';
import { canSpeak, speak, speakingId, stopSpeaking } from '../speech.js';
import { remote, sendPledge } from '../api.js';
import { record, state } from '../store.js';

const channel = CHANNELS.find(c => c.id === 'ethics');

// ---- 算法黑箱控制台 ----
const SLIDERS = [
  { key: 'profit', name: '商业利润' },
  { key: 'fairness', name: '算法公平' },
  { key: 'privacy', name: '隐私保护' },
  { key: 'regulation', name: '监管强度' },
];
const params = reactive({ profit: 80, fairness: 30, privacy: 30, regulation: 30 });
const sim = computed(() => simulateAlgorithm(params));
const tone = (v, bad = 60, mid = 35) => (v >= bad ? 'bad' : v >= mid ? 'mid' : 'good');
let touched = false;
function onSlide() { if (!touched) { touched = true; record('ethics', 'blackbox'); } }
function preset(values) { Object.assign(params, values); onSlide(); }

// ---- 思辨圆桌 ----
const topic = ref(DEBATES[0]);
const round = ref(0);
const transcript = ref([]);
const userView = ref('');
const box = ref(null);
const SPEAKERS = { tech: { name: '技术发展派 AI', short: '技', voice: { pitch: 0.85, rate: 1.05 } }, law: { name: '严谨法治派 AI', short: '法', voice: { pitch: 1.15, rate: 0.95 } } };

async function scroll() { await nextTick(); box.value?.scrollTo({ top: box.value.scrollHeight, behavior: 'smooth' }); }
function chooseTopic(t) { topic.value = t; round.value = 0; transcript.value = []; stopSpeaking(); }
function nextRound() {
  const r = topic.value.rounds[round.value];
  if (!r) return;
  transcript.value.push({ side: 'tech', text: r.tech }, { side: 'law', text: r.law });
  round.value++;
  record('ethics', 'debate');
  if (canSpeak) speak(r.tech, 'debate-tech', SPEAKERS.tech.voice);
  scroll();
}
// 用户发言：按立场关键词决定由哪一方回应，并从该方剩余论点中选取。
function speakUp() {
  const text = userView.value.trim();
  if (!text) return;
  userView.value = '';
  transcript.value.push({ side: 'user', text });
  const proDev = /(发展|创新|效率|放开|鼓励|竞争|领先)/.test(text);
  const responder = proDev ? 'law' : 'tech';
  const pool = topic.value.rounds.map(r => r[responder]);
  const reply = pool[(transcript.value.length + text.length) % pool.length];
  const lead = proDev ? '你重视发展，这一点我认同。但是，' : '你强调规范，这很重要。不过也要看到，';
  transcript.value.push({ side: responder, text: lead + reply });
  record('ethics', 'debate');
  scroll();
}

// ---- 公约墙 ----
const nickname = ref('');
const signedNow = ref('');
const pledgeError = ref('');
const signing = ref(false);
// 连上后端时显示全站签名，否则显示本机签名。
const wall = computed(() => remote.counters ? remote.pledges : state.pledges.slice(0, 18));
const wallTotal = computed(() => remote.counters ? remote.counters.pledges : state.pledges.length);
async function signPledge() {
  const name = nickname.value.trim().slice(0, 12) || '西大 AI 学子';
  pledgeError.value = '';
  signing.value = true;
  try {
    const online = await sendPledge(name);
    if (!online) {
      state.pledges.unshift({ name, time: Date.now() });
      state.pledges.splice(60);
    }
    nickname.value = '';
    signedNow.value = online ? '已签署并上墙，感谢你成为智能向善的践行者！' : '后端暂未连接，签名先保存在本机。';
    record('ethics', 'pledge');
  } catch (error) {
    pledgeError.value = error.status === 429 ? '签署太频繁，请稍后再试。' : error.message;
  } finally {
    signing.value = false;
  }
}
const rotate = i => ((i * 37) % 7 - 3) * 0.6 + 'deg';
</script>

<template>
  <ChannelHero :channel="channel" intro="法律是底线，伦理是高线。本频道深入剖析算法公平与智能伦理议题，引导青年 AI 人才树立“科技向善”的价值坐标。" />
  <div class="wrap page-body">
    <section v-reveal class="panel">
      <div class="panel-head"><h2>算法黑箱可视化控制台</h2><span class="aside">四维滑块实验 · 教学模拟模型</span></div>
      <div class="grid-2" style="grid-template-columns:1fr 1.5fr">
        <div>
          <div v-for="s in SLIDERS" :key="s.key" class="slider-row">
            <label :for="'s-' + s.key">{{ s.name }}</label>
            <input :id="'s-' + s.key" v-model.number="params[s.key]" type="range" min="0" max="100" @input="onSlide" />
            <span class="num">{{ params[s.key] }}</span>
          </div>
          <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
            <button class="btn small" type="button" @click="preset({ profit: 95, fairness: 10, privacy: 10, regulation: 5 })">唯利润模式</button>
            <button class="btn small" type="button" @click="preset({ profit: 55, fairness: 80, privacy: 75, regulation: 70 })">科技向善模式</button>
          </div>
          <div style="margin-top:16px;display:grid;gap:8px">
            <p v-if="!sim.warnings.length" class="note" style="border-color:var(--green)">各项指标处于合理区间：发展与规范取得平衡。</p>
            <p v-for="w in sim.warnings" :key="w.text" class="scan-line red small">⚠ {{ w.text }}<br><span class="muted">对应：《{{ LAW_INDEX[w.law].law.replace('中华人民共和国', '') }}》{{ LAW_INDEX[w.law].article.replace(/（.*）/, '') }}</span></p>
          </div>
        </div>
        <div>
          <div class="kpis">
            <div class="kpi"><p class="v" :class="tone(sim.riderRisk)">{{ sim.riderRisk }}</p><p class="l">外卖骑手超时安全风险指数</p></div>
            <div class="kpi"><p class="v" :class="tone(sim.priceGap, 20, 8)">{{ sim.priceGap }}%</p><p class="l">旅游动态定价新老用户价差</p></div>
            <div class="kpi"><p class="v" :class="tone(sim.dataUse)">{{ sim.dataUse }}</p><p class="l">个人信息使用强度</p></div>
          </div>
          <p class="field-label" style="margin-top:18px">语音识别准确率：壮语及东盟小语种公平度（差距 {{ sim.spread }} 个百分点）</p>
          <div class="bars">
            <div v-for="l in sim.languages" :key="l.name" class="bar-row">
              <span>{{ l.name }}</span>
              <span class="bar-track"><span :class="l.accuracy < 60 ? 'red' : l.accuracy < 75 ? 'gold' : 'green'" :style="{ width: l.accuracy + '%' }" /></span>
              <span class="num">{{ l.accuracy }}%</span>
            </div>
          </div>
          <p class="muted small" style="margin-top:12px">数值来自用于教学演示的简化模型，用来说明参数取向如何影响结果，并非真实平台数据。</p>
        </div>
      </div>
    </section>

    <section v-reveal class="panel section">
      <div class="panel-head"><h2>AI 法治思辨圆桌厅</h2><span class="aside">双席位语音辩论，你可以随时下场发言</span></div>
      <div class="tabs">
        <button v-for="t in DEBATES" :key="t.id" type="button" :aria-selected="topic.id === t.id" @click="chooseTopic(t)">{{ t.title }}</button>
      </div>
      <div ref="box" class="debate" style="margin-top:14px" aria-live="polite">
        <p v-if="!transcript.length" class="note">辩题：{{ topic.title }}。点击“下一轮交锋”开始辩论。</p>
        <div v-for="(m, i) in transcript" :key="i" class="seat" :class="m.side">
          <span class="avatar">{{ m.side === 'user' ? '我' : SPEAKERS[m.side].short }}</span>
          <div class="bubble">
            <b>{{ m.side === 'user' ? '我的观点' : SPEAKERS[m.side].name }}</b>{{ m.text }}
            <button v-if="m.side !== 'user' && canSpeak" class="btn small ghost" type="button" style="margin-top:4px" @click="speak(m.text, 'd' + i, SPEAKERS[m.side].voice)">{{ speakingId === 'd' + i ? '停止' : '听' }}</button>
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
        <button class="btn primary" type="button" :disabled="round >= topic.rounds.length" @click="nextRound">{{ round >= topic.rounds.length ? '本辩题已完成' : '下一轮交锋（' + (round + 1) + '/' + topic.rounds.length + '）' }}</button>
        <form style="display:flex;gap:8px;flex:1;min-width:260px" @submit.prevent="speakUp">
          <input v-model="userView" class="input" placeholder="输入你的观点，下场发言" aria-label="我的观点" />
          <button class="btn" type="submit">发言</button>
        </form>
      </div>
      <p class="muted small" style="margin-top:8px">辩论内容为预置论点，用于引导思考；接入大模型后可实时生成回应。</p>
    </section>

    <section v-reveal class="panel section">
      <div class="panel-head"><h2>德法共治与智能向善公约墙</h2></div>
      <div class="grid-2">
        <div>
          <h3>依法治国与以德治国相结合</h3>
          <p style="margin-top:8px">法律是成文的道德，道德是内心的法律。面对算法歧视、深度伪造、AI 代写等新问题，法律划出不可逾越的底线，伦理则指引更高的追求。</p>
          <p style="margin-top:8px">我国《关于加强科技伦理治理的意见》提出增进人类福祉、尊重生命权利、坚持公平公正、合理控制风险、保持公开透明等科技伦理原则，《科技伦理审查办法（试行）》进一步规范了审查程序。</p>
          <h3 style="margin-top:18px">西大 AI 学子《智能向善伦理倡议》（草案）</h3>
          <ol style="margin-top:8px;display:grid;gap:6px;list-style:decimal;padding-left:20px">
            <li v-for="p in PLEDGES" :key="p">{{ p }}</li>
          </ol>
          <form style="display:flex;gap:8px;margin-top:14px" @submit.prevent="signPledge">
            <input v-model="nickname" class="input" maxlength="12" placeholder="署名（昵称即可）" aria-label="署名" />
            <button class="btn gold" type="submit" :disabled="signing">{{ signing ? '提交中' : '签署倡议' }}</button>
          </form>
          <p v-if="pledgeError" class="small" style="color:var(--red);margin-top:6px" role="alert">{{ pledgeError }}</p>
          <p v-else-if="signedNow" class="small" style="color:var(--green);margin-top:6px" role="status">{{ signedNow }}</p>
        </div>
        <div>
          <p class="field-label">已有 {{ wallTotal }} 人{{ remote.counters ? '在全站' : '在本机' }}签署</p>
          <div class="pledge-wall">
            <div v-for="(p, i) in wall" :key="p.time + p.name + i" class="pledge-note" :style="{ '--r': rotate(i) }">
              <b>{{ p.name }}</b>{{ PLEDGES[i % PLEDGES.length].slice(0, 14) }}…
            </div>
            <p v-if="!wall.length" class="muted small">还没有人签署，来做第一个吧。</p>
          </div>
        </div>
      </div>
    </section>

    <div id="court" class="section">
      <AiCourt />
    </div>
  </div>
</template>
