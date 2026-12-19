// 边检站音效：全部用 WebAudio 现场合成，不加载音频文件。
// 浏览器要求用户点击后才能出声，createSfx 在“开始值班”点击后调用。
const SOUND_KEY = 'gfzj.cp3d.sound';

export const soundEnabled = () => {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
};

export function createSfx() {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = soundEnabled() ? 0.5 : 0;
  master.connect(ctx.destination);

  const noiseBuffer = (seconds, brown = false) => {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = brown ? (last + 0.02 * white) / 1.02 : white;
      data[i] = brown ? last * 3.5 : white;
    }
    return buf;
  };

  function tone(freq, start, dur, { type = 'sine', gain = 0.25, glide } = {}) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(master);
    osc.start(start); osc.stop(start + dur + 0.05);
  }

  // 大厅环境底噪：低通后的棕噪声，音量很低
  const ambient = ctx.createBufferSource();
  ambient.buffer = noiseBuffer(4, true);
  ambient.loop = true;
  const ambientFilter = ctx.createBiquadFilter();
  ambientFilter.type = 'lowpass'; ambientFilter.frequency.value = 420;
  const ambientGain = ctx.createGain();
  ambientGain.gain.value = 0.05;
  ambient.connect(ambientFilter).connect(ambientGain).connect(master);
  ambient.start();

  const now = () => ctx.currentTime;
  let belt = null;
  let rain = null;
  // 一小段带通噪声，脚步和闸机共用
  const puff = (freq, dur, gain) => {
    const t = now();
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master); src.start(t);
  };

  return {
    resume: () => ctx.state === 'suspended' && ctx.resume(),
    setEnabled(on) {
      try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* 忽略 */ }
      master.gain.setTargetAtTime(on ? 0.5 : 0, now(), 0.05);
      if (on) ctx.resume();
    },
    setPaused(paused) { ambientGain.gain.setTargetAtTime(paused ? 0 : 0.05, now(), 0.2); },
    // 盖章：短促的闷响 + 纸面摩擦
    stamp() {
      const t = now();
      tone(140, t, 0.16, { type: 'triangle', gain: 0.5, glide: 60 });
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.12);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      src.connect(f).connect(g).connect(master);
      src.start(t);
    },
    // 法槌：木头相击，一声脆响加低频共振
    gavel() {
      const t = now();
      tone(420, t, 0.09, { type: 'triangle', gain: 0.55, glide: 210 });
      tone(120, t, 0.2, { type: 'sine', gain: 0.4, glide: 70 });
    },
    // 传送带电机声，结束时 X 光机“滴滴”两声
    beltStart() {
      if (belt) return;
      const osc = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 58;
      f.type = 'lowpass'; f.frequency.value = 260;
      g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(0.06, now() + 0.2);
      osc.connect(f).connect(g).connect(master);
      osc.start();
      belt = { osc, g };
    },
    beltStop() {
      if (!belt) return;
      const { osc, g } = belt;
      belt = null;
      g.gain.setTargetAtTime(0.0001, now(), 0.08);
      osc.stop(now() + 0.4);
      tone(1320, now() + 0.05, 0.09, { gain: 0.18 });
      tone(1320, now() + 0.2, 0.09, { gain: 0.18 });
    },
    // 放行：上行两音；拦截：低沉蜂鸣
    pass() { tone(784, now(), 0.18, { gain: 0.2 }); tone(1175, now() + 0.14, 0.32, { gain: 0.2 }); },
    block() { tone(220, now(), 0.22, { type: 'square', gain: 0.09 }); tone(185, now() + 0.26, 0.34, { type: 'square', gain: 0.09 }); },
    // 皮鞋踩在石材上的脚步
    step() { puff(520 + Math.random() * 160, 0.07, 0.11); },
    // 夜班的雨声
    rainStart() {
      if (rain) return;
      rain = ctx.createBufferSource(); rain.buffer = noiseBuffer(3); rain.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
      const g = ctx.createGain(); g.gain.value = 0.022;
      rain.connect(f).connect(g).connect(master); rain.start();
    },
    // 座机铃声：两组快速颤音
    ring() { for (const at of [0, 0.55]) for (let i = 0; i < 8; i++) tone(i % 2 ? 1180 : 940, now() + at + i * 0.05, 0.05, { type: 'triangle', gain: 0.14 }); },
    // 系统报警：三声短促双音
    alarm() { for (let i = 0; i < 3; i++) { tone(880, now() + i * 0.42, 0.16, { type: 'square', gain: 0.07 }); tone(660, now() + i * 0.42 + 0.18, 0.18, { type: 'square', gain: 0.07 }); } },
    // 叫号提示音
    call() { tone(988, now(), 0.16, { gain: 0.12 }); tone(740, now() + 0.15, 0.24, { gain: 0.12 }); },
    dispose() { try { ambient.stop(); rain?.stop(); belt?.osc.stop(); ctx.close(); } catch { /* 已关闭 */ } },
  };
}
