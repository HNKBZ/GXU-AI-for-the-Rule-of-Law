import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { hashPassword, verifyPassword } from './password.mjs';

export const CODE_SECONDS = 300;
export const RESEND_SECONDS = 60;
export const SESSION_SECONDS = 7 * 24 * 3600;
const MAX_ATTEMPTS = 5;
const CONNECTION_ERRORS = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'ENETUNREACH',
  'EHOSTUNREACH', 'ENOTFOUND', 'EAI_AGAIN', 'PROTOCOL_CONNECTION_LOST',
]);

export function databaseUnavailable(error) {
  return CONNECTION_ERRORS.has(error?.code);
}

export async function initSchema(pool) {
  const sql = await readFile(new URL('../sql/schema.sql', import.meta.url), 'utf8');
  for (const statement of sql.split(';')) {
    if (statement.trim()) await pool.query(statement);
  }
  // Existing passwordless users keep their email and id until they enroll once.
  const [columns] = await pool.query("SHOW COLUMNS FROM users LIKE 'password_hash'");
  if (!columns.length) {
    await pool.query('ALTER TABLE users ADD COLUMN password_hash VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL');
  }
}

async function transaction(pool, work) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await work(db);
    await db.commit();
    return result;
  } catch (error) {
    try { await db.rollback(); } catch { db.destroy(); }
    throw error;
  } finally {
    db.release();
  }
}

export function mysqlStore(pool, now = Date.now) {
  async function issueSession(db, tokenHash, id, email, isNewUser) {
    await db.execute(
      'INSERT INTO auth_sessions (token_hash, user_id, expires_ms) VALUES (?, ?, ?)',
      [tokenHash, id, now() + SESSION_SECONDS * 1000]);
    return { user: { id: String(id), email }, isNewUser };
  }

  return {
    // Reserve the send before contacting SMTP. Never hold a DB lock while sending mail.
    reserve(email) {
      return transaction(pool, async db => {
        const id = randomBytes(16);
        await db.execute(
          'INSERT INTO auth_email_codes (email, request_id, sent_ms) VALUES (?, ?, 0) ' +
          'ON DUPLICATE KEY UPDATE email = ?', [email, id, email]);
        const [[row]] = await db.execute(
          'SELECT sent_ms FROM auth_email_codes WHERE email = ? FOR UPDATE', [email]);
        const time = now();
        const wait = Number(row.sent_ms) + RESEND_SECONDS * 1000 - time;
        if (Number(row.sent_ms) && wait > 0) return { retryAfter: Math.ceil(wait / 1000) };

        await db.execute(
          'UPDATE auth_email_codes SET request_id = ?, sent_ms = ?, code_mac = NULL, attempts_left = 0 WHERE email = ?',
          [id, time, email]);
        const [[registered]] = await db.execute(
          'SELECT id FROM users WHERE email = ? AND password_hash IS NOT NULL', [email]);
        return { id, registered: !!registered };
      });
    },

    async activate(email, id, mac) {
      // A late SMTP response must never replace a newer code.
      const [result] = await pool.execute(
        'UPDATE auth_email_codes SET code_mac = ?, attempts_left = ? WHERE email = ? AND request_id = ?',
        [mac, MAX_ATTEMPTS, email, id]);
      return result.affectedRows === 1;
    },

    redeem(email, makeMac, tokenHash, password) {
      return transaction(pool, async db => {
        const [[row]] = await db.execute(
          'SELECT request_id, sent_ms, attempts_left, code_mac FROM auth_email_codes WHERE email = ? FOR UPDATE',
          [email]);
        const time = now();
        if (!row?.code_mac || !row.attempts_left || time >= Number(row.sent_ms) + CODE_SECONDS * 1000) return null;

        if (!timingSafeEqual(row.code_mac, makeMac(row.request_id))) {
          // Return normally so the failed attempt is committed even on a 401 response.
          await db.execute(
            'UPDATE auth_email_codes SET attempts_left = attempts_left - 1 WHERE email = ?', [email]);
          return null;
        }

        await db.execute(
          'UPDATE auth_email_codes SET attempts_left = 0, code_mac = NULL WHERE email = ?', [email]);
        const [[user]] = await db.execute('SELECT id, password_hash FROM users WHERE email = ?', [email]);
        if (user?.password_hash != null) return null;
        const hash = await hashPassword(password);
        if (user) {
          // Only an unclaimed legacy account can set a password via registration.
          const [updated] = await db.execute(
            'UPDATE users SET password_hash = ? WHERE id = ? AND password_hash IS NULL', [hash, user.id]);
          if (!updated.affectedRows) return null;
          await db.execute('DELETE FROM auth_sessions WHERE user_id = ?', [user.id]);
          return issueSession(db, tokenHash, user.id, email, false);
        }
        const [created] = await db.execute(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)', [email, hash]);
        return issueSession(db, tokenHash, created.insertId, email, true);
      });
    },

    async login(email, password, tokenHash) {
      const [[user]] = await pool.execute('SELECT id, password_hash FROM users WHERE email = ?', [email]);
      if (!await verifyPassword(password, user?.password_hash)) return null;
      return issueSession(pool, tokenHash, user.id, email, false);
    },

    async session(tokenHash) {
      const [[user]] = await pool.execute(
        'SELECT u.id, u.email FROM auth_sessions s JOIN users u ON u.id = s.user_id ' +
        'WHERE s.token_hash = ? AND s.expires_ms > ? AND u.password_hash IS NOT NULL', [tokenHash, now()]);
      return user;
    },

    async cleanup() {
      const time = now();
      await pool.execute('DELETE FROM auth_email_codes WHERE sent_ms <= ?', [time - CODE_SECONDS * 1000]);
      await pool.execute('DELETE FROM auth_sessions WHERE expires_ms <= ?', [time]);
    },
  };
}
