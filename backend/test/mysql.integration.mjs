// Run against a disposable local MySQL only. Never read the application's .env.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { createMailer, openDatabase } from '../src/config.mjs';
import { initSchema, mysqlStore, SESSION_SECONDS } from '../src/store.mjs';
import { startApi } from './http.mjs';
import { publishingFlow } from './content-flow.mjs';
import { contentStore } from '../src/content-store.mjs';
import { mysqlPortalStore } from '../src/portal-store.mjs';
import { contentJobs } from '../src/content-jobs.mjs';
import { aiConfig } from '../src/ai-config.mjs';

test('独立 MySQL 注册、登录和并发校验', async t => {
  const port = Number(process.env.MYSQL_TEST_PORT);
  assert.ok(Number.isInteger(port) && port > 1024 && port <= 65535 && port !== 3306 && port !== 13306,
    '请设置独立的 MYSQL_TEST_PORT，不得复用本机或隧道的业务端口');
  const options = {
    host: '127.0.0.1', port,
    user: process.env.MYSQL_TEST_USER || 'root',
    password: process.env.MYSQL_TEST_PASSWORD,
  };
  const database = 'gxu_auth_test_' + randomBytes(8).toString('hex');
  const admin = await mysql.createConnection(options);
  try { await admin.query('CREATE DATABASE ' + database); }
  finally { await admin.end(); }
  const pool = openDatabase({ ...options, database });
  // Remove only the schema that this run successfully created.
  t.after(async () => {
    await pool.end();
    const cleanup = await mysql.createConnection(options);
    try { await cleanup.query('DROP DATABASE ' + database); }
    finally { await cleanup.end(); }
  });
  // Reproduce a database created before password registration was introduced.
  await pool.query('CREATE TABLE users (id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT, ' +
    'email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE) ENGINE=InnoDB');
  const legacyEmail = 'legacy@example.org';
  await pool.execute('INSERT INTO users (email) VALUES (?)', [legacyEmail]);
  await initSchema(pool);
  await initSchema(pool);

  // 模拟法庭评议：票数立即计入，理由审核后公开
  const portal = mysqlPortalStore(pool);
  await portal.addOpinion({ caseId: 'voice-clone', side: 'plaintiff', evidence: 'chat', reason: '截图是伪造的', status: 'pending' });
  await portal.addOpinion({ caseId: 'voice-clone', side: 'unsure', evidence: 'loss', reason: '', status: 'none' });
  const before = await portal.opinions('voice-clone');
  assert.deepEqual([before.total, before.sides.plaintiff, before.evidence.loss, before.reasons.length], [2, 1, 1, 0]);
  const waiting = await portal.listOpinions({ status: 'pending', limit: 20, offset: 0 });
  assert.equal(waiting.total, 1);
  assert.equal(await portal.reviewOpinion(waiting.items[0].id, 'approved'), true);
  assert.equal((await portal.opinions('voice-clone')).reasons[0].text, '截图是伪造的');

  // 多人庭审：房间码唯一、重启恢复、改票覆盖、结束后释放房间码并保留记录
  const rooms = portal.rooms;
  const fresh = { code: '012345', caseId: 'voice-clone', hostDigest: 'a'.repeat(64), view: { step: 'lobby', talk: [] }, vote: { status: 'idle' } };
  const roomId = await rooms.createRoom(fresh);
  assert.equal(await rooms.createRoom(fresh), null);
  await rooms.addMember(roomId, 1, 'b'.repeat(64));
  const ballot = { no: 1, kind: 'verdict', target: '', value: 'defendant', evidence: 'chat', reason: '先投被告', shown: false };
  await rooms.saveBallot(roomId, ballot);
  await rooms.saveBallot(roomId, { ...ballot, value: 'plaintiff', reason: '改投原告', shown: true });
  const loaded = await rooms.loadRoom('012345');
  assert.deepEqual([loaded.id, loaded.members.get('b'.repeat(64)), loaded.ballots.size], [roomId, 1, 1]);
  assert.deepEqual([loaded.ballots.get('1:verdict:').value, loaded.ballots.get('1:verdict:').shown], ['plaintiff', true]);
  await rooms.saveRoom(roomId, { view: { step: 'rule', talk: [] }, vote: { status: 'closed' }, result: { score: 92 }, status: 'ended' });
  assert.equal(await rooms.loadRoom('012345'), null);
  assert.ok(await rooms.createRoom(fresh), '结束后房间码可以再次使用');
  const listed = await rooms.listRooms({ limit: 20, offset: 0 });
  assert.deepEqual([listed.total, listed.items[1].votes, listed.items[1].result.score], [2, 1, 92]);
  assert.equal((await rooms.getRoom(roomId)).ballots[0].reason, '改投原告');
  await rooms.endIdleRooms(Date.now() + 60_000);
  assert.equal(await rooms.loadRoom('012345'), null);

  let now = Date.now();
  const store = mysqlStore(pool, () => now);
  const mailbox = [];
  const transport = nodemailer.createTransport({ jsonTransport: true });
  const send = createMailer({ auth: { user: 'noreply@example.org' } }, {
    async sendMail(mail) {
      const result = await transport.sendMail(mail);
      const msg = JSON.parse(result.message);
      mailbox.push({ to: msg.to[0].address, code: msg.text.match(/[0-9]{6}/)[0] });
    },
  });
  const api = await startApi(t, store, send, { content: contentStore(pool), jobs: contentJobs({ pool }) });
  const email = 'student@example.org';
  const password = 'Integration-only-password';
  const register = (address, code) => api.register(address, code, password);
  const sortedStatuses = responses => responses.map(a => a.status).sort();

  const sent = await Promise.all([api.send(email), api.send(email.toUpperCase())]);
  assert.deepEqual(sortedStatuses(sent), [200, 429]);
  assert.equal(mailbox.length, 1);
  assert.equal(mailbox[0].to, email);
  assert.equal((await register('different@example.org', mailbox[0].code)).status, 401);

  const pair = await Promise.all([register(email, mailbox[0].code), register(email, mailbox[0].code)]);
  assert.deepEqual(sortedStatuses(pair), [201, 401]);
  const first = pair.find(r => r.status === 201).body;
  assert.equal(first.isNewUser, true);
  assert.equal(first.user.email, email);
  assert.equal((await api.send(email)).status, 429);
  assert.deepEqual((await api.me(first.token)).body.user, first.user);
  assert.equal((await api.me('a'.repeat(43))).status, 401);

  now += 60_000;
  assert.equal((await api.send(email)).status, 200);
  assert.equal(mailbox.length, 1);
  assert.equal((await api.register(email, mailbox[0].code, 'replacement')).status, 401);
  assert.equal((await api.login(email, 'bad-password')).status, 401);
  const second = await api.login(email.toUpperCase(), password);
  assert.equal(second.status, 200);
  assert.equal(second.body.isNewUser, false);
  assert.deepEqual(second.body.user, first.user);
  assert.notEqual(second.body.token, first.token);

  const [[saved]] = await pool.execute('SELECT password_hash FROM users WHERE email = ?', [email]);
  assert.match(saved.password_hash, /^scrypt-v1\$/);
  assert.ok(!saved.password_hash.includes(password));
  const oldToken = randomBytes(32);
  await pool.execute('INSERT INTO auth_sessions (token_hash, user_id, expires_ms) VALUES (?, 1, ?)', [oldToken, now + 86400_000]);
  assert.equal(await store.session(oldToken), undefined);
  assert.equal((await api.login(legacyEmail, password)).status, 401);
  now += 60_000;
  await api.send(legacyEmail);
  const correct = mailbox.at(-1).code;
  const wrong = correct === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await register(legacyEmail, wrong)).status, 401);
  assert.equal((await register(legacyEmail, correct)).status, 401);

  now += 60_000;
  await api.send(legacyEmail);
  now += 300_000;
  assert.equal((await register(legacyEmail, mailbox.at(-1).code)).status, 401);
  const old = await store.reserve(legacyEmail);
  now += 60_000;
  await api.send(legacyEmail);
  assert.equal(await store.activate(legacyEmail, old.id, randomBytes(32)), false);
  const enrolled = await register(legacyEmail, mailbox.at(-1).code);
  assert.equal(enrolled.status, 200);
  assert.equal(enrolled.body.user.id, '1');
  assert.equal(await store.session(oldToken), undefined);
  assert.deepEqual((await api.login(legacyEmail, password)).body.user, enrolled.body.user);
  assert.equal((await api.login(email, password)).status, 200);

  await t.test('采集、发布、并发审核、去重与每日限额', () => publishingFlow(pool));
  await t.test('模型配置加密入库，两个实例并发保存只有一个版本生效', async () => {
    const options = { pool, secret: randomBytes(32), fetchImpl: async () =>
      Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] }) };
    const data = { version: 0, provider: 'deepseek', model: 'deepseek-flash', apiKey: 'sk-mysql-test-credential' };
    const pair = await Promise.allSettled(['1', '2'].map(actor => aiConfig(options).save(data, actor)));
    assert.equal(pair.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(pair.find(r => r.status === 'rejected').reason.code, 'STALE_VERSION');
    const [[row]] = await pool.query('SELECT encrypted_keys FROM ai_config');
    assert.ok(!row.encrypted_keys.includes(data.apiKey));
    assert.equal((await aiConfig(options).get()).providers[2].masked, '•••• tial');
  });
  await t.test('数据库管理员不依赖环境变量，普通账号不能提权，撤销权限立即生效', async () => {
    const headers = { authorization: 'Bearer ' + first.token, 'content-type': 'application/json' };
    const me = () => api.request('../admin/me', { headers });
    assert.equal((await me()).status, 403);
    await pool.execute('UPDATE users SET is_admin=1 WHERE id=?', [first.user.id]);
    assert.equal((await me()).body.role, 'admin');
    const users = (await api.request('../admin/users', { headers })).body.items;
    assert.deepEqual(users.filter(u => u.isAdmin).map(u => u.id), [first.user.id]);
    const patch = (id, body) => api.request('../admin/users/' + id, {
      method: 'PATCH', headers, body: JSON.stringify(body),
    });
    assert.equal((await patch(first.user.id, { disabled: true })).status, 403);
    assert.equal((await patch('1', { isAdmin: true })).status, 400);
    await pool.execute('UPDATE users SET is_admin=0 WHERE id=?', [first.user.id]);
    assert.equal((await me()).status, 403);
  });
  await t.test('管理员保护、禁用、解禁及清除旧会话', async () => {
    const protect = address => address === legacyEmail;
    const list = await store.listUsers({ limit: 10, offset: 0 });
    assert.equal(list.total, 2);
    assert.ok(list.items.every(u => !u.disabled && !('password_hash' in u)));
    assert.deepEqual(await store.manageUser('1', true, protect), { protected: true });
    await store.manageUser(first.user.id, true, protect);
    assert.equal((await api.me(first.token)).status, 401);
    assert.equal((await api.login(email, password)).status, 401);
    await store.manageUser(first.user.id, false, protect);
    assert.equal((await api.me(second.body.token)).status, 401);
    const login = await api.login(email, password);
    assert.equal(login.status, 200);
    await store.manageUser(first.user.id, undefined, protect);
    assert.equal((await api.me(login.body.token)).status, 401);
  });
  now += SESSION_SECONDS * 1000;
  assert.equal((await api.me(first.token)).status, 401);
  await store.cleanup();
  for (const table of ['auth_email_codes', 'auth_sessions', 'users']) {
    const [rows] = await pool.query('SELECT * FROM ' + table);
    assert.equal(rows.length, table === 'users' ? 2 : 0);
  }
});
