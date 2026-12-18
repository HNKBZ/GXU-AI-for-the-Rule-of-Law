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
  const [status] = await pool.query("SHOW COLUMNS FROM users LIKE 'disabled'");
  if (!status.length) await pool.query('ALTER TABLE users ADD COLUMN disabled TINYINT UNSIGNED NOT NULL DEFAULT 0');
  const [role] = await pool.query("SHOW COLUMNS FROM users LIKE 'is_admin'");
  if (!role.length) await pool.query('ALTER TABLE users ADD COLUMN is_admin TINYINT UNSIGNED NOT NULL DEFAULT 0');
  const [created] = await pool.query("SHOW COLUMNS FROM users LIKE 'created_at'");
  if (!created.length) {
    await pool.query('ALTER TABLE users ADD COLUMN created_at DATETIME(3) NULL DEFAULT NULL');
    await pool.query('ALTER TABLE users MODIFY created_at DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3)');
  }
}

export async function transaction(pool, work) {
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
        const [[user]] = await db.execute('SELECT id, password_hash, disabled FROM users WHERE email = ? FOR UPDATE', [email]);
        if (user?.password_hash != null || user?.disabled) return null;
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
      const [[user]] = await pool.execute('SELECT id, password_hash FROM users WHERE email = ? AND disabled = 0', [email]);
      if (!await verifyPassword(password, user?.password_hash)) return null;
      return transaction(pool, async db => {
        const [[current]] = await db.execute('SELECT disabled FROM users WHERE id = ? FOR UPDATE', [user.id]);
        if (!current || current.disabled) return null;
        return issueSession(db, tokenHash, user.id, email, false);
      });
    },

    async session(tokenHash) {
      const [[user]] = await pool.execute(
        'SELECT u.id, u.email, u.is_admin FROM auth_sessions s JOIN users u ON u.id = s.user_id ' +
        'WHERE s.token_hash = ? AND s.expires_ms > ? AND u.password_hash IS NOT NULL AND u.disabled = 0', [tokenHash, now()]);
      if (user) return { id: String(user.id), email: user.email, isAdmin: user.is_admin === 1 };
    },

    async listUsers({ offset, limit, email }) {
      const where = email ? ' WHERE email = ?' : '';
      const args = email ? [email] : [];
      const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM users' + where, args);
      const [rows] = await pool.query('SELECT id,email,created_at,disabled,is_admin FROM users' + where +
        ' ORDER BY id DESC LIMIT ? OFFSET ?', [...args, limit, offset]);
      return { total: Number(total), items: rows.map(row => ({
        id: String(row.id), email: row.email, createdAt: row.created_at, disabled: !!row.disabled,
        isAdmin: row.is_admin === 1,
      })) };
    },

    // 禁用与撤销会话原子执行，重新启用也不会复活旧令牌。
    manageUser(id, disabled, protectedEmail) {
      return transaction(pool, async db => {
        const [[user]] = await db.execute('SELECT email,disabled,is_admin FROM users WHERE id = ? FOR UPDATE', [id]);
        if (!user) return null;
        if (user.is_admin === 1 || protectedEmail(user.email)) return { protected: true };
        if (disabled !== undefined) await db.execute('UPDATE users SET disabled = ? WHERE id = ?', [Number(disabled), id]);
        if (disabled !== false) await db.execute('DELETE FROM auth_sessions WHERE user_id = ?', [id]);
        return { id, disabled: disabled ?? !!user.disabled };
      });
    },

    async cleanup() {
      const time = now();
      await pool.execute('DELETE FROM auth_email_codes WHERE sent_ms <= ?', [time - CODE_SECONDS * 1000]);
      await pool.execute('DELETE FROM auth_sessions WHERE expires_ms <= ?', [time]);
    },
  };
}
