import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { normalizeEmail } from '../src/app.mjs';
import { createMailer, createSmtpTransport } from '../src/config.mjs';
import { memoryStore } from './memory-store.mjs';
import { hashPassword, verifyPassword } from '../src/password.mjs';
import { startApi } from './http.mjs';

const email = 'student@example.edu';
const id = randomBytes(16);

test('用系统解析地址时仍按邮件服务器域名校验证书', async () => {
  const client = await createSmtpTransport({ host: 'localhost', port: 465, secure: true });
  try {
    assert.notEqual(client.options.host, 'localhost');
    assert.equal(client.options.servername, 'localhost');
    assert.equal(client.options.tls.servername, 'localhost');
    assert.equal(client.options.tls.rejectUnauthorized, true);
  } finally {
    client.close();
  }
});

test('邮箱规范化，拒绝多收件人、换行注入和超长地址', () => {
  assert.equal(normalizeEmail('  Student+Demo@Example.EDU  '), 'student+demo@example.edu');
  for (const bad of [null, {}, 1, [email], 'student', 'x@y', 'x..y@a.com', 'a@-a.com',
    email + '\r\nBcc: x@y.com', email + ',a@b.com', 'x'.repeat(65) + '@a.com']) {
    assert.equal(normalizeEmail(bad), null);
  }
});

test('输入错误直接拦截，验证码必须为六位字符串', async t => {
  const api = await startApi(t, {});
  assert.equal((await api.send('a@@b.cn')).status, 400);
  for (const code of [123456, '00000', 'abcdef', '1'.repeat(7)]) {
    assert.equal((await api.register(email, code, 'law-test-123')).status, 400);
  }
  const invalid = await api.request('register', {
    method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' },
  });
  assert.equal(invalid.status, 400);
  assert.equal((await api.request('send-code', {method: 'POST', body: email})).status, 415);
  assert.equal((await api.send('a'.repeat(5000))).status, 413);
  assert.equal((await api.me('bad-token')).status, 401);
});

test('邮件只发给一个收件人，响应不泄露验证码', async t => {
  let message, saved;
  const send = createMailer({ auth: { user: 'test@example.org' } }, {
    async sendMail(mail) { message = mail; },
  });
  const api = await startApi(t, {
    reserve: async () => ({ id }),
    activate: async (_email, _id, mac) => { saved = mac; return true; },
  }, send);
  const response = await api.send(email.toUpperCase());
  assert.deepEqual(message.from, { name: '法镜 AI · 未来法治实验室', address: 'test@example.org' });
  assert.equal(message.subject, '【法镜 AI · 未来法治实验室】注册验证码');
  assert.deepEqual(message.to, { address: email });
  assert.match(message.text, /\b[0-9]{6}\b/);
  assert.equal(saved.length, 32);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(response.body, { expiresIn: 300, retryAfter: 60 });
});

test('SMTP 失败不激活验证码，响应不包含错误详情', async t => {
  let active = false;
  const api = await startApi(t, {
    reserve: async () => ({ id }),
    activate: async () => { active = true; },
  }, async () => { throw new Error('private SMTP details'); });
  const response = await api.send(email);
  assert.equal(response.status, 503);
  assert.equal(active, false);
  assert.doesNotMatch(JSON.stringify(response.body), /private/);
});

test('按来源 IP 限制请求，即使不断更换收件人也会被限流', async t => {
  const api = await startApi(t, { reserve: async () => ({ retryAfter: 17 }) });
  for (let i = 0; i < 60; i++) {
    const r = await api.send('user' + i + '@example.org');
    assert.equal(r.headers.get('retry-after'), '17');
  }
  const res = await api.send(email);
  assert.equal(res.body.error, 'RATE_LIMITED');
  assert.equal(res.status, 429);
});

test('注册必须通过邮箱验证并设置密码，登录不需要验证码，旧码不能改密', async t => {
  let now = Date.now();
  const mailbox = [];
  const api = await startApi(t, memoryStore(() => now), async (_, code) => mailbox.push(code));
  const password = ' 测试 password 42 ';
  assert.equal((await api.send(email)).status, 200);
  const [code] = mailbox;
  for (const bad of [undefined, null, {}, 12345678, '1234567', '        ', 'x'.repeat(129)]) {
    assert.equal((await api.register(email, code, bad)).body.error, 'INVALID_PASSWORD');
  }
  assert.equal((await api.register(email, undefined, password)).body.error, 'INVALID_CODE_FORMAT');
  assert.equal((await api.login(email, password)).body.error, 'INVALID_CREDENTIALS');
  const first = await api.register(email, code, password);
  assert.equal(first.status, 201);
  assert.deepEqual(Object.keys(first.body.user).sort(), ['email', 'id']);
  assert.equal(JSON.stringify(first.body).includes(password), false);
  assert.equal((await api.register(email, code, 'replacement')).status, 401);
  assert.equal((await api.login(email, password.trim())).status, 401);
  assert.equal((await api.login(email)).status, 401);
  const second = await api.login(email.toUpperCase(), password);
  assert.equal(second.status, 200);
  assert.equal(second.body.isNewUser, false);
  assert.deepEqual(second.body.user, first.body.user);
  assert.notEqual(second.body.token, first.body.token);
  assert.deepEqual((await api.me(second.body.token)).body.user, first.body.user);
  now += 60_000;
  assert.equal((await api.send(email)).status, 200);
  assert.equal((await api.register(email, code, 'replacement')).status, 401);
  assert.equal(mailbox.length, 1);
});

test('相同密码分别加盐，损坏的哈希无法登录', async () => {
  const password = 'test-passphrase';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(password, second), true);
  assert.equal(await verifyPassword(password, 'invalid'), false);
});

test('登录失败按规范化邮箱限流，注册和登录请求独立计数', async t => {
  const api = await startApi(t, { login: async () => null });
  for (let i = 0; i < 10; i++) assert.equal((await api.login(email, 'wrong-password')).status, 401);
  const blocked = await api.login(email.toUpperCase(), 'wrong-password');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await api.login('other@example.org', 'wrong-password')).status, 401);
  assert.equal((await api.register(email, 'bad')).status, 400);
});
