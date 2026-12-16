import { AuthError } from './core.js'

const KEY = 'gxu.session'

let BASE = ''
// #ifdef APP-PLUS
BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '')
// #endif

// 存储不可用时（例如浏览器隐私模式），会话只保留到页面关闭。
let memory = null
export const storage = {
  get() {
    try { return uni.getStorageSync(KEY) || memory } catch { return memory }
  },
  set(value) {
    memory = value
    try { uni.setStorageSync(KEY, value) } catch { /* 使用内存中的值 */ }
  },
  remove() {
    memory = null
    try { uni.removeStorageSync(KEY) } catch { /* 没有可清理的内容 */ }
  },
}

export function request({ method, path, data, headers, timeout }) {
  // #ifdef APP-PLUS
  if (!BASE) return Promise.reject(new AuthError('API_NOT_CONFIGURED'))
  // #endif
  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE + path,
      method,
      data,
      header: data ? { ...headers, 'Content-Type': 'application/json' } : headers,
      timeout,
      success(res) {
        // 各平台返回的响应头大小写不同。
        const name = Object.keys(res.header || {}).find(key => key.toLowerCase() === 'retry-after')
        resolve({
          status: res.statusCode,
          body: res.data,
          retryAfter: name ? Number(res.header[name]) || 0 : 0,
        })
      },
      fail: reject,
    })
  })
}
