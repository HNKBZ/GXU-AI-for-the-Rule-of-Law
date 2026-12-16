const KEY = 'gxu.session';
const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');

// 隐私模式下 localStorage 可能不可用，此时会话只保留到页面关闭。
let memory = null;
export const storage = {
  get() {
    try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
  },
  set(value) {
    memory = value;
    try { localStorage.setItem(KEY, value); } catch { /* 使用内存中的值 */ }
  },
  remove() {
    memory = null;
    try { localStorage.removeItem(KEY); } catch { /* 没有可清理的内容 */ }
  },
};

export async function request({ method, path, data, headers, timeout }) {
  const res = await fetch(BASE + path, {
    method,
    headers: data ? { ...headers, 'Content-Type': 'application/json' } : headers,
    body: data && JSON.stringify(data),
    signal: AbortSignal.timeout(timeout),
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* 网关错误页不是 JSON */ }
  return { status: res.status, body, retryAfter: Number(res.headers.get('Retry-After')) || 0 };
}
