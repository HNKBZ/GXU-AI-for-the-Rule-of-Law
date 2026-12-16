// 用真实的后端路由和内存存储验证前端注册逻辑，不连接数据库，也不发送邮件。
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { effectScope } from 'vue';
import { createApp, normalizeEmail as backendNormalize } from '../../backend/src/app.mjs';
import { memoryStore } from '../../backend/test/memory-store.mjs';
import { createAuthClient, normalizeCode, normalizeEmail } from '../src/auth/core.js';
import { useAuth } from '../src/auth/useAuth.js';

const email = 'student@example.org';
const password = 'mock-test-42';

function registration(open) {
  const auth = open();
  auth.switchMode('register');
  auth.password = auth.confirmPassword = password;
  return auth;
}

function memoryStorage() {
  let value = null;
  return { get: () => value, set: next => { value = next; }, remove: () => { value = null; } };
}

async function setup(t, { mailFails = false, store = memoryStore() } = {}) {
  const mailbox = [];
  const app = createApp({
    store,
    secret: randomBytes(32),
    sendMail: async (to, code) => {
      if (mailFails) throw new Error('SMTP');
      mailbox.push({ to, code });
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const network = { down: false };
  const request = async ({ method, path, data, headers }) => {
    if (network.down) throw new TypeError('fetch failed');
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data),
    });
    return {
      status: res.status, body: await res.json(), retryAfter: Number(res.headers.get('retry-after')) || 0,
    };
  };
  const storage = memoryStorage();
  const scope = effectScope();
  const open = () => scope.run(() => useAuth(createAuthClient({ request, storage })));
  t.after(() => {
    scope.stop();
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return { mailbox, network, storage, open };
}

const wrongCode = code => (code === '000000' ? '000001' : '000000');

test('App 与 Web 使用相同的注册逻辑', async () => {
  for (const file of ['auth/core.js', 'auth/useAuth.js', 'home.js']) {
    const [web, app] = await Promise.all(['../src/', '../../app/src/']
      .map(dir => readFile(new URL(dir + file, import.meta.url), 'utf8')));
    assert.equal(app, web, file + ' 内容不一致，请同步两处修改');
  }
});

test('邮箱规则与后端一致，验证码保留开头的 0', () => {
  for (const value of [' Student+Demo@Example.EDU ', 'x@y', 'a@@b.cn', 'x..y@a.com', 'a@-a.com', '',
    email + ',a@b.com', 'x'.repeat(65) + '@a.com', 'a@b.c1', 'a_b%c@mail.gxu.edu.cn']) {
    assert.equal(normalizeEmail(value), backendNormalize(value), value);
  }
  assert.equal(normalizeCode(' 012 345 '), '012345');
  for (const bad of ['12345', '1234567', '12345a', '', null]) assert.equal(normalizeCode(bad), null);
});

test('首次注册、恢复会话、退出', async t => {
  const { mailbox, storage, open } = await setup(t);
  const auth = open();
  await auth.restore();
  auth.switchMode('register');
  auth.password = auth.confirmPassword = password;
  assert.equal(auth.status, 'guest');

  auth.email = ' Student@Example.org ';
  assert.equal(await auth.sendCode(), true);
  assert.equal(auth.sentTo, email);
  assert.ok(auth.sendWait > 55 && auth.sendWait <= 60);
  assert.equal(await auth.sendCode(), false);
  assert.equal(mailbox.length, 1);

  auth.code = mailbox[0].code;
  assert.equal(await auth.submit(), true);
  assert.equal(auth.status, 'signedIn');
  assert.equal(auth.isNewUser, true);
  assert.equal(auth.user.email, email);

  assert.equal(auth.password, '');
  assert.equal(auth.confirmPassword, '');
  assert.equal(auth.code, '');
  assert.deepEqual(Object.keys(JSON.parse(storage.get())).sort(), ['expiresAt', 'token']);
  const reopened = open();
  await reopened.restore();
  assert.equal(reopened.status, 'signedIn');
  assert.equal(reopened.isNewUser, null);
  const daysLeft = (reopened.expiresAt - Date.now()) / 86400_000;
  assert.ok(daysLeft > 6.9 && daysLeft <= 7);
  assert.equal(reopened.expiresAt, auth.expiresAt);
  reopened.signOut();
  assert.equal(reopened.expiresAt, null);
  assert.equal(reopened.status, 'guest');
  assert.equal(storage.get(), null);
});

test('登录只提交邮箱和密码，不生成验证码，不创建新账号', async t => {
  const { mailbox, open, storage } = await setup(t);
  const auth = open();
  assert.equal(auth.mode, 'login');
  auth.email = email;
  auth.password = password;
  assert.equal(await auth.sendCode(), false);
  assert.equal(await auth.submit(), false);
  assert.match(auth.errors.form, /邮箱或密码错误/);
  assert.equal(auth.errors.code, '');
  assert.equal(mailbox.length, 0);
  assert.equal(storage.get(), null);
  auth.switchMode('register');
  assert.equal(auth.email, email);
  assert.equal(auth.password, '');
  auth.password = auth.confirmPassword = password;
  assert.equal(await auth.sendCode(), true);
  auth.code = mailbox[0].code;
  assert.equal(await auth.submit(), true);
  const id = auth.user.id;
  auth.signOut();
  assert.equal(auth.mode, 'login');
  auth.email = email;
  auth.password = 'wrong-password';
  assert.equal(await auth.submit(), false);
  assert.equal(auth.errors.code, '');
  assert.equal(storage.get(), null);
  auth.password = password;
  assert.equal(await auth.submit(), true);
  assert.equal(auth.user.id, id);
  assert.equal(auth.isNewUser, false);
  assert.equal(mailbox.length, 1);
  assert.equal(auth.password, '');
});

test('密码长度、二次确认和切换表单', async t => {
  const { open, network } = await setup(t);
  network.down = true;
  const auth = open();
  auth.email = email;
  assert.equal(await auth.submit(), false);
  assert.match(auth.errors.password, /请输入密码/);
  auth.switchMode('register');
  auth.code = '000123';
  auth.password = 'short';
  assert.equal(await auth.submit(), false);
  assert.match(auth.errors.password, /8 至 128/);
  auth.password = password;
  auth.confirmPassword = 'mismatch';
  assert.equal(await auth.submit(), false);
  assert.match(auth.errors.confirmPassword, /不一致/);
  assert.equal(auth.errors.form, '');
  auth.switchMode('login');
  assert.equal(auth.code, '');
  assert.equal(auth.password, '');
  assert.equal(auth.confirmPassword, '');
  assert.equal(auth.email, email);
  assert.equal(auth.errors.confirmPassword, '');
});

test('输入有误时不发请求，错误显示在对应字段', async t => {
  const { network, open } = await setup(t);
  network.down = true;
  const auth = registration(open);
  auth.email = 'student';
  await auth.submit();
  assert.match(auth.errors.email, /有效的邮箱/);
  assert.match(auth.errors.code, /6 位数字/);
  assert.equal(auth.errors.form, '');
  auth.email = email;
  assert.equal(auth.errors.email, '');
});

test('验证码错误后可改正，换邮箱后旧验证码清空', async t => {
  const { mailbox, open } = await setup(t);
  const auth = registration(open);
  auth.email = email;
  await auth.sendCode();
  const { code } = mailbox[0];
  auth.code = wrongCode(code);
  assert.equal(await auth.submit(), false);
  assert.match(auth.errors.code, /错误或已失效/);

  auth.code = code;
  auth.email = 'other@example.org';
  assert.equal(auth.code, '');
  assert.equal(auth.sentTo, '');
  assert.equal(auth.sendWait, 0);

  auth.email = email;
  assert.ok(auth.sendWait > 0);
  auth.code = code;
  assert.equal(await auth.submit(), true);
});

test('刷新页面后重复申请，按后端返回的剩余时间倒计时', async t => {
  const { open } = await setup(t);
  const first = registration(open);
  first.email = email;
  await first.sendCode();
  const second = registration(open);
  second.email = email;
  assert.equal(await second.sendCode(), false);
  assert.match(second.errors.form, /刚申请过/);
  assert.ok(second.sendWait > 0);
});

test('数据库暂时断开时不发邮件，恢复后可立即重试', async t => {
  const store = memoryStore();
  const reserve = store.reserve;
  store.reserve = async () => { throw Object.assign(new Error('private db details'), { code: 'ECONNREFUSED' }); };
  const { open, mailbox } = await setup(t, { store });
  const auth = registration(open);
  auth.email = email;
  assert.equal(await auth.sendCode(), false);
  assert.match(auth.errors.form, /账号服务|数据库/);
  assert.equal(auth.sendWait, 0);
  assert.equal(mailbox.length, 0);
  store.reserve = reserve;
  assert.equal(await auth.sendCode(), true);
  assert.equal(mailbox.length, 1);
});

test('邮件发送失败时提示并保留冷却', async t => {
  const { open } = await setup(t, { mailFails: true });
  const auth = registration(open);
  auth.email = email;
  assert.equal(await auth.sendCode(), false);
  assert.match(auth.errors.form, /没有发出去/);
  assert.equal(auth.sentTo, '');
  assert.ok(auth.sendWait > 0);
});

test('来源限流时，换邮箱也要等待', async t => {
  const { open } = await setup(t);
  const auth = registration(open);
  for (let i = 0; i <= 60; i++) {
    auth.email = 'user' + i + '@example.org';
    await auth.sendCode();
  }
  assert.match(auth.errors.form, /太频繁/);
  auth.email = email;
  assert.ok(auth.sendWait > 60);
  assert.equal(auth.submitWait, 0);
});

test('断网时保留会话，会话失效时清除', async t => {
  const { mailbox, network, storage, open } = await setup(t);
  const auth = registration(open);
  auth.email = email;
  await auth.sendCode();
  auth.code = mailbox[0].code;
  await auth.submit();

  network.down = true;
  await auth.restore();
  assert.equal(auth.status, 'offline');
  assert.notEqual(storage.get(), null);
  network.down = false;
  await auth.restore();
  assert.equal(auth.status, 'signedIn');

  storage.set(JSON.stringify({ token: 'a'.repeat(43), expiresAt: Date.now() + 1000 }));
  await auth.restore();
  assert.equal(auth.status, 'guest');
  assert.equal(storage.get(), null);
});
