// 门户后端接口 /api/portal。后端没启动或出错时调用方继续使用本机数据，页面不报错。
import { reactive } from 'vue';
import { storage } from '../auth/platform.js';

const BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '');

// online 表示最近一次请求成功；counters 与 pledges 来自服务器。
export const remote = reactive({ online: false, counters: null, pledges: [] });

export function token() {
  try {
    const saved = JSON.parse(storage.get());
    return saved && saved.expiresAt > Date.now() ? saved.token : null;
  } catch {
    return null;
  }
}

async function call(method, path, data, { auth = false, timeout = path.startsWith('/court/') ? 20000 : 8000 } = {}) {
  const headers = {};
  if (data) headers['Content-Type'] = 'application/json';
  if (auth) {
    const value = token();
    if (!value) throw new Error('NOT_SIGNED_IN');
    headers.Authorization = 'Bearer ' + value;
  }
  const res = await fetch(BASE + '/api/portal' + path, {
    method, headers, body: data && JSON.stringify(data), signal: AbortSignal.timeout(timeout),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    const error = new Error(body?.message || body?.error || 'HTTP_' + res.status);
    error.status = res.status;
    throw error;
  }
  remote.online = true;
  return body;
}

function applySummary(summary) {
  remote.counters = summary.counters;
  remote.pledges = summary.pledges;
}

export async function refreshSummary() {
  try {
    applySummary(await call('GET', '/summary'));
  } catch {
    remote.online = false;
  }
}

export async function sendEvent(kind) {
  try {
    const { counters } = await call('POST', '/events', { kind });
    remote.counters = { ...remote.counters, ...counters };
  } catch { /* 计数失败不影响使用 */ }
}

// 成功返回 true；昵称不合规时抛出带提示的错误；网络问题返回 false 以便改存本机。
export async function sendPledge(name) {
  try {
    applySummary(await call('POST', '/pledges', { name }));
    return true;
  } catch (error) {
    if (error.status === 400 || error.status === 429) throw error;
    return false;
  }
}

export const courtApi = {
  cases: () => call('GET', '/court/cases', undefined, { timeout: 18000 }),
  file: id => call('GET', '/court/cases/' + encodeURIComponent(id)),
  history: () => call('GET', '/court/history', undefined, { auth: true }),
  evaluate: data => call('POST', '/court/judgment/evaluate', data, { auth: signedIn(), timeout: 18000 }),
  question: data => call('POST', '/court/ai/question', data, { timeout: 35000 }),
  advice: data => call('POST', '/court/ai/advice', data, { timeout: 35000 }),
};

// 模拟法庭公众评议：读取失败返回 null，调用方改用示例意见
export async function fetchOpinions(caseId) {
  try { return await call('GET', '/court/' + caseId + '/opinions'); } catch { return null; }
}
// 内容不合规或太频繁时抛出带提示的错误；后端不可用时返回 null
export async function sendOpinion(caseId, opinion) {
  try {
    return await call('POST', '/court/' + caseId + '/opinions', opinion);
  } catch (error) {
    if (error.status === 400 || error.status === 429) throw error;
    return null;
  }
}

export const signedIn = () => !!token();
export const fetchProgress = () => call('GET', '/progress', null, { auth: true });
export const pushProgress = actions => call('PUT', '/progress', { actions }, { auth: true });
