// Run against a disposable local MySQL only. Never read the application's .env.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { createMailer, openDatabase } from '../src/config.mjs';
import { initSchema, mysqlStore, SESSION_SECONDS } from '../src/store.mjs';
import { startApi } from './http.mjs';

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
  const api = await startApi(t, store, send);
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

  now += SESSION_SECONDS * 1000;
  assert.equal((await api.me(first.token)).status, 401);
  await store.cleanup();
  for (const table of ['auth_email_codes', 'auth_sessions', 'users']) {
    const [rows] = await pool.query('SELECT * FROM ' + table);
    assert.equal(rows.length, table === 'users' ? 2 : 0);
  }
});
