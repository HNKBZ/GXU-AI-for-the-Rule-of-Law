// 多人模拟法庭的 MySQL 存储，表结构见 sql/schema.sql（court_rooms、court_room_members、court_room_ballots）。
export function mysqlRoomStore(pool, now = Date.now) {
  const toBallot = row => ({
    no: row.no, kind: row.kind, target: row.target, value: row.choice, evidence: row.evidence,
    reason: row.reason, shown: Boolean(row.shown), time: Number(row.updated_ms),
  });
  const ballotsOf = async id => {
    const [rows] = await pool.execute(
      'SELECT no, kind, target, choice, evidence, reason, shown, updated_ms FROM court_room_ballots WHERE room_id = ? ORDER BY updated_ms, no', [id]);
    return rows.map(toBallot);
  };

  return {
    // 房间码已被使用时返回 null
    async createRoom({ code, caseId, hostDigest, view, vote }) {
      const time = now();
      try {
        const [result] = await pool.execute(
          'INSERT INTO court_rooms (code, active_code, case_id, host_digest, view_json, vote_json, created_ms, updated_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [code, code, caseId, hostDigest, JSON.stringify(view), JSON.stringify(vote), time, time]);
        return String(result.insertId);
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return null;
        throw error;
      }
    },

    async loadRoom(code) {
      const [[row]] = await pool.execute(
        'SELECT id, code, case_id, host_digest, view_json, vote_json, result_json, created_ms FROM court_rooms WHERE active_code = ?', [code]);
      if (!row) return null;
      const id = String(row.id);
      const [members] = await pool.execute('SELECT no, token_digest FROM court_room_members WHERE room_id = ?', [id]);
      const ballots = await ballotsOf(id);
      return {
        id, code: row.code, caseId: row.case_id, hostDigest: row.host_digest,
        view: JSON.parse(row.view_json), vote: JSON.parse(row.vote_json), result: row.result_json ? JSON.parse(row.result_json) : null,
        status: 'active', createdMs: Number(row.created_ms),
        members: new Map(members.map(m => [m.token_digest, m.no])),
        ballots: new Map(ballots.map(b => [b.no + ':' + b.kind + ':' + b.target, b])),
      };
    },

    async saveRoom(id, { view, vote, result, status }) {
      const time = now();
      const ended = status === 'ended';
      await pool.execute(
        'UPDATE court_rooms SET view_json = ?, vote_json = ?, result_json = ?, updated_ms = ?' +
        (ended ? ', active_code = NULL, ended_ms = ?' : '') + ' WHERE id = ?',
        [JSON.stringify(view), JSON.stringify(vote), result ? JSON.stringify(result) : null, time, ...(ended ? [time] : []), id]);
    },

    async addMember(id, no, tokenDigest) {
      await pool.execute('INSERT INTO court_room_members (room_id, no, token_digest, joined_ms) VALUES (?, ?, ?, ?)', [id, no, tokenDigest, now()]);
    },

    async saveBallot(id, { no, kind, target, value, evidence, reason, shown }) {
      await pool.execute(
        'INSERT INTO court_room_ballots (room_id, no, kind, target, choice, evidence, reason, shown, updated_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE choice = VALUES(choice), evidence = VALUES(evidence), reason = VALUES(reason), shown = VALUES(shown), updated_ms = VALUES(updated_ms)',
        [id, no, kind, target, value, evidence, reason, shown ? 1 : 0, now()]);
    },

    async endIdleRooms(before) {
      await pool.execute('UPDATE court_rooms SET active_code = NULL, ended_ms = updated_ms WHERE ended_ms IS NULL AND updated_ms < ?', [before]);
    },

    async listRooms({ limit, offset }) {
      const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM court_rooms');
      const [rows] = await pool.query(
        'SELECT r.id, r.code, r.case_id, r.result_json, r.created_ms, r.ended_ms, ' +
        '(SELECT COUNT(*) FROM court_room_members m WHERE m.room_id = r.id) AS members, ' +
        "(SELECT COUNT(*) FROM court_room_ballots b WHERE b.room_id = r.id AND b.kind = 'verdict') AS votes " +
        'FROM court_rooms r ORDER BY r.id DESC LIMIT ? OFFSET ?', [limit, offset]);
      return {
        total: Number(total),
        items: rows.map(row => ({
          id: String(row.id), code: row.code, caseId: row.case_id, members: Number(row.members), votes: Number(row.votes),
          result: row.result_json ? JSON.parse(row.result_json) : null, createdMs: Number(row.created_ms), endedMs: row.ended_ms === null ? null : Number(row.ended_ms),
        })),
      };
    },

    async getRoom(id) {
      const [[row]] = await pool.execute(
        'SELECT id, code, case_id, view_json, result_json, created_ms, ended_ms FROM court_rooms WHERE id = ?', [id]);
      if (!row) return null;
      const [members] = await pool.execute('SELECT no, joined_ms FROM court_room_members WHERE room_id = ? ORDER BY no', [id]);
      return {
        id: String(row.id), code: row.code, caseId: row.case_id, view: JSON.parse(row.view_json),
        result: row.result_json ? JSON.parse(row.result_json) : null, createdMs: Number(row.created_ms),
        endedMs: row.ended_ms === null ? null : Number(row.ended_ms),
        members: members.map(m => ({ no: m.no, joinedMs: Number(m.joined_ms) })), ballots: await ballotsOf(id),
      };
    },
  };
}
