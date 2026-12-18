// 模拟法庭的公众评议：匿名投票和一句理由。票数立即计入；理由须经管理员审核后才公开。
// 不记录 IP、账号或设备信息，因此只能靠限流和前端本机标记减少重复投票，票数仅供教学参考。
import { studyRoutes } from './court-study.mjs';
import express from 'express';
import { COURT_CASES, OPINION_SIDES, REASON_MAX } from '../knowledge/court.mjs';
import { courtRooms } from './court-rooms.mjs';

export const OPINION_STATUS = ['pending', 'approved', 'rejected', 'none'];
export const REASON_LIST = 12;

// 空理由返回 ''；含标签、网址、联系方式或控制字符时返回 null
export function cleanReason(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || /\p{Cc}/u.test(value)) return null;
  const reason = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  if ([...reason].length > REASON_MAX) return null;
  // 用转换后的半角文本检查，防止用全角数字或符号绕过；保存时保留原来的中文标点
  if (/[<>]|https?:|www\.|@|\d{7,}/i.test(reason.normalize('NFKC'))) return null;
  return reason;
}

export function parseOpinion(caseId, body, evidence = Object.hasOwn(COURT_CASES, caseId) && COURT_CASES[caseId]) {
  if (!evidence) return { error: 'NOT_FOUND', status: 404 };
  if (!OPINION_SIDES.includes(body?.side) || !evidence.includes(body?.evidence)) return { error: 'INVALID_OPINION', status: 400 };
  const reason = cleanReason(body.reason);
  if (reason === null) {
    return { error: 'INVALID_REASON', status: 400, message: `理由最多 ${REASON_MAX} 字，请不要填写网址、电话、邮箱或特殊符号。` };
  }
  return { opinion: { caseId, side: body.side, evidence: body.evidence, reason, status: reason ? 'pending' : 'none' } };
}

/** portal 需要提供 opinions(caseId)、addOpinion(opinion)；提供 rooms 时开放多人实时房间。 */
export function courtRoutes(options) {
  const { portal, limiter, content } = options;
  const router = express.Router();
  const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);

  const library = content?.court;
  if (library) studyRoutes(router, options);
  async function evidenceIds(caseId) {
    if (library) return (await library.get(caseId)).data.evidence.map(e => e.id);
    return Object.hasOwn(COURT_CASES, caseId) && COURT_CASES[caseId];
  }
  if (portal.rooms) {
    const live = courtRooms({ store: portal.rooms, limiter, cleanReason, library, currentUser: options.currentUser });
    router.use('/rooms', live.router);
    router.close = live.close;
  }

  router.get('/:caseId/opinions', limiter(240), wrap(async (req, res) => {
    if (!(await evidenceIds(req.params.caseId))) return res.status(404).json({ error: 'NOT_FOUND' });
    res.json(await portal.opinions(req.params.caseId));
  }));

  router.post('/:caseId/opinions', limiter(12), wrap(async (req, res) => {
    const { opinion, error, status, message } = parseOpinion(req.params.caseId, req.body, await evidenceIds(req.params.caseId));
    if (error) return res.status(status).json({ error, message });
    await portal.addOpinion(opinion);
    res.status(201).json(await portal.opinions(opinion.caseId));
  }));

  return router;
}
