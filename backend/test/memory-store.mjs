// 与 mysqlStore 行为一致的内存版本，供前端联调和测试使用。重启后数据清空。
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { hashPassword, verifyPassword } from '../src/password.mjs';
import { CODE_SECONDS, RESEND_SECONDS, SESSION_SECONDS } from '../src/store.mjs';

export function memoryStore(now = Date.now) {
  const codes = new Map();
  const users = new Map();
  const sessions = new Map();
  function issueSession(account, tokenHash, isNewUser) {
    const user = { id: account.id, email: account.email };
    sessions.set(tokenHash.toString('hex'), { user, expiresAt: now() + SESSION_SECONDS * 1000 });
    return { user, isNewUser };
  }
  return {
    async reserve(email) {
      const wait = (codes.get(email)?.sentAt ?? -Infinity) + RESEND_SECONDS * 1000 - now();
      if (wait > 0) return { retryAfter: Math.ceil(wait / 1000) };
      const id = randomBytes(16);
      codes.set(email, { id, sentAt: now(), mac: null, attempts: 0 });
      return { id, registered: users.has(email) };
    },
    async activate(email, id, mac) {
      const row = codes.get(email);
      if (!row?.id.equals(id)) return false;
      Object.assign(row, { mac, attempts: 5 });
      return true;
    },
    async redeem(email, makeMac, tokenHash, password) {
      const row = codes.get(email);
      if (!row?.mac || !row.attempts || now() >= row.sentAt + CODE_SECONDS * 1000) return null;
      if (!timingSafeEqual(row.mac, makeMac(row.id))) {
        row.attempts--;
        return null;
      }
      row.mac = null;
      if (users.has(email)) return null;
      const hash = await hashPassword(password);
      const user = { id: String(users.size + 1), email, hash };
      users.set(email, user);
      return issueSession(user, tokenHash, true);
    },
    async login(email, password, tokenHash) {
      const user = users.get(email);
      if (!await verifyPassword(password, user?.hash)) return null;
      return issueSession(user, tokenHash, false);
    },
    async session(tokenHash) {
      const session = sessions.get(tokenHash.toString('hex'));
      return session && session.expiresAt > now() ? session.user : undefined;
    },
  };
}
