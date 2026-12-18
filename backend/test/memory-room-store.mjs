// 与 mysqlRoomStore 行为一致的内存版本，供模拟后端和测试使用。重启后数据清空。
export function memoryRoomStore(now = Date.now) {
  const rooms = [];
  const byId = id => rooms.find(r => r.id === String(id));
  const copy = value => structuredClone(value);
  return {
    async createRoom({ code, caseId, hostDigest, view, vote }) {
      if (rooms.some(r => r.code === code && !r.endedMs)) return null;
      const time = now();
      const id = String(rooms.length + 1);
      rooms.push(copy({ id, code, caseId, hostDigest, view, vote, result: null, createdMs: time, updatedMs: time, endedMs: null, members: [], ballots: [] }));
      return id;
    },
    async loadRoom(code) {
      const r = rooms.find(room => room.code === code && !room.endedMs);
      return r ? {
        ...copy(r), status: 'active', members: new Map(r.members.map(m => [m.tokenDigest, m.no])),
        ballots: new Map(r.ballots.map(b => [b.no + ':' + b.kind + ':' + b.target, copy(b)])),
      } : null;
    },
    async saveRoom(id, { view, vote, result, status }) {
      Object.assign(byId(id), copy({ view, vote, result, updatedMs: now(), ...(status === 'ended' && { endedMs: now() }) }));
    },
    async addMember(id, no, tokenDigest) {
      byId(id).members.push({ no, tokenDigest, joinedMs: now() });
    },
    async saveBallot(id, ballot) {
      const room = byId(id);
      room.ballots = room.ballots.filter(b => b.no !== ballot.no || b.kind !== ballot.kind || b.target !== ballot.target);
      room.ballots.push({ ...copy(ballot), time: now() });
    },
    async endIdleRooms(before) {
      for (const r of rooms) if (!r.endedMs && r.updatedMs < before) r.endedMs = r.updatedMs;
    },
    async listRooms({ limit, offset }) {
      return {
        total: rooms.length,
        items: [...rooms].reverse().slice(offset, offset + limit).map(r => copy({
          id: r.id, code: r.code, caseId: r.caseId, members: r.members.length, votes: r.ballots.filter(b => b.kind === 'verdict').length,
          result: r.result, createdMs: r.createdMs, endedMs: r.endedMs,
        })),
      };
    },
    async getRoom(id) {
      const r = byId(id);
      if (!r) return null;
      const { id: rid, code, caseId, view, result, createdMs, endedMs, ballots } = copy(r);
      return { id: rid, code, caseId, view, result, createdMs, endedMs, ballots, members: r.members.map(({ no, joinedMs }) => ({ no, joinedMs })) };
    },
  };
}
