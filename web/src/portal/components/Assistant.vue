<script setup>
import { computed, nextTick, ref } from 'vue';
import { CHANNELS } from '../data/content.js';
import { lawsOf } from '../data/laws.js';
import { aiName, consultResult, useLegalAI } from '../engine/useLegalAI.js';
import { go, href } from '../router.js';
import { voiceName } from '../engine/voice.js';
import { canListen, canSpeak, currentVoice, listenOnce, speak, speakingId, stopSpeaking, voices } from '../speech.js';
import { state } from '../store.js';

const open = ref(false);
const text = ref('');
const listening = ref(false);
const RATES = [[0.8, '慢速'], [1, '正常'], [1.25, '较快'], [1.5, '快速']];
const tryVoice = () => speak('你好，我是桂智法韵。遇到消费纠纷，可以先保存订单和聊天记录。', 'try-voice');
const voiceHint = computed(() => {
  if (!voices.value.length) return '没有找到普通话音色，可能读不出来。可以改用 Edge 浏览器。';
  if (voices.value.some(v => !v.localService)) return '标有“联网”的音色更自然，朗读的文字会发给浏览器厂商合成。';
  return '当前是系统自带音色，文字不会外发。用 Edge 浏览器打开可以选更自然的音色。';
});
function chooseVoice(uri) { state.speech.voice = uri; stopSpeaking(); tryVoice(); }
const consult = useLegalAI('consult');
const log = ref([{ from: 'bot', text: '你好，我是“桂智法韵”助手。可以问我法律问题，也可以说“去合规工坊”“朗读本页重点”。' }]);
const logBox = ref(null);
const QUICK = ['兼职要交押金合法吗', '去桂智普法', '朗读本页重点', '老用户买票更贵怎么办'];

async function scrollToEnd() {
  await nextTick();
  logBox.value?.scrollTo({ top: logBox.value.scrollHeight, behavior: 'smooth' });
}

function push(message) {
  log.value.push(message);
  return scrollToEnd();
}

function toggle() {
  open.value = !open.value;
  if (open.value) scrollToEnd();
  else stopSpeaking();
}

function readPage() {
  const main = document.querySelector('.portal main');
  const parts = [...(main?.querySelectorAll('h1, .channel-hero p, .hero .slogan, h2') || [])].map(el => el.textContent.trim()).filter(Boolean);
  const content = parts.slice(0, 12).join('。');
  speak(content || '本页暂无可朗读内容', 'page');
  return canSpeak ? '正在朗读本页重点：' + parts.slice(0, 4).join('、') + '……' : '当前浏览器不支持语音朗读。';
}

async function ask(input = text.value, voice = false) {
  const q = input.trim();
  if (!q || consult.pending) return;
  text.value = '';
  push({ from: 'me', text: q });
  if (/^(请)?(朗读|读一下|念一下)/.test(q)) return push({ from: 'bot', text: readPage() });
  if (/^(请)?(停止朗读|停止|别读)[。！]?$/.test(q)) { stopSpeaking(); return push({ from: 'bot', text: '已停止朗读。' }); }
  if (/^(去|打开|进入|跳转)/.test(q) || q.length <= 6) {
    const target = CHANNELS.find(c => q.includes(c.name) || q.includes(c.name.slice(0, 2)));
    if (target) { go(target.path); return push({ from: 'bot', text: '已为你打开「' + target.name + '」：' + target.desc + '。' }); }
    if (/首页/.test(q)) { go('/'); return push({ from: 'bot', text: '已回到首页。' }); }
    if (/徽章|证书/.test(q)) { go('/honor'); return push({ from: 'bot', text: '已打开徽章与荣誉证书页。' }); }
  }
  await consult.run({ text: q });
  if (!consult.data && !consult.error) return;
  const result = consultResult(q, consult.data);
  const reply = result.steps[3].body;
  const citations = lawsOf(result.laws).map(l => l.law.replace('中华人民共和国', '') + l.article);
  push({
    from: 'bot', text: reply, tools: result.tools, citations,
    source: consult.data ? aiName(consult.data.source) : consult.error + ' 本地速查',
  });
  if (voice && open.value) speak(reply, 'assistant');
}

