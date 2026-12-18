// 多人模拟法庭的客户端：HTTP 提交操作，SSE 接收全场状态。断线自动重连，刷新页面后凭本机保存的令牌回到房间。
import { token as loginToken } from './api.js';
import { computed, getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue';

const BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '') + '/api/portal/court/rooms';
const KEYS = { host: 'gfzj.room.host', juror: 'gfzj.room.juror' };

export function savedRoom(kind) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEYS[kind]));
    return /^\d{6}$/.test(saved?.code) && typeof saved.token === 'string' ? saved : null;
  } catch { return null; }
}
function remember(kind, value) {
  try {
    if (value) localStorage.setItem(KEYS[kind], JSON.stringify(value)); else localStorage.removeItem(KEYS[kind]);
  } catch { /* 隐私模式下刷新后需要重新加入 */ }
}

async function call(method, path, data, token) {
  const auth = path.endsWith('/result') && loginToken();
  let res;
  try {
    res = await fetch(BASE + path, {
      method, body: data && JSON.stringify(data), signal: AbortSignal.timeout(20000),
      headers: { ...(auth && { Authorization: 'Bearer ' + auth }), ...(data && { 'Content-Type': 'application/json' }), ...(token && { 'X-Room-Token': token }) },
    });
  } catch { throw new Error('连接不上服务器，请稍后再试。'); }
  const body = await res.json().catch(() => null);
  if (res.ok && body) return body;
  const error = new Error(body?.message || (res.status >= 500 ? '服务器暂时不能开多人庭审，请稍后再试。' : '操作没有成功，请重试。'));
  error.status = res.status;
  throw error;
}

/** kind 为 host（审判长）或 juror（评议员）。 */
export function useRoom(kind) {
  const file = shallowRef(null);
  const state = shallowRef(null);
  const code = ref('');
  const no = ref(0);
  const live = ref(false);
  const gone = ref(false); // 房间已结束
  const mine = ref([]); // 重新加入时，服务器返回自己投过的票
  const left = ref(0); // 投票剩余秒数
  let token = '';
  let source = null;
  let retry = 0;
  let ticking = 0;
  let watchdog = 0;
  let seen = 0; // 最近一次收到消息或心跳的时间

  function receive(next) {
    state.value = next;
    clearInterval(ticking);
    const { status, leftMs } = next.verdict;
    if (status === 'open') {
      const end = Date.now() + leftMs;
      const tick = () => { left.value = Math.max(0, Math.ceil((end - Date.now()) / 1000)); };
      tick();
      ticking = setInterval(tick, 250);
    } else left.value = 0;
    if (next.ended) {
      gone.value = true;
      remember(kind, null);
      disconnect();
    }
  }
  function disconnect() {
    clearTimeout(retry);
    clearInterval(watchdog);
    source?.close();
    source = null;
    live.value = false;
  }
  function connect() {
    disconnect();
    source = new EventSource(BASE + '/' + code.value + '/events?no=' + no.value);
    seen = Date.now();
    source.onopen = () => { seen = Date.now(); live.value = true; };
    source.addEventListener('ping', () => { seen = Date.now(); live.value = true; });
    source.onmessage = event => { seen = Date.now(); live.value = true; receive(JSON.parse(event.data)); };
    source.onerror = () => {
      live.value = false;
      // 普通断线由浏览器自动重连；代理返回 502 等错误时浏览器会放弃，需要自己重试
      if (source?.readyState === EventSource.CLOSED) retry = setTimeout(recover, 2500);
    };
    // 后端每 10 秒一次心跳，25 秒没有消息说明连接已悄悄断开
    watchdog = setInterval(() => {
      if (Date.now() - seen < 25_000) return;
      disconnect();
      void recover();
    }, 3000);
  }
  async function recover() {
    try {
      const body = kind === 'host' ? await call('GET', '/' + code.value, null, token) : await call('POST', '/' + code.value + '/join', {}, token);
      receive(body.state);
      connect();
    } catch (error) {
      if (error.status === 404) { gone.value = true; remember(kind, null); } else retry = setTimeout(recover, 2500);
    }
  }
  function enter(body, roomCode, savedToken) {
    file.value = body.file;
    code.value = roomCode;
    token = body.token || savedToken;
    no.value = body.no || 0;
    mine.value = body.mine || [];
    gone.value = false;
    remember(kind, { code: roomCode, token });
    receive(body.state);
    connect();
  }

  // 审判长提交进度：正在发送时只保留最新一份，失败后重试
  let pending = null;
  let sending = false;
  async function push(view) {
    pending = view;
    if (sending) return;
    sending = true;
    while (pending && code.value && !gone.value) {
      const next = pending;
      pending = null;
      try { await call('PUT', '/' + code.value + '/view', next, token); } catch (error) {
        if (error.status === 400 || error.status === 403 || error.status === 404) break;
        pending ??= next;
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
    sending = false;
  }

  function leave() {
    disconnect();
    clearInterval(ticking);
    pending = null;
    state.value = null;
    code.value = '';
    token = '';
    no.value = 0;
    gone.value = false;
  }
  if (getCurrentScope()) onScopeDispose(leave);

  return {
    state, file, code, no, live, gone, mine, left, push, leave,
    verdict: computed(() => state.value?.verdict || null),
    async open(caseId, version) { const body = await call('POST', '', { caseId, version }); enter(body, body.code); },
    async resume() {
      const saved = savedRoom('host');
      try { enter(await call('GET', '/' + saved.code, null, saved.token), saved.code, saved.token); } catch (error) {
        if (error.status === 404 || error.status === 403) remember('host', null);
        throw error;
      }
    },
    async join(roomCode) {
      const saved = savedRoom('juror');
      const old = saved?.code === roomCode ? saved.token : '';
      enter(await call('POST', '/' + roomCode + '/join', {}, old), roomCode, old);
    },
    // 结束整个房间。失败时保留本机记录，之后还能继续主持
    async end() {
      await call('POST', '/' + code.value + '/end', {}, token);
      remember(kind, null);
    },
    async submitResult(data) {
      for (let i = 0; sending && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 100));
      if (sending || pending) throw new Error('庭审进度尚未同步，请稍后重试。');
      return call('POST', '/' + code.value + '/result', data, token);
    },
    send: (path, data) => call('POST', '/' + code.value + '/' + path, data, token),
    reasons: async () => (await call('GET', '/' + code.value + '/reasons', null, token)).items,
  };
}
