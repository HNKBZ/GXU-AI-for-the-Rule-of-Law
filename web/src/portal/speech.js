// 浏览器自带的语音朗读与识别。不支持的浏览器上相关按钮会隐藏。
import { ref } from 'vue';

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = Boolean(Recognition);

export const speakingId = ref('');

function chineseVoice() {
  const voices = speechSynthesis.getVoices();
  return voices.find(v => v.lang === 'zh-CN') || voices.find(v => v.lang.startsWith('zh'));
}

// 朗读文本；再次以同一 id 调用时停止。pitch/rate 用于区分辩论双方。
export function speak(text, id = 'default', { pitch = 1, rate = 1 } = {}) {
  if (!canSpeak) return;
  const same = speakingId.value === id;
  speechSynthesis.cancel();
  speakingId.value = '';
  if (same) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.voice = chineseVoice() || null;
  utterance.pitch = pitch;
  utterance.rate = rate;
  utterance.onend = utterance.onerror = () => { if (speakingId.value === id) speakingId.value = ''; };
  speakingId.value = id;
  speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel();
  speakingId.value = '';
}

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