async function listen() {
  listening.value = true;
  const heard = await listenOnce();
  listening.value = false;
  if (heard && open.value) ask(heard, true);
  else push({ from: 'bot', text: '没有听清，请再试一次或直接输入文字。' });
}

function toolHref(tool) { return tool.url || href(tool.path, tool.query); }
</script>

<template>
  <button class="assistant-fab" type="button" aria-label="桂智法韵助手" :aria-expanded="open" aria-controls="assistant" @click="toggle">
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#24467c" stroke="#c9a55f" />
      <path d="M16 6 26 16 16 26 6 16Z" fill="none" stroke="#c9a55f" stroke-opacity=".7" />
      <path d="M11 14h10M11 18h6" stroke="#f6ead0" stroke-width="1.8" stroke-linecap="round" />
    </svg>
    <span>桂智法韵</span>
  </button>
  <section v-if="open" id="assistant" class="assistant-panel" aria-label="桂智法韵助手">
    <header>
      <strong>桂智法韵 · 语音助手</strong>
      <button class="btn small ghost" style="color:#f6ead0" type="button" @click="toggle">收起</button>
    </header>
    <details v-if="canSpeak" class="speech-settings">
      <summary>朗读设置<span class="muted">{{ currentVoice ? voiceName(currentVoice) : '系统默认音色' }}</span></summary>
      <div class="speech-row">
        <select v-if="voices.length" class="select" aria-label="朗读音色" :value="currentVoice?.voiceURI" @change="chooseVoice($event.target.value)">
          <option v-for="v in voices" :key="v.voiceURI" :value="v.voiceURI">{{ voiceName(v) }}{{ v.localService ? '' : '（联网）' }}</option>
        </select>
        <select v-model.number="state.speech.rate" class="select" aria-label="朗读语速" @change="stopSpeaking">
          <option v-for="[value, name] in RATES" :key="value" :value="value">{{ name }}</option>
        </select>
        <button class="btn small" type="button" @click="tryVoice">{{ speakingId === 'try-voice' ? '停止' : '试听' }}</button>
      </div>
      <p class="muted small">{{ voiceHint }}</p>
    </details>
    <div ref="logBox" class="assistant-log" aria-live="polite">
      <div v-for="(m, i) in log" :key="i" class="msg" :class="m.from">
        <strong v-if="m.source" class="msg-source">{{ m.source }}</strong>{{ m.text }}
        <p v-if="m.citations?.length" class="small muted" style="margin-top:6px">参考 {{ m.citations.join('、') }}</p>
        <div v-if="m.tools" class="links">
          <a v-for="t in m.tools" :key="t.name" class="chip gold" :href="toolHref(t)" :target="t.url ? '_blank' : undefined" rel="noopener noreferrer">{{ t.name }} →</a>
        </div>
      </div>
      <div v-if="consult.pending" class="ai-working" role="status">正在核对法条…</div>
    </div>
    <div class="quick">
      <button v-for="q in QUICK" :key="q" class="chip" type="button" :disabled="consult.pending" @click="ask(q)">{{ q }}</button>
    </div>
    <p class="muted small" style="padding:0 14px 8px">问题将发给{{ aiName() }}，请隐去个人信息。仅供普法参考。</p>
    <form class="assistant-form" @submit.prevent="ask()">
      <input v-model="text" class="input" maxlength="800" placeholder="输入问题或指令" aria-label="输入问题或指令" />
      <button v-if="canListen" class="icon-btn" type="button" :aria-label="listening ? '正在听' : '语音输入'" :disabled="listening || consult.pending" @click="listen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
      <button v-if="consult.pending" class="btn" type="button" @click="consult.reset">取消</button>
      <button v-else class="btn primary" type="submit" :disabled="!text.trim()">发送</button>
    </form>
  </section>
</template>
