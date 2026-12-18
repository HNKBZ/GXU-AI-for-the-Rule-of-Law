// 门户数据的 MySQL 存储，表结构见 sql/schema.sql（portal_counters、portal_pledges、user_progress、court_opinions）。
import { OPINION_SIDES } from '../knowledge/court.mjs';
import { REASON_LIST } from './court.mjs';
import { mysqlRoomStore } from './court-room-store.mjs';
import { cleanActions, COUNTER_KINDS, PLEDGE_LIST } from './portal.mjs';

function parseActions(text) {
  try { return cleanActions(JSON.parse(text)) || {}; } catch { return {}; }
}

export function mysqlPortalStore(pool, now = Date.now) {
  async function counters() {
    const [rows] = await pool.query('SELECT name, value FROM portal_counters');
    const result = Object.fromEntries(COUNTER_KINDS.map(kind => [kind, 0]));
    for (const row of rows) if (COUNTER_KINDS.includes(row.name)) result[row.name] = Number(row.value);
    return result;
  }

  return {
    async summary() {
      const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM portal_pledges');
      const [rows] = await pool.query(
        'SELECT name, created_ms FROM portal_pledges ORDER BY id DESC LIMIT ' + PLEDGE_LIST);
      return {
        counters: { ...await counters(), pledges: Number(total) },
        pledges: rows.map(row => ({ name: row.name, time: Number(row.created_ms) })),
      };
    },

    async bump(kind) {
      await pool.execute(
        'INSERT INTO portal_counters (name, value) VALUES (?, 1) ON DUPLICATE KEY UPDATE value = value + 1', [kind]);
      return counters();
    },

    async pledge(name) {
      await pool.execute('INSERT INTO portal_pledges (name, created_ms) VALUES (?, ?)', [name, now()]);
    },

    async opinions(caseId) {
      const [votes] = await pool.execute(
        'SELECT side, evidence, COUNT(*) AS total FROM court_opinions WHERE case_id = ? GROUP BY side, evidence', [caseId]);
      const [rows] = await pool.execute(
        "SELECT side, evidence, reason, created_ms FROM court_opinions WHERE case_id = ? AND status = 'approved' " +
        'ORDER BY id DESC LIMIT ' + REASON_LIST, [caseId]);
      const result = { total: 0, sides: Object.fromEntries(OPINION_SIDES.map(side => [side, 0])), evidence: {}, reasons: [] };
      for (const row of votes) {
        const n = Number(row.total);
        result.total += n;
        result.sides[row.side] += n;
        result.evidence[row.evidence] = (result.evidence[row.evidence] || 0) + n;
      }
      result.reasons = rows.map(row => ({ side: row.side, evidence: row.evidence, text: row.reason, time: Number(row.created_ms) }));
      return result;
    },

    async addOpinion({ caseId, side, evidence, reason, status }) {
      await pool.execute(
        'INSERT INTO court_opinions (case_id, side, evidence, reason, status, created_ms) VALUES (?, ?, ?, ?, ?, ?)',
        [caseId, side, evidence, reason, status, now()]);
    },

    async listOpinions({ status, limit, offset }) {
      const [[{ total }]] = await pool.execute('SELECT COUNT(*) AS total FROM court_opinions WHERE status = ?', [status]);
      const [rows] = await pool.query(
        'SELECT id, case_id, side, evidence, reason, status, created_ms FROM court_opinions WHERE status = ? ORDER BY id DESC LIMIT ? OFFSET ?',
        [status, limit, offset]);
      return {
        total: Number(total),
        items: rows.map(row => ({ id: String(row.id), caseId: row.case_id, side: row.side, evidence: row.evidence,
          reason: row.reason, status: row.status, time: Number(row.created_ms) })),
      };
    },

    // 只处理带理由的意见；返回是否找到
    async reviewOpinion(id, status) {
      const [result] = await pool.execute(
        "UPDATE court_opinions SET status = ? WHERE id = ? AND status <> 'none'", [status, id]);
      return result.affectedRows > 0;
    },

    async progress(userId) {
      const [[row]] = await pool.execute('SELECT actions_json FROM user_progress WHERE user_id = ?', [userId]);
      return row ? parseActions(row.actions_json) : {};
    },

    rooms: mysqlRoomStore(pool, now),

    async updateProgress(userId, update) {
      const db = await pool.getConnection();
      try {
        await db.beginTransaction();
        const [[row]] = await db.execute(
          'SELECT actions_json FROM user_progress WHERE user_id = ? FOR UPDATE', [userId]);
        const actions = update(row ? parseActions(row.actions_json) : {});
        await db.execute(
          'INSERT INTO user_progress (user_id, actions_json, updated_ms) VALUES (?, ?, ?) ' +
          'ON DUPLICATE KEY UPDATE actions_json = VALUES(actions_json), updated_ms = VALUES(updated_ms)',
          [userId, JSON.stringify(actions), now()]);
        await db.commit();
        return actions;
      } catch (error) {
        try { await db.rollback(); } catch { db.destroy(); }
        throw error;
      } finally {
        db.release();
      }
    },
  };
}
