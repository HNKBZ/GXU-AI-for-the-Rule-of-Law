// 浏览器自带的语音朗读与识别。不支持的浏览器上相关按钮会隐藏。
import { computed, ref, shallowRef, watch } from 'vue';
import { mandarinVoices, splitText } from './engine/voice.js';
import { route } from './router.js';
import { state } from './store.js';

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = Boolean(Recognition);

export const speakingId = ref('');

// 音色列表是异步加载的，第一次读取常常为空。
export const voices = shallowRef([]);
export const currentVoice = computed(() => voices.value.find(v => v.voiceURI === state.speech.voice) || voices.value[0] || null);
if (canSpeak) {
  const load = () => { voices.value = mandarinVoices(speechSynthesis.getVoices()); };
  load();
  speechSynthesis.addEventListener?.('voiceschanged', load);
  // 刷新或关闭页面后，有的浏览器会继续读。
  addEventListener('pagehide', () => speechSynthesis.cancel());
}

let session = 0;
let current; // 保留引用，避免浏览器提前回收而收不到结束事件

// 朗读文本；再次以同一 id 调用时停止。pitch/rate 用于区分辩论双方，与用户选的语速相乘。
export function speak(text, id = 'default', { pitch = 1, rate = 1 } = {}) {
  if (!canSpeak) return;
  const same = speakingId.value === id;
  stopSpeaking();
  if (same) return;
  const queue = splitText(text);
  const mine = session;
  const next = () => {
    if (mine !== session) return;
    const part = queue.shift();
    if (!part) { speakingId.value = ''; return; }
    current = new SpeechSynthesisUtterance(part);
    current.lang = 'zh-CN';
    current.voice = currentVoice.value;
    current.pitch = pitch;
    current.rate = Math.min(2, Math.max(0.5, rate * state.speech.rate));
    current.onend = next;
    current.onerror = () => { if (mine === session) stopSpeaking(); };
    speechSynthesis.speak(current);
  };
  speakingId.value = id;
  next();
}

export function stopSpeaking() {
  session++;
  if (canSpeak) speechSynthesis.cancel();
  speakingId.value = '';
}
watch(() => route.path, stopSpeaking);

// 识别一句话，返回文字；失败时返回空字符串。
export function listenOnce() {
  return new Promise(resolve => {
    if (!Recognition) return resolve('');
    const recognition = new Recognition();
    recognition.lang = 'zh-CN';
    recognition.interimResults = false;
    recognition.onresult = event => resolve(event.results[0][0].transcript);
    recognition.onerror = () => resolve('');
    recognition.onend = () => resolve('');
    recognition.start();
  });
}
