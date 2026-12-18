// 模拟法庭的多人实时房间。审判长推进庭审，评议员同步观看并投票，变化通过 SSE 推送给房间内所有人。
// 房间、评议员编号、每一票和判决都写入数据库；内存只保留正在使用的房间，重启后按房间码从数据库恢复。
// 评议员只有编号，不记录姓名、账号或 IP。当前实现要求所有请求进入同一个 Node 进程。
import { VOICE_CASE, majority } from '../knowledge/court-cases.mjs';
import { checkPlay } from './court-library.mjs';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import express from 'express';
import { COURT_CASES, COURT_QUESTIONS, FINDING_VALUES, OPINION_SIDES, ROOM_STEPS, VOTE_SECONDS } from '../knowledge/court.mjs';

export const ROOM_IDLE_MS = 6 * 60 * 60 * 1000;
const EVICT_MS = 30 * 60 * 1000;
const MEMBERS_MAX = 120;
const STREAMS_MAX = 300;
const TALK_MAX = 60;
const CODE = /^\d{6}$/;
const ID = /^[a-z][a-z0-9-]{0,23}$/;
const PEOPLE = ['plaintiff', 'defendant', 'witness'];

const digest = token => createHash('sha256').update(token).digest('hex');
const isPlain = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isLine = (value, max) => typeof value === 'string' && value.trim() !== '' && [...value].length <= max && !/\p{Cc}/u.test(value);
const isIds = (value, max) => Array.isArray(value) && value.length <= max && value.every(id => typeof id === 'string' && ID.test(id));

// 自定义案卷沿用同一套舞台槽位。数据库保存快照，推送时只传本轮进度。
export const firstView = caseId => ({
  step: 'lobby', heard: 0, evidence: COURT_CASES[caseId][0], acts: [], findings: {}, who: 'plaintiff', asked: [], talk: [],
});

// 校验审判长提交的庭审进度。talk 只需提交最近几条，按序号 n 并入已有记录。格式不对时返回 null
export function cleanView(caseId, body, prev) {
  const evidence = COURT_CASES[caseId];
  const questions = COURT_QUESTIONS[caseId];
  if (!isPlain(body) || !ROOM_STEPS.includes(body.step) || !evidence.includes(body.evidence) || !PEOPLE.includes(body.who)) return null;
  if (!Number.isInteger(body.heard) || body.heard < 0 || body.heard > PEOPLE.length) return null;
  if (!Array.isArray(body.acts) || body.acts.length > 40 || !isPlain(body.findings) || !Array.isArray(body.asked) || !Array.isArray(body.talk)) return null;
  if (!body.acts.every(act => typeof act === 'string' && /^[a-z]+:\d$/.test(act) && evidence.includes(act.split(':')[0]))) return null;
  if (!Object.entries(body.findings).every(([id, value]) => evidence.includes(id) && FINDING_VALUES.includes(value))) return null;
  if (!body.asked.every(id => questions.includes(id)) || body.talk.length > 8) return null;
  const talk = [...prev.talk];
  for (const line of body.talk) {
    if (!isPlain(line) || !Number.isInteger(line.n) || line.n < 0 || line.n >= TALK_MAX || line.n > talk.length) return null;
    if (!PEOPLE.includes(line.who) || !isLine(line.text, 80) || !(line.id === null || questions.includes(line.id))) return null;
    talk[line.n] = { who: line.who, text: line.text.trim(), id: line.id };
  }
  return {
    step: body.step, heard: body.heard, evidence: body.evidence, acts: [...new Set(body.acts)], findings: { ...body.findings },
    who: body.who, asked: [...new Set(body.asked)], talk,
  };
}

export function cleanResult(body) {
  if (!isPlain(body) || !ID.test(body.liability) || !ID.test(body.stance) || !isIds(body.remedies, 12) || !isIds(body.laws, 20) || !isIds(body.flaws, 12)) return null;
  if (!Number.isInteger(body.score) || body.score < 0 || body.score > 100) return null;
  const reason = body.reason ?? '';
  if (typeof reason !== 'string' || [...reason].length > 300 || /[^\P{Cc}\n]/u.test(reason)) return null;
  return { liability: body.liability, stance: body.stance, remedies: body.remedies, laws: body.laws, flaws: body.flaws, score: body.score, reason: reason.trim() };
}

