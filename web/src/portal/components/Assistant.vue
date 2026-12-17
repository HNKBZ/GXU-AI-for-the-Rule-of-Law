<script setup>
import { nextTick, ref } from 'vue';
import { CHANNELS } from '../data/content.js';
import { LAW_INDEX } from '../data/laws.js';
import { reason } from '../engine/reason.js';
import { go, href } from '../router.js';
import { canListen, canSpeak, listenOnce, speak, stopSpeaking } from '../speech.js';

const open = ref(false);
const text = ref('');
const listening = ref(false);
const log = ref([{ from: 'bot', text: '你好，我是“桂智法韵”助手。可以问我法律问题，也可以说“去合规工坊”“朗读本页重点”。' }]);
const logBox = ref(null);
const QUICK = ['兼职要交押金合法吗', '去桂智普法', '朗读本页重点', '老用户买票更贵怎么办'];

async function push(message) {
  log.value.push(message);
  await nextTick();
  logBox.value?.scrollTo({ top: logBox.value.scrollHeight, behavior: 'smooth' });
}

function readPage() {
  const main = document.querySelector('.portal main');
  const parts = [...(main?.querySelectorAll('h1, .channel-hero p, .hero .slogan, h2') || [])].map(el => el.textContent.trim()).filter(Boolean);
  const content = parts.slice(0, 12).join('。');
  speak(content || '本页暂无可朗读内容', 'page');
  return canSpeak ? '正在朗读本页重点：' + parts.slice(0, 4).join('、') + '……' : '当前浏览器不支持语音朗读。';
}

async function ask(input = text.value) {
  const q = input.trim();
  if (!q) return;
  text.value = '';
  await push({ from: 'me', text: q });
  if (/朗读|读一下|念/.test(q)) return push({ from: 'bot', text: readPage() });
  if (/停止|别读/.test(q)) { stopSpeaking(); return push({ from: 'bot', text: '已停止朗读。' }); }
  if (/^(去|打开|进入|跳转)/.test(q) || q.length <= 6) {
    const target = CHANNELS.find(c => q.includes(c.name) || q.includes(c.name.slice(0, 2)));
    if (target) { go(target.path); return push({ from: 'bot', text: '已为你打开「' + target.name + '」：' + target.desc + '。' }); }
    if (/首页/.test(q)) { go('/'); return push({ from: 'bot', text: '已回到首页。' }); }
    if (/徽章|证书/.test(q)) { go('/honor'); return push({ from: 'bot', text: '已打开徽章与荣誉证书页。' }); }
  }
  const result = reason(q);
  const law = LAW_INDEX[result.laws[0]];
  const reply = '【' + result.name + '】' + result.steps[3].body + (law ? '\n依据：《' + law.law + '》' + law.article + '。' : '');
  push({ from: 'bot', text: reply, tools: result.tools });
  speak(reply, 'assistant');
}

async function listen() {
  listening.value = true;
  const heard = await listenOnce();
  listening.value = false;
  if (heard) ask(heard);
  else push({ from: 'bot', text: '没有听清，请再试一次或直接输入文字。' });
}

function toolHref(tool) { return tool.url || href(tool.path, tool.query); }
</script>

<template>
  <button class="assistant-fab" type="button" :aria-expanded="open" aria-controls="assistant" @click="open = !open">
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
      <button class="btn small ghost" style="color:#f6ead0" type="button" @click="open = false">收起</button>
    </header>
    <div ref="logBox" class="assistant-log" aria-live="polite">
      <div v-for="(m, i) in log" :key="i" class="msg" :class="m.from">
        {{ m.text }}
        <div v-if="m.tools" class="links">
          <a v-for="t in m.tools" :key="t.name" class="chip gold" :href="toolHref(t)" :target="t.url ? '_blank' : undefined" rel="noopener noreferrer">{{ t.name }} →</a>
        </div>
      </div>
    </div>
    <div class="quick">
      <button v-for="q in QUICK" :key="q" class="chip" type="button" @click="ask(q)">{{ q }}</button>
    </div>
    <form class="assistant-form" @submit.prevent="ask()">
      <input v-model="text" class="input" placeholder="输入问题或指令" aria-label="输入问题或指令" />
      <button v-if="canListen" class="icon-btn" type="button" :aria-label="listening ? '正在听' : '语音输入'" :disabled="listening" @click="listen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
      <button class="btn primary" type="submit">发送</button>
    </form>
  </section>
</template>
