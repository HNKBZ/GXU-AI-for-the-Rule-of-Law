import { courtLibrary } from './court-library.mjs';
import { randomUUID } from 'node:crypto';
import { transaction } from './store.mjs';
import { beijingDay, changeSettings, check, identity, MODULES, NEWS_MODULES, publicLaws,
  settingsOf, snapshot, text, validateItem } from './content.mjs';

export async function rows(db, sql, args = []) {
  const [items] = await db.query(sql, args);
  return items;
}
export async function readSettings(db, lock = false) {
  const [row] = await rows(db, 'SELECT * FROM content_settings WHERE id=1' + (lock ? ' FOR UPDATE' : ''));
  check(row, 'CONTENT_NOT_INITIALIZED', 503);
  return settingsOf(row);
}

export function locked(pool, fn) {
  return transaction(pool, async db => fn(db, await readSettings(db, true)));
}

export async function publishedItems(db, module) {
  const limit = NEWS_MODULES.includes(module) ? ' LIMIT 100' : module === 'quiz' ? ' LIMIT 30' : '';
  return (await rows(db, 'SELECT published_json FROM content_items WHERE module=? AND published_ms IS NOT NULL ' +
    'ORDER BY published_ms DESC,id DESC' + limit, [module])).map(row => JSON.parse(row.published_json));
}

export async function catalog(db, settings) {
  return publicLaws(settings.modules.laws.source === 'published' ? await publishedItems(db, 'laws') : []);
}

function adminItem(row) {
  return {
    id: row.id, module: row.module, data: JSON.parse(row.data_json), version: Number(row.version),
    status: row.status, aiGenerated: !!row.ai_generated, jobId: row.job_id, editor: row.editor,
    reviewer: row.reviewer, note: row.review_note, createdAt: Number(row.created_ms),
    updatedAt: Number(row.updated_ms), reviewedAt: Number(row.reviewed_ms) || null,
    publishedAt: Number(row.published_ms) || null, published: JSON.parse(row.published_json),
  };
}
export async function getItem(db, id) {
  const [row] = await rows(db, 'SELECT * FROM content_items WHERE id=?', [id]);
  check(row, 'NOT_FOUND', 404);
  return adminItem(row);
}

export async function insertDraft(db, module, data, { actor = null, jobId = null, time }) {
  const hash = identity(module, data);
  const [existing] = await rows(db, 'SELECT * FROM content_items WHERE identity_hash=?', [hash]);
  if (existing) {
    // 同一条款有更新的正式来源时保留原 ID 和公开版，避免覆盖编辑中的草稿。
    if (jobId && module === 'laws' && existing.status === 'published') {
      const item = adminItem(existing);
      if (data.date > item.data.date && data.text !== item.data.text) {
        await revise(db, item, data, { actor, jobId, time });
        return item.id;
      }
    }
    return null;
  }
  const id = randomUUID();
  await db.query('INSERT INTO content_items ' +
    '(id,module,identity_hash,status,data_json,ai_generated,job_id,editor,created_ms,updated_ms) ' +
    "VALUES (?,?,?,'pending',?,?,?,?,?,?)", [id, module, hash, JSON.stringify(data), Number(!!jobId),
    jobId, actor, time, time]);
  return id;
}

export async function revise(db, item, data, { actor, time, jobId }) {
  const hash = identity(item.module, data);
  // 不允许在一篇已经发布的新闻上调换链接并继承原文的阅读量。
  if (item.published) check(identity(item.module, item.published) === hash, 'NEW_IDENTITY_REQUIRED', 409);
  const [conflict] = await rows(db, 'SELECT id FROM content_items WHERE identity_hash=? AND id<>?', [hash, item.id]);
  check(!conflict, 'DUPLICATE_CONTENT', 409);
  await db.query("UPDATE content_items SET identity_hash=?,status='pending',data_json=?,version=version+1," +
    'ai_generated=?,job_id=?,editor=?,updated_ms=?,reviewer=NULL,reviewed_ms=NULL,review_note=NULL WHERE id=?',
  [hash, JSON.stringify(data), Number(!!jobId || item.aiGenerated), jobId ?? item.jobId, actor, time, item.id]);
}

