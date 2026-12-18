// 门户接口 /api/portal：全站学习与体检计数、公约签名墙、登录用户的徽章进度同步。
// 只保存昵称、时间和互动名称，不记录 IP 或其他个人信息。
import express from 'express';
import { courtRoutes } from './court.mjs';

export const CHANNELS = ['home', 'history', 'global', 'popular', 'compliance', 'ethics'];
export const COUNTER_KINDS = ['lessons', 'checks'];
export const PLEDGE_LIST = 18;
const MAX_ACTIONS = 12;
const ACTION = /^[a-z][a-z0-9-]{0,23}$/;
// 签名只允许中英文、数字、空格和少量连接符，网址、标签和表情都无法写入。
const NAME = /^[\p{Script=Han}A-Za-z0-9 ·._-]{1,12}$/u;

export function cleanName(value) {
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
  const name = value.normalize('NFKC').replace(/ +/g, ' ').trim();
  return NAME.test(name) ? name : null;
}

// 只保留已知频道和格式正确的互动名，去重并限制数量；格式不对时返回 null。
export function cleanActions(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result = {};
  for (const [channel, list] of Object.entries(value)) {
    if (!CHANNELS.includes(channel) || !Array.isArray(list)) return null;
    if (!list.every(action => typeof action === 'string' && ACTION.test(action))) return null;
    const unique = [...new Set(list)];
    if (unique.length > MAX_ACTIONS) return null;
    if (unique.length) result[channel] = unique;
  }
  return result;
}

export function mergeActions(a = {}, b = {}) {
  const result = {};
  for (const channel of CHANNELS) {
    const merged = [...new Set([...(a[channel] || []), ...(b[channel] || [])])].slice(0, MAX_ACTIONS);
    if (merged.length) result[channel] = merged;
  }
  return result;
}

/**
 * portal 需要提供 summary()、bump(kind)、pledge(name)、progress(userId)、updateProgress(userId, update)，
 * 以及模拟法庭用到的 opinions(caseId)、addOpinion(opinion)。
 * currentUser(req) 返回登录用户或 undefined，limiter(limit) 返回限流中间件。
 */
export function portalRoutes({ portal, currentUser, limiter, content, runtime }) {
  const router = express.Router();
  const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);

  async function requireUser(req, res, next) {
    try {
      res.locals.user = await currentUser(req);
      if (!res.locals.user) return res.status(401).json({ error: 'UNAUTHORIZED' });
      next();
    } catch (error) {
      next(error);
    }
  }

  router.get('/summary', limiter(600), wrap(async (_req, res) => {
    res.json(await portal.summary());
  }));

  router.post('/events', limiter(240), wrap(async (req, res) => {
    const kind = req.body?.kind;
    if (!COUNTER_KINDS.includes(kind)) return res.status(400).json({ error: 'INVALID_KIND' });
    res.json({ counters: await portal.bump(kind) });
  }));

  router.post('/pledges', limiter(6), wrap(async (req, res) => {
    const name = cleanName(req.body?.name);
    if (!name) return res.status(400).json({ error: 'INVALID_NAME', message: '署名请填写 1 至 12 个汉字、字母或数字。' });
    await portal.pledge(name);
    res.status(201).json(await portal.summary());
  }));

  const court = courtRoutes({ portal, limiter, requireUser, currentUser, content, runtime });
  router.use('/court', court);
  router.close = () => court.close?.();

  router.get('/progress', limiter(120), requireUser, wrap(async (_req, res) => {
    res.json({ actions: await portal.progress(res.locals.user.id) });
  }));

  router.put('/progress', limiter(240), requireUser, wrap(async (req, res) => {
    const incoming = cleanActions(req.body?.actions);
    if (!incoming) return res.status(400).json({ error: 'INVALID_PROGRESS' });
    // 服务器与浏览器的记录取并集，换设备或离线后都不会丢失已点亮的徽章。
    const actions = await portal.updateProgress(res.locals.user.id, saved => mergeActions(saved, incoming));
    res.json({ actions });
  }));

  return router;
}