// 各项投票的汇总。result 中只有已揭晓的内容，避免评议员被别人的选择影响
export function tally(room, voteStatus, { all = false } = {}) {
  const findings = {};
  const questions = {};
  const verdict = { total: 0, sides: Object.fromEntries(OPINION_SIDES.map(side => [side, 0])), evidence: {}, reasons: [] };
  for (const b of room.ballots.values()) {
    if (b.kind === 'finding') {
      const item = findings[b.target] ??= { total: 0, values: Object.fromEntries(FINDING_VALUES.map(v => [v, 0])) };
      item.total++;
      item.values[b.value]++;
    } else if (b.kind === 'question') {
      if (b.value === 'up') questions[b.target] = (questions[b.target] || 0) + 1;
    } else {
      verdict.total++;
      verdict.sides[b.value]++;
      verdict.evidence[b.evidence] = (verdict.evidence[b.evidence] || 0) + 1;
      if (b.reason && b.shown) verdict.reasons.push({ no: b.no, side: b.value, evidence: b.evidence, text: b.reason });
    }
  }
  if (!all) {
    for (const id of Object.keys(findings)) if (!room.view.findings[id]) delete findings[id].values;
    if (voteStatus !== 'closed') Object.assign(verdict, { sides: null, evidence: null, reasons: [] });
  }
  return { findings, questions, verdict };
}

