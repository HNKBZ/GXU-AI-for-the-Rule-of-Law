import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { CODE_SECONDS, RESEND_SECONDS, SESSION_SECONDS, databaseUnavailable } from './store.mjs';
import { validPassword } from './password.mjs';
import { legalHandler } from './legal-ai.mjs';
import { portalRoutes } from './portal.mjs';
import { ContentError } from './content.mjs';
import { contentRoutes } from './content-routes.mjs';

const digest = token => createHash('sha256').update(token).digest();
const createCode = () => String(randomInt(1_000_000)).padStart(6, '0');

export function normalizeEmail(value) {
  if (typeof value !== 'string' || /[\r\n]/.test(value)) return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  const [local, domain, ...rest] = email.split('@');
  if (rest.length || !local || !domain || local.length > 64) return null;
  if (!/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*$/.test(local)) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || !/^[a-z]{2,63}$/.test(labels.at(-1))) return null;
  if (!labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  return email;
}

function limiter(limit, options = {}) {
  return rateLimit({
    windowMs: 10 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...options,
    message: { error: 'RATE_LIMITED', message: '当前网络请求太频繁，请稍后重试。' },
  });
}

export function createApp({ store, sendMail, secret, trustLocalProxy = false, ai = null, portal = null,
  content = null, jobs, adminEmails, runtime }) {
  const app = express();
  app.disable('x-powered-by');
  if (trustLocalProxy) app.set('trust proxy', 'loopback');

  function mac(email, requestId, code) {
    return createHmac('sha256', secret).update('register:').update(requestId).update(email).update(code).digest();
  }

  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // 门户允许访客体验。为付费接口单独限制来源、全站用量和请求体大小。
  app.post('/api/ai/:task', limiter(12), content ? [] : limiter(300, {
    windowMs: 24 * 60 * 60 * 1000, keyGenerator: () => 'ai', identifier: 'ai-daily',
  }), express.json({ limit: '48kb', inflate: false }), legalHandler(ai, content, runtime));
  if (content) app.use('/api', contentRoutes({ content, jobs, adminEmails, store, currentUser, limiter, ai, portal, runtime }));
  app.use(express.json({ limit: '4kb', inflate: false }));

  function requireEmail(req, res, next) {
    if (!req.is('application/json')) return res.status(415).json({ error: 'JSON_REQUIRED' });
    res.locals.email = normalizeEmail(req.body?.email);
    if (!res.locals.email) return res.status(400).json({ error: 'INVALID_EMAIL', message: '请输入有效的邮箱地址。' });
    next();
  }

  app.post('/api/auth/send-code', limiter(60), requireEmail, async (_req, res) => {
    const { email } = res.locals;
    const { id, retryAfter, registered } = await store.reserve(email);
    if (retryAfter) {
      return res.set('Retry-After', String(retryAfter)).status(429)
        .json({ error: 'CODE_COOLDOWN', retryAfter });
    }

    // Preserve the public response and cooldown without issuing login or reset codes.
    const response = { expiresIn: CODE_SECONDS, retryAfter: RESEND_SECONDS };
    if (registered) return res.json(response);
    const code = createCode();
    try {
      await sendMail(email, code);
    } catch {
      return res.status(503).json({ error: 'MAIL_UNAVAILABLE', message: '验证码发送失败，请稍后重试。' });
    }
    const active = await store.activate(email, id, mac(email, id, code));
    if (!active) return res.status(409).json({ error: 'CODE_SUPERSEDED' });
    res.json(response);
  });

  app.post('/api/auth/register', limiter(240), requireEmail, async (req, res) => {
    const { email } = res.locals;
    const { code, password } = req.body;
    if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) {
      return res.status(400).json({ error: 'INVALID_CODE_FORMAT', message: '请填写六位数字验证码。' });
    }
    if (!validPassword(password)) {
      return res.status(400).json({ error: 'INVALID_PASSWORD', message: '请设置 8 至 128 个字符的密码，不能全为空格。' });
    }
    const token = randomBytes(32).toString('base64url');
    const result = await store.redeem(email, id => mac(email, id, code), digest(token), password);
    if (!result) {
      return res.status(401).json({ error: 'INVALID_CODE', message: '验证码错误或已失效。' });
    }
    res.status(result.isNewUser ? 201 : 200).json({
      ...result, token, tokenType: 'Bearer', expiresIn: SESSION_SECONDS,
    });
  });

  const failedLogins = limiter(10, {
    keyGenerator: (_req, res) => res.locals.email,
    skipSuccessfulRequests: true,
  });
  app.post('/api/auth/login', limiter(60), requireEmail, failedLogins, async (req, res) => {
    const { email } = res.locals;
    const { password } = req.body;
    const token = randomBytes(32).toString('base64url');
    const result = validPassword(password) && await store.login(email, password, digest(token));
    if (!result) return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: '邮箱或密码错误。' });
    res.json({ ...result, token, tokenType: 'Bearer', expiresIn: SESSION_SECONDS });
  });

  async function currentUser(req) {
    const token = /^Bearer ([\w-]{43})$/i.exec(req.headers.authorization ?? '')?.[1];
    return token ? store.session(digest(token)) : undefined;
  }

  app.get('/api/auth/me', async (req, res) => {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'UNAUTHORIZED' });
    res.json({ user: { id: user.id, email: user.email } });
  });

  // 没有传入门户存储时不挂载，前端会自动改用本机数据。
  if (portal) {
    const routes = portalRoutes({ portal, currentUser, limiter, content, runtime });
    app.use('/api/portal', routes);
    app.locals.closeStreams = routes.close; // 停止服务前断开多人庭审的长连接
  }

  app.use((_req, res) => res.status(404).json({ error: 'NOT_FOUND' }));
  app.use((err, _req, res, _next) => {
    if (err instanceof ContentError) return res.status(err.status).json({ error: err.code });
    if (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_FIELD_ERROR') {
      return res.status(503).json({ error: 'DATABASE_NOT_INITIALIZED' });
    }
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'INVALID_REQUEST' });
    }
    // Database errors may contain query values. Never log the exception or request body.
    console.error('注册服务异常', err.code || 'INTERNAL_ERROR');
    if (databaseUnavailable(err)) {
      return res.status(503).json({ error: 'DATABASE_UNAVAILABLE' });
    }
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  });
  return app;
}