export function contentStore(pool, now = Date.now) {
  const settings = () => readSettings(pool);
  async function view() {
    const config = await settings();
    const active = MODULES.filter(name => config.modules[name].source === 'published');
    const all = (await Promise.all(active.map(name => publishedItems(pool, name)))).flat();
    const ids = all.filter(item => NEWS_MODULES.includes(item.module)).map(item => item.id);
    const views = await rows(pool, "SELECT news_id,views FROM news_views WHERE news_id LIKE 'n%'" +
      (ids.length ? ' OR news_id IN (' + ids.map(() => '?').join(',') + ')' : ''), ids);
    return snapshot(config, all, new Map(views.map(row => [row.news_id, Number(row.views)])), now());
  }
  async function checked(db, config, module, input) {
    const lawIds = new Set((await catalog(db, config)).map(item => item.id));
    return validateItem(module, input, beijingDay(now()), lawIds);
  }

  return {
    settings, view, court: courtLibrary(pool, now),
    async catalog() { return catalog(pool, await settings()); },
    updateSettings(patch, module, actor) {
      return locked(pool, async (db, current) => {
        const time = now();
        const updated = changeSettings(current, patch, module, beijingDay(time));
        await db.query('UPDATE content_settings SET config_json=?,version=version+1,updated_ms=?,editor=? WHERE id=1',
          [JSON.stringify(updated), time, actor]);
        return readSettings(db);
      });
    },
    async findNews(id) {
      const item = (await view()).news.find(news => news.id === id);
      check(item, 'NOT_FOUND', 404);
      return item;
    },
    async countView(id) {
      await this.findNews(id);
      await pool.query('INSERT INTO news_views (news_id,views) VALUES (?,1) ON DUPLICATE KEY UPDATE views=views+1', [id]);
      const [row] = await rows(pool, 'SELECT views FROM news_views WHERE news_id=?', [id]);
      return { id, views: Number(row.views) };
    },
    async overview() {
      const day = beijingDay(now());
      const [items, jobs, [views], [usage]] = await Promise.all([
        rows(pool, 'SELECT status,COUNT(*) AS total FROM content_items GROUP BY status'),
        rows(pool, 'SELECT state,COUNT(*) AS total FROM content_jobs WHERE run_day=? GROUP BY state', [day]),
        rows(pool, 'SELECT SUM(views) AS total FROM news_views'),
        rows(pool, 'SELECT assistant_count FROM content_usage WHERE day_key=?', [day]),
      ]);
      return { day, views: Number(views.total), assistantCount: Number(usage?.assistant_count ?? 0),
        content: Object.fromEntries(items.map(r => [r.status, Number(r.total)])),
        jobs: Object.fromEntries(jobs.map(r => [r.state, Number(r.total)])) };
    },
    // 只在参数和密钥校验后预扣一次服务请求。不给每次咨询单独建日志。
    reserveAssistant(task) {
      return locked(pool, async (db, config) => {
        check(config.aiEnabled && config[task + 'Enabled'], 'AI_DISABLED', 403);
        const day = beijingDay(now());
        const [usage] = await rows(db, 'SELECT assistant_count FROM content_usage WHERE day_key=?', [day]);
        check(Number(usage?.assistant_count ?? 0) < config.assistantDailyLimit, 'AI_DAILY_LIMIT', 429);
        if (usage) await db.query('UPDATE content_usage SET assistant_count=assistant_count+1 WHERE day_key=?', [day]);
        else await db.query('INSERT INTO content_usage (day_key,assistant_count) VALUES (?,1)', [day]);
      });
    },
    async items({ module, status, jobId, limit, offset }) {
      check(!module || MODULES.includes(module));
      check(!status || ['pending','published','rejected','archived'].includes(status));
      check(!jobId || (typeof jobId === 'string' && /^[a-f0-9-]{36}$/.test(jobId)));
      const where = ' WHERE 1=1' + (module ? ' AND module=?' : '') + (status ? ' AND status=?' : '') +
        (jobId ? ' AND job_id=?' : '');
      const args = [module, status, jobId].filter(Boolean);
      const [count] = await rows(pool, 'SELECT COUNT(*) AS total FROM content_items' + where, args);
      const list = await rows(pool, 'SELECT * FROM content_items' + where +
        ' ORDER BY updated_ms DESC,id DESC LIMIT ? OFFSET ?', [...args, limit, offset]);
      return { total: Number(count.total), items: list.map(adminItem) };
    },
    get: id => getItem(pool, id),
    create({ module, data }, actor) {
      return locked(pool, async (db, config) => {
        const value = await checked(db, config, module, data);
        const id = await insertDraft(db, module, value, { actor, time: now() });
        check(id, 'DUPLICATE_CONTENT', 409);
        return getItem(db, id);
      });
    },
    edit(id, { version, data }, actor) {
      check(data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length);
      return locked(pool, async (db, config) => {
        const item = await getItem(db, id);
        check(item.version === version, 'STALE_VERSION', 409);
        const value = await checked(db, config, item.module, { ...item.data, ...data });
        await revise(db, item, value, { actor, time: now() });
        return getItem(db, id);
      });
    },
    review(id, { action, version, note }, actor) {
      check(['approve', 'reject', 'unpublish'].includes(action));
      const message = text(note, 500, true);
      return locked(pool, async (db, config) => {
        const item = await getItem(db, id);
        check(item.version === version, 'STALE_VERSION', 409);
        check(action === 'unpublish' ? item.published : item.status === 'pending', 'INVALID_STATE', 409);
        const time = now();
        const state = { approve: 'published', reject: 'rejected', unpublish: 'archived' }[action];
        let published = item.published;
        if (action === 'approve') {
          const data = await checked(db, config, item.module, item.data);
          published = { ...data, id, module: item.module, aiGenerated: item.aiGenerated, publishedAt: time };
        } else if (action === 'unpublish') published = null;
        await db.query('UPDATE content_items SET status=?,version=version+1,review_note=?,reviewer=?,reviewed_ms=?,' +
          'updated_ms=?,published_json=?,published_ms=? WHERE id=?', [state, message, actor, time, time,
          published ? JSON.stringify(published) : null, published?.publishedAt ?? null, id]);
        return getItem(db, id);
      });
    },
  };
}