/** store 需要提供 createRoom、loadRoom、saveRoom、addMember、saveBallot、endIdleRooms。 */
export function courtRooms({ store, limiter, cleanReason, library, currentUser, now = Date.now }) {
  const router = express.Router();
  const rooms = new Map(); // code → 房间
  const loading = new Map(); // code → 正在读取的 Promise
  const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
  const fail = (res, status, error, message) => res.status(status).json({ error, message });

  // —— 内存中的房间 ——
  function attach(record) {
    const { file = { data: VOICE_CASE, version: 0 }, ...view } = record.view;
    const room = { ...record, file, view, streams: new Set(), queue: Promise.resolve(), push: null, timer: null, touched: now() };
    rooms.set(room.code, room);
    schedule(room);
    return room;
  }
  async function find(code) {
    if (typeof code !== 'string' || !CODE.test(code)) return null;
    const room = rooms.get(code);
    if (room) {
      room.touched = now();
      return room;
    }
    if (!loading.has(code)) {
      loading.set(code, store.loadRoom(code).then(record => record && attach(record)).finally(() => loading.delete(code)));
    }
    return loading.get(code);
  }
  function forget(room) {
    clearTimeout(room.timer);
    clearTimeout(room.push);
    for (const stream of room.streams) stream.res.end();
    room.streams.clear();
    if (rooms.get(room.code) === room) rooms.delete(room.code);
  }
  // 同一房间的写操作排队执行：先写数据库，成功后才更新内存并通知大家
  function run(room, task) {
    const result = room.queue.then(task);
    room.queue = result.catch(() => {});
    return result;
  }
  async function save(room, changes) {
    const next = { view: room.view, vote: room.vote, result: room.result, status: room.status, ...changes };
    await store.saveRoom(room.id, { ...next, view: { ...next.view, file: room.file } });
    Object.assign(room, next);
    notify(room);
  }

  // —— 投票计时 ——
  const voteStatus = room => (room.vote.status === 'open' && now() >= room.vote.endsAt ? 'closed' : room.vote.status);
  function schedule(room) {
    clearTimeout(room.timer);
    if (room.vote.status !== 'open') return;
    room.timer = setTimeout(() => {
      run(room, () => room.vote.status === 'open' && save(room, { vote: { status: 'closed' } }))
        .catch(error => { console.error('结束投票失败', error.code || error.message); notify(room); });
    }, Math.max(0, room.vote.endsAt - now()) + 20);
    room.timer.unref();
  }

  // —— 推送 ——
  const onlineCount = room => new Set([...room.streams].map(s => s.no).filter(no => no > 0 && no <= room.members.size)).size;
  function state(room) {
    const status = voteStatus(room);
    const { findings, questions, verdict } = tally(room, status);
    return {
      code: room.code, caseId: room.caseId, joined: room.members.size, online: onlineCount(room), view: room.view,
      findings, questions, verdict: { ...verdict, status, leftMs: status === 'open' ? room.vote.endsAt - now() : 0 },
      result: room.result, ended: room.status === 'ended',
    };
  }
  // 全班同时投票时合并推送，每 150 毫秒最多一次
  function notify(room) {
    if (room.push) return;
    room.push = setTimeout(() => {
      room.push = null;
      const text = 'data: ' + JSON.stringify(state(room)) + '\n\n';
      for (const stream of room.streams) stream.res.write(text);
      if (room.status === 'ended') forget(room);
    }, 150);
  }
  // 浏览器靠心跳判断连接是否还活着：代理或手机网络可能悄悄断开而不报错
  const beat = setInterval(() => {
    for (const room of rooms.values()) for (const stream of room.streams) stream.res.write('event: ping\ndata: 1\n\n');
  }, 10_000);
  const sweep = setInterval(() => {
    for (const room of rooms.values()) if (!room.streams.size && now() - room.touched > EVICT_MS) forget(room);
    store.endIdleRooms(now() - ROOM_IDLE_MS).catch(error => console.error('结束闲置房间失败', error.code || error.message));
  }, 10 * 60_000);
  beat.unref();
  sweep.unref();

  // —— 接口 ——
  const traffic = limiter(8000); // 一个班级通常共用一个出口 IP
  const withRoom = handler => wrap(async (req, res) => {
    const room = await find(req.params.code);
    if (!room || room.status === 'ended') return fail(res, 404, 'ROOM_NOT_FOUND', '房间不存在或已经结束，请核对房间码。');
    await handler(room, req, res);
  });
  const tokenOf = req => { const value = req.get('x-room-token'); return typeof value === 'string' && value.length <= 64 ? digest(value) : ''; };
  const asHost = handler => withRoom(async (room, req, res) => {
    if (tokenOf(req) !== room.hostDigest) return fail(res, 403, 'NOT_HOST', '只有审判长可以操作。');
    await handler(room, req, res);
  });

  router.post('/', limiter(30), wrap(async (req, res) => {
    const caseId = req.body?.caseId;
    if (typeof caseId !== 'string' || (!library && !Object.hasOwn(COURT_CASES, caseId))) return fail(res, 404, 'NOT_FOUND');
    const file = library ? await library.get(caseId) : { data: VOICE_CASE, version: 0 };
    if (req.body.version !== undefined && req.body.version !== file.version) return fail(res, 409, 'STALE_VERSION', '案卷已更新，请刷新页面。');
    const token = randomBytes(24).toString('base64url');
    const view = { ...firstView(VOICE_CASE.id), file };
    const vote = { status: 'idle' };
    const time = now();
    for (let i = 0; i < 8; i++) {
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      const id = await store.createRoom({ code, caseId, hostDigest: digest(token), view, vote });
      if (!id) continue; // 房间码正在使用
      const room = attach({ id, code, caseId, hostDigest: digest(token), view, vote, result: null, status: 'active', createdMs: time, members: new Map(), ballots: new Map() });
      return res.status(201).json({ code, token, file, state: state(room) });
    }
    fail(res, 503, 'ROOM_BUSY', '暂时分配不到房间码，请稍后再试。');
  }));

  router.get('/:code', traffic, asHost(async (room, _req, res) => { res.json({ file: room.file, state: state(room) }); }));

  router.post('/:code/join', limiter(100, { skipSuccessfulRequests: true }), withRoom(async (room, req, res) => {
    await run(room, async () => {
      // 带着原来的令牌回来，恢复编号和已投的票
      const saved = tokenOf(req);
      const known = room.members.get(saved);
      if (known) {
        const mine = [...room.ballots.values()].filter(b => b.no === known)
          .map(({ kind, target, value, evidence, reason }) => ({ kind, target, value, evidence, reason }));
        return res.json({ no: known, mine, file: room.file, state: state(room) });
      }
      if (room.members.size >= MEMBERS_MAX) return fail(res, 409, 'ROOM_FULL', '房间已满。');
      const token = randomBytes(24).toString('base64url');
      const no = room.members.size + 1;
      await store.addMember(room.id, no, digest(token));
      room.members.set(digest(token), no);
      notify(room);
      res.status(201).json({ no, token, mine: [], file: room.file, state: state(room) });
    });
  }));

  router.get('/:code/events', traffic, withRoom(async (room, req, res) => {
    if (room.streams.size >= STREAMS_MAX) return fail(res, 429, 'ROOM_FULL', '房间连接过多。');
    const no = Number(req.query.no);
    const stream = { res, no: Number.isInteger(no) ? no : 0 };
    res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 2000\ndata: ' + JSON.stringify(state(room)) + '\n\n');
    room.streams.add(stream);
    notify(room);
    res.on('close', () => {
      room.touched = now();
      if (room.streams.delete(stream) && rooms.get(room.code) === room) notify(room);
    });
  }));

  router.put('/:code/view', traffic, asHost(async (room, req, res) => {
    await run(room, async () => {
      const view = cleanView(VOICE_CASE.id, req.body, room.view);
      if (!view) return fail(res, 400, 'INVALID_VIEW');
      await save(room, { view });
      res.json({ ok: true });
    });
  }));

  router.post('/:code/vote', traffic, asHost(async (room, req, res) => {
    const { action, seconds } = req.body || {};
    if (action !== 'close' && !(action === 'open' && VOTE_SECONDS.includes(seconds))) return fail(res, 400, 'INVALID_VOTE');
    await run(room, async () => {
      if (room.result || (action === 'open' && room.view.step !== 'vote')) return fail(res, 409, 'WRONG_STEP', '现在不能开始投票。');
      await save(room, { vote: action === 'open' ? { status: 'open', endsAt: now() + seconds * 1000 } : { status: 'closed' } });
      schedule(room);
      res.json({ ok: true });
    });
  }));

  // 理由先只给审判长看，由审判长决定是否展示给全场
  router.get('/:code/reasons', traffic, asHost(async (room, _req, res) => {
    if (voteStatus(room) !== 'closed') return fail(res, 409, 'WRONG_STEP', '投票结束后才能查看理由。');
    const items = [...room.ballots.values()].filter(b => b.kind === 'verdict' && b.reason)
      .map(b => ({ no: b.no, side: b.value, evidence: b.evidence, text: b.reason, shown: b.shown }));
    res.json({ items });
  }));
  router.post('/:code/reasons/:no', traffic, asHost(async (room, req, res) => {
    await run(room, async () => {
      const key = req.params.no + ':verdict:';
      const ballot = room.ballots.get(key);
      if (!ballot?.reason || typeof req.body?.shown !== 'boolean') return fail(res, 400, 'INVALID_REASON');
      const next = { ...ballot, shown: req.body.shown };
      await store.saveBallot(room.id, next);
      room.ballots.set(key, next);
      notify(room);
      res.json({ ok: true });
    });
  }));

  router.post('/:code/ballot', traffic, withRoom(async (room, req, res) => {
    await run(room, async () => {
      const no = room.members.get(tokenOf(req));
      if (!no) return fail(res, 403, 'NOT_MEMBER', '请重新加入房间。');
      const { kind, target = '', value, evidence = '', reason } = req.body || {};
      const { view } = room;
      const caseId = VOICE_CASE.id;
      const late = () => fail(res, 409, 'WRONG_STEP', '这一轮投票已经结束。');
      let ballot;
      if (kind === 'finding') {
        if (!COURT_CASES[caseId].includes(target) || !FINDING_VALUES.includes(value)) return fail(res, 400, 'INVALID_BALLOT');
        if (view.step !== 'evidence' || view.evidence !== target || view.findings[target]) return late();
        ballot = { no, kind, target, value, evidence: '', reason: '', shown: false };
      } else if (kind === 'question') {
        if (!COURT_QUESTIONS[caseId].includes(target) || !['up', 'off'].includes(value)) return fail(res, 400, 'INVALID_BALLOT');
        if (view.step !== 'ask' || view.asked.includes(target)) return late();
        ballot = { no, kind, target, value, evidence: '', reason: '', shown: false };
      } else if (kind === 'verdict') {
        const text = cleanReason(reason);
        if (!OPINION_SIDES.includes(value) || !COURT_CASES[caseId].includes(evidence)) return fail(res, 400, 'INVALID_BALLOT');
        if (text === null) return fail(res, 400, 'INVALID_REASON', '理由最多 80 字，请不要填写网址、电话、邮箱或特殊符号。');
        if (voteStatus(room) !== 'open') return late();
        ballot = { no, kind, target: '', value, evidence, reason: text, shown: false };
      } else return fail(res, 400, 'INVALID_BALLOT');
      await store.saveBallot(room.id, ballot);
      room.ballots.set(no + ':' + kind + ':' + ballot.target, ballot);
      notify(room);
      res.json({ ok: true });
    });
  }));

  router.post('/:code/result', traffic, asHost(async (room, req, res) => {
    const result = cleanResult({ ...req.body, score: 0 });
    if (!result) return fail(res, 400, 'INVALID_RESULT');
    const user = library && await currentUser(req);
    await run(room, async () => {
      if (room.view.step !== 'rule' || voteStatus(room) === 'open') return fail(res, 409, 'WRONG_STEP', '请先完成庭审并进入宣判步骤。');
      const { view, file: { data: c } } = room;
      const { score: _submitted, ...answers } = result;
      const play = { ...answers, findings: view.findings, asked: view.asked,
        inspected: c.evidence.filter(e => e.inspect.every((_, i) => view.acts.includes(e.id + ':' + i))).map(e => e.id),
        majority: majority(tally(room, 'closed').verdict.sides) };
      const score = checkPlay(c, play);
      result.score = score.total;
      await save(room, { result, vote: { status: 'closed' }, view: { ...view, step: 'rule' } });
      schedule(room);
      if (user) await library.remember(user, 'court-room-result-' + room.id, c, play, score);
      res.json({ ok: true, score, saved: !!user });
    });
  }));

  router.post('/:code/end', traffic, asHost(async (room, _req, res) => {
    await run(room, async () => {
      await save(room, { status: 'ended' });
      res.json({ ok: true });
    });
  }));

  return {
    router,
    // 停止服务前断开长连接，否则 HTTP 服务无法正常关闭；房间本身留在数据库中
    close() {
      clearInterval(beat);
      clearInterval(sweep);
      for (const room of [...rooms.values()]) forget(room);
    },
  };
}
