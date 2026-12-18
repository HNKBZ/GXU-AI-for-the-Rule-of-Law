// 与 mysqlPortalStore 行为一致的内存版本，供模拟后端和测试使用。重启后数据清空。
import { OPINION_SIDES } from '../knowledge/court.mjs';
import { REASON_LIST } from '../src/court.mjs';
import { memoryRoomStore } from './memory-room-store.mjs';
import { COUNTER_KINDS, PLEDGE_LIST } from '../src/portal.mjs';

export function memoryPortalStore(now = Date.now) {
  const counters = Object.fromEntries(COUNTER_KINDS.map(kind => [kind, 0]));
  const pledges = [];
  const progress = new Map();
  const opinions = [];
  return {
    rooms: memoryRoomStore(now),
    async summary() {
      return {
        counters: { ...counters, pledges: pledges.length },
        pledges: pledges.slice(-PLEDGE_LIST).reverse(),
      };
    },
    async bump(kind) {
      counters[kind]++;
      return { ...counters };
    },
    async pledge(name) {
      pledges.push({ name, time: now() });
    },
    async opinions(caseId) {
      const result = { total: 0, sides: Object.fromEntries(OPINION_SIDES.map(side => [side, 0])), evidence: {}, reasons: [] };
      for (const o of opinions.filter(item => item.caseId === caseId)) {
        result.total++;
        result.sides[o.side]++;
        result.evidence[o.evidence] = (result.evidence[o.evidence] || 0) + 1;
      }
      result.reasons = opinions.filter(o => o.caseId === caseId && o.status === 'approved').slice(-REASON_LIST).reverse()
        .map(o => ({ side: o.side, evidence: o.evidence, text: o.reason, time: o.time }));
      return result;
    },
    async addOpinion(opinion) {
      opinions.push({ ...opinion, id: String(opinions.length + 1), time: now() });
    },
    async listOpinions({ status, limit, offset }) {
      const items = opinions.filter(o => o.status === status).reverse();
      return { total: items.length, items: structuredClone(items.slice(offset, offset + limit)) };
    },
    async reviewOpinion(id, status) {
      const found = opinions.find(o => o.id === id && o.status !== 'none');
      if (found) found.status = status;
      return Boolean(found);
    },
    async progress(userId) {
      return structuredClone(progress.get(String(userId)) || {});
    },
    async updateProgress(userId, update) {
      const actions = update(structuredClone(progress.get(String(userId)) || {}));
      progress.set(String(userId), actions);
      return structuredClone(actions);
    },
  };
}
