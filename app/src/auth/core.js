// web/src/auth 与 app/src/auth 中的 core.js、useAuth.js 内容相同，修改时请同步。
// 平台差异（请求、存储）只放在各自的 platform.js 中。

const MESSAGES = {
  INVALID_EMAIL: '请输入有效的邮箱地址，例如 name@example.com。',
  INVALID_PASSWORD: '密码需为 8 至 128 个字符，不能全为空格。',
  INVALID_CREDENTIALS: '邮箱或密码错误。还没有设置密码？请切换到注册，验证邮箱后设置密码。',
  INVALID_CODE_FORMAT: '请填写邮件中的 6 位数字验证码。',
  INVALID_CODE: '验证码错误或已失效。请核对最新一封邮件，或重新获取。',
  CODE_SUPERSEDED: '已有更新的验证码发出，请使用最新一封邮件。',
  MAIL_UNAVAILABLE: '验证码邮件没有发出去，请在倒计时结束后重试。',
  DATABASE_UNAVAILABLE: import.meta.env?.DEV
    ? '后端连不上数据库。请检查 MySQL 或 SSH 隧道，恢复后重试。'
    : '暂时无法连接账号服务，请稍后重试。',
  NETWORK: '连接不上服务器，请检查网络后重试。',
  API_NOT_CONFIGURED: '应用没有配置接口地址，请联系开发人员。',
  UNAUTHORIZED: '登录已过期，请重新登录。',
};

// 规则与 backend/src/app.mjs 的 normalizeEmail 一致，最终以后端校验为准。
export function normalizeEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (email.length > 254) return null;
  const [local, domain, ...rest] = email.split('@');
  if (rest.length || !local || !domain || local.length > 64) return null;
  if (!/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*$/.test(local)) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || !/^[a-z]{2,63}$/.test(labels[labels.length - 1])) return null;
  if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  return email;
}

export function normalizeCode(value) {
  const code = String(value ?? '').replace(/\s/g, '');
  return /^[0-9]{6}$/.test(code) ? code : null;
}

export class AuthError extends Error {
  constructor(code, { status = 0, retryAfter = 0 } = {}) {
    super(MESSAGES[code] || '服务暂时不可用，请稍后重试。');
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/**
 * request({ method, path, data, headers, timeout }) 返回 { status, body, retryAfter }，断网或超时则抛出异常。
 * storage 提供 get()、set(value)、remove()，保存一个字符串。
 */
export function createAuthClient({ request, storage, now = Date.now }) {
  async function call(method, path, { data, token, timeout = 15000 } = {}) {
    let res;
    try {
      res = await request({
        method,
        path: '/api/auth/' + path,
        data,
        headers: token ? { Authorization: 'Bearer ' + token } : {},
        timeout,
      });
    } catch (error) {
      throw error instanceof AuthError ? error : new AuthError('NETWORK');
    }
    const body = res.body && typeof res.body === 'object' ? res.body : null;
    if (res.status >= 200 && res.status < 300 && body) return body;
    throw new AuthError(body?.error || 'BAD_RESPONSE', {
      status: res.status,
      retryAfter: Number(body?.retryAfter) || res.retryAfter || 0,
    });
  }

  async function authenticate(path, data) {
    const result = await call('POST', path, { data });
    storage.set(JSON.stringify({
      token: result.token,
      expiresAt: now() + result.expiresIn * 1000,
    }));
    return { user: result.user, isNewUser: result.isNewUser };
  }

  function readSession() {
    try {
      const saved = JSON.parse(storage.get());
      if (typeof saved?.token === 'string' && saved.expiresAt > now()) return saved;
    } catch {
      // 内容损坏时按未登录处理。
    }
    storage.remove();
    return null;
  }

  return {
    // 后端最多要等待约 30 秒的 SMTP 响应，因此这里放宽超时。
    sendCode: email => call('POST', 'send-code', { data: { email }, timeout: 40000 }),

    register: (email, code, password) => authenticate('register', { email, code, password }),
    login: (email, password) => authenticate('login', { email, password }),

    // 返回当前用户。未登录或会话失效时返回 null，断网时抛出异常并保留会话。
    async restore() {
      const session = readSession();
      if (!session) return null;
      try {
        return (await call('GET', 'me', { token: session.token })).user;
      } catch (error) {
        if (error.status !== 401) throw error;
        storage.remove();
        return null;
      }
    },

    // 会话到期时间（毫秒时间戳），未登录时为 null。
    expiresAt: () => readSession()?.expiresAt ?? null,

    signOut: () => storage.remove(),
  };
}
