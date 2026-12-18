import { randomBytes } from 'node:crypto';
import { VOICE_CASE, scoreCase } from '../knowledge/court-cases.mjs';
import { FINDING_VALUES } from '../knowledge/court.mjs';
import { LAW_INDEX } from '../knowledge/laws.mjs';
import { check, only, text } from './content.mjs';
import { transaction } from './store.mjs';

const builtIn = { data: VOICE_CASE, version: 0, published: true };
const decode = row => ({ data: JSON.parse(row.dossier), version: row.version, published: !!row.published });
const present = row => ({ id: row.data.id, title: row.data.title, cause: row.data.cause, summary: row.data.summary,
  published: row.published, version: row.version });
const ids = (value, options, min = 0) => Array.isArray(value) && value.length >= min &&
  value.length <= options.length && new Set(value).size === value.length && value.every(id => options.includes(id));

// 3D 场景和评议协议使用固定的角色、证据槽及问题编号。编辑时只接收模板中的字段。
export function validateDossier(input, id) {
  function field(sample, value, key) {
    if (['id', 'to', 'need', 'look', 'side', 'evidence', 'key'].includes(key)) {
      check(JSON.stringify(value) === JSON.stringify(sample));
      return sample;
    }
    if (['laws','related','core','basis','keys'].includes(key)) {
      check(Array.isArray(value) && value.length > 0 && value.length <= 20 && new Set(value).size === value.length);
      return value.map(v => {
        if (key === 'keys') return text(v, 32);
        check(typeof v === 'string' && Object.hasOwn(LAW_INDEX, v));
        return v;
      });
    }
    if (Array.isArray(sample)) {
      check(Array.isArray(value) && value.length === sample.length);
      return sample.map((item,i) => field(item, value[i], key));
    }
    if (typeof sample === 'object') {
      only(value, Object.keys(sample));
      return Object.fromEntries(Object.entries(sample).map(([k,v]) => [k, field(v, value[k], k)]));
    }
    if (typeof sample === 'boolean') { check(typeof value === 'boolean'); return value; }
    return text(value, ['title','name','cause','no'].includes(key) ? 80 : 600);
  }
  const data = field({ ...VOICE_CASE, id }, { ...input, id }, '');
  check(data.questions.every(q => q.text.length <= 80 && !/[\r\n]/.test(q.text)));
  check(data.evidence.every(e => FINDING_VALUES.includes(e.answer)));
  const v = data.verdict;
  check(v.liability.options.some(o => o.id === v.liability.answer));
  check([...v.core, ...v.related].every(law => v.laws.includes(law)) && !v.core.some(law => v.related.includes(law)));
  check(v.remedies.some(r => r.right) && data.advice.flaws.some(f => f.right));
  check(Buffer.byteLength(JSON.stringify(data)) <= 30000);
  return data;
}

export function checkPlay(c, play, final = true) {
  only(play, ['findings','asked','inspected', ...(final ? ['stance','flaws','liability','remedies','laws','reason','majority'] : [])]);
  const ev = c.evidence.map(e => e.id);
  only(play.findings, ev);
  check(Object.values(play.findings).every(a => FINDING_VALUES.includes(a)));
  check(ids(play.inspected, ev) && ids(play.asked, c.questions.filter(q => !q.need || play.inspected.includes(q.need)).map(q => q.id)));
  if (!final) return;
  const v = c.verdict;
  check(Object.keys(play.findings).length === ev.length && play.asked.length > 0);
  check(['adopt','revise','reject'].includes(play.stance) && v.liability.options.some(o => o.id === play.liability));
  check(ids(play.flaws, c.advice.flaws.map(f => f.id)) && (play.stance !== 'adopt' || !play.flaws.length));
  check(ids(play.remedies, v.remedies.map(r => r.id), play.liability === 'none' ? 0 : 1) && ids(play.laws, v.laws, 1));
  check(play.liability !== 'none' || !play.remedies.length);
  check(typeof play.reason === 'string' && play.reason.length <= 300);
  check([null,undefined,'plaintiff','defendant','unsure'].includes(play.majority));
  return scoreCase(c, play);
}

export function courtLibrary(pool, now) {
  async function get(id, admin = false, db = pool) {
    check(typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id), 'NOT_FOUND', 404);
    const [[row]] = await db.query('SELECT * FROM court_cases WHERE id=?', [id]);
    const item = row ? decode(row) : id === VOICE_CASE.id ? builtIn : null;
    check(item && (admin || item.published), 'NOT_FOUND', 404);
    return item;
  }
  return {
    get,
    async list(admin = false) {
      const [rows] = await pool.query('SELECT * FROM court_cases ORDER BY updated_ms DESC,id');
      const items = rows.map(decode);
      if (!items.some(o => o.data.id === VOICE_CASE.id)) items.unshift(builtIn);
      return items.filter(o => admin || o.published).map(o => admin ? {
        ...present(o), evidence: o.data.evidence.map(({id, name}) => ({id, name})),
        verdict: { liability: { options: o.data.verdict.liability.options } },
      } : present(o));
    },
    save(id, body, actor) {
      only(body, ['data','version','published']);
      const create = id === null;
      if (create) id = 'case-' + randomBytes(8).toString('hex');
      return transaction(pool, async db => {
        // 串行化内置案卷的首次写入及后续版本检查。
        await db.query('SELECT id FROM content_settings WHERE id=1 FOR UPDATE');
        const old = create ? null : await get(id, true, db);
        check(create || body.version === old.version, 'STALE_VERSION', 409);
        const published = body.published === undefined ? old?.published ?? false : body.published;
        check(typeof published === 'boolean' && (body.data !== undefined || (!create && body.published !== undefined)));
        const data = body.data === undefined ? old.data : validateDossier(body.data, id);
        const version = (old?.version || 0) + 1;
        const values = [JSON.stringify(data), Number(published), version, now(), String(actor), id];
        if (old?.version) await db.query('UPDATE court_cases SET dossier=?,published=?,version=?,updated_ms=?,editor=? WHERE id=?', values);
        else await db.query('INSERT INTO court_cases (dossier,published,version,updated_ms,editor,id) VALUES (?,?,?,?,?,?)', values);
        return { data, version, published };
      });
    },
    async remember(user, attempt, c, play, score) {
      check(typeof attempt === 'string' && /^[a-z0-9-]{16,40}$/i.test(attempt));
      const report = { title: c.title, score, decision: c.verdict.liability.options.find(o => o.id === play.liability).text };
      try {
        await pool.query('INSERT INTO court_history (user_id,attempt_id,case_id,report,created_ms) VALUES (?,?,?,?,?)',
          [String(user.id), attempt, c.id, JSON.stringify(report), now()]);
      } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY' && error.errcode !== 1555) throw error;
      }
    },
    async history(user) {
      const [rows] = await pool.query('SELECT * FROM court_history WHERE user_id=? ORDER BY created_ms DESC LIMIT 30', [String(user.id)]);
      return rows.map(r => ({ id: r.attempt_id, caseId: r.case_id, time: Number(r.created_ms), ...JSON.parse(r.report) }));
    },
  };
}
