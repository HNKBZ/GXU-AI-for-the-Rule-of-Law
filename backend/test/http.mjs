import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.mjs';

export async function startApi(t, store, sendMail, options = {}) {
  const app = createApp({ store, sendMail, secret: randomBytes(32), ...options });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/auth/';
  async function request(path, init) {
    const res = await fetch(base + path, init);
    return { status: res.status, headers: res.headers, body: await res.json() };
  }
  function post(path, data) {
    return request(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  }
  return {
    request,
    send: email => post('send-code', { email }),
    register: (email, code, password) => post('register', { email, code, password }),
    login: (email, password) => post('login', { email, password }),
    me: token => request('me', { headers: { authorization: 'Bearer ' + token } }),
  };
}
