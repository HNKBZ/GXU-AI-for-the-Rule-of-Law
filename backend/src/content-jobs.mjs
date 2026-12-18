import { randomUUID } from 'node:crypto';
import { beijingDay, beijingHour, check, ContentError, MODULES, validateItem } from './content.mjs';
import { catalog, getItem, insertDraft, locked, revise, rows } from './content-store.mjs';

function job(row) {
  return {
    id: row.id, module: row.module, kind: row.kind, state: row.state, day: row.run_day,
    actor: row.actor, itemId: row.item_id, added: row.added, error: row.error_code,
    createdAt: Number(row.created_ms), startedAt: Number(row.started_ms) || null,
    finishedAt: Number(row.finished_ms) || null,
  };
}

async function load(db, id) {
  const [row] = await rows(db, 'SELECT * FROM content_jobs WHERE id=?', [id]);
  check(row, 'NOT_FOUND', 404);
  return row;
}

async function enqueue(db, time, module, kind, actor = null, item = null) {
  const id = randomUUID();
  const day = beijingDay(time);
  await db.query('INSERT INTO content_jobs ' +
    '(id,module,kind,run_day,auto_day,state,created_ms,actor,item_id,item_version) ' +
    "VALUES (?,?,?,?,?,'queued',?,?,?,?)", [id, module, kind, day, kind === 'auto' ? day : null,
    time, actor, item?.id ?? null, item?.version ?? null]);
  return job(await load(db, id));
}

function allowed(config, row) {
  return config.aiEnabled && (row.kind !== 'auto' || config.modules[row.module].autoEnabled) &&
    (row.kind !== 'explain' || config.explainEnabled);
}

async function finish(db, row, time, error = null, added = 0) {
  await db.query("UPDATE content_jobs SET state=?,finished_ms=?,error_code=?,added=? WHERE id=? AND state IN ('running','queued')",
    [error ? 'failed' : 'succeeded', time, error, added, row.id]);
}

// 以北京时间划分任务日。调度、领取、写入各用一个短事务，等待千问期间释放连接和锁。
export function contentJobs({ pool, generate, runtime, now = Date.now }) {
  let timer, running, pending = false, stopped = false;
  const shutdown = new AbortController();
  const client = db => runtime ? runtime.current(db) : { generate, search: true };
  const needsSearch = (module, item) => module !== 'quiz' && !item;

  async function schedule() {
    if (!generate && !runtime) return;
    return locked(pool, async (db, config) => {
      const time = now();
      const day = beijingDay(time);
      await db.query("UPDATE content_jobs SET state='failed',finished_ms=?,error_code='INTERRUPTED' " +
        "WHERE (state='running' AND started_ms<?) OR (state='queued' AND run_day<>?)", [time, time - 180000, day]);
      if (!config.aiEnabled) return;
      const service = await client(db);
      if (!service.generate) return;
      const due = MODULES.filter(name => {
        if (!service.search && needsSearch(name)) return false;
        const mod = config.modules[name];
        return mod.autoEnabled && (mod.activatedOn === day || beijingHour(time) >= config.updateHour);
      });
      if (!due.length) return;
      const today = await rows(db, 'SELECT module,kind FROM content_jobs WHERE run_day=?', [day]);
      let remaining = config.dailyLimit - today.length;
      for (const name of due) {
        if (remaining <= 0) break;
        if (today.some(r => r.module === name && r.kind !== 'explain')) continue;
        await enqueue(db, time, name, 'auto');
        remaining--;
      }
    });
  }

  async function manual({ module, itemId, version }, actor) {
    const result = await locked(pool, async (db, config) => {
      check(config.aiEnabled, 'AI_DISABLED', 403);
      const service = await client(db);
      check(service.generate, 'AI_NOT_CONFIGURED', 503);
      const time = now();
      let item;
      if (itemId) {
        check(config.explainEnabled, 'AI_DISABLED', 403);
        item = await getItem(db, itemId);
        check(item.version === version, 'STALE_VERSION', 409);
        check(item.module !== 'quiz' && item.status !== 'archived', 'INVALID_STATE', 409);
        module = item.module;
      }
      check(MODULES.includes(module), 'UNKNOWN_MODULE', 404);
      check(service.search || !needsSearch(module, item), 'SEARCH_UNSUPPORTED', 409);
      const [count] = await rows(db, 'SELECT COUNT(*) AS total FROM content_jobs WHERE run_day=?', [beijingDay(time)]);
      check(Number(count.total) < config.dailyLimit, 'AI_DAILY_LIMIT', 429);
      const [recent] = await rows(db, 'SELECT id FROM content_jobs WHERE module=? AND ' +
        "(state IN ('queued','running') OR created_ms>?) LIMIT 1", [module, time - 60000]);
      check(!recent, 'REFRESH_BUSY', 409);
      return enqueue(db, time, module, item ? 'explain' : 'manual', actor, item);
    });
    wake();
    return result;
  }

  async function claim() {
    return locked(pool, async (db, config) => {
      const [row] = await rows(db, "SELECT * FROM content_jobs WHERE state='queued' ORDER BY created_ms,id LIMIT 1");
      if (!row) return null;
      const time = now();
      try {
        check(row.run_day === beijingDay(time), 'INTERRUPTED');
        check(allowed(config, row), 'AI_DISABLED');
        const service = await client(db);
        check(service.generate, 'AI_NOT_CONFIGURED');
        check(service.search || !needsSearch(row.module, row.item_id), 'SEARCH_UNSUPPORTED');
        const item = row.item_id ? await getItem(db, row.item_id) : null;
        if (item) check(item.version === row.item_version, 'STALE_VERSION');
        const laws = row.module === 'quiz' ? await catalog(db, config) : [];
        await db.query("UPDATE content_jobs SET state='running',started_ms=? WHERE id=?", [time, row.id]);
        return { row, run: service.generate, context: { day: row.run_day, module: row.module, item, laws, explainEnabled: config.explainEnabled } };
      } catch (error) {
        if (!(error instanceof ContentError)) throw error;
        await finish(db, row, time, error.code);
        return { skipped: true };
      }
    });
  }

  async function save(row, candidates) {
    return locked(pool, async (db, config) => {
      const time = now();
      if ((await load(db, row.id)).state !== 'running') return;
      check(allowed(config, row), 'AI_DISABLED');
      const item = row.item_id ? await getItem(db, row.item_id) : null;
      if (item) check(item.version === row.item_version, 'STALE_VERSION');
      const ids = new Set((await catalog(db, config)).map(l => l.id));
      const changes = { time, actor: row.actor, jobId: row.id };
      let valid = 0, added = 0;
      for (const candidate of candidates.slice(0, item ? 1 : 5)) {
        let data;
        try {
          data = validateItem(row.module, candidate, beijingDay(time), ids);
        } catch (error) {
          if (error instanceof ContentError) continue;
          throw error;
        }
        valid++;
        if (item) {
          await revise(db, item, data, changes);
          added++;
        } else if (await insertDraft(db, row.module, data, changes)) added++;
      }
      check(valid, 'AI_INVALID_ANSWER');
      await finish(db, row, time, null, added);
    });
  }

  async function drain() {
    while ((generate || runtime) && !stopped) {
      const work = await claim();
      if (!work) return;
      if (work.skipped) continue;
      const { row, context } = work;
      const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(120000)]);
      try {
        const candidates = await work.run(context, signal);
        signal.throwIfAborted();
        await save(row, candidates);
      } catch (error) {
        const code = stopped ? 'INTERRUPTED' : signal.aborted ? 'AI_TIMEOUT' :
          error instanceof ContentError ? error.code : 'AI_UNAVAILABLE';
        await locked(pool, db => finish(db, row, now(), code));
      }
    }
  }

  // 在轮询即将结束时到达的新任务也会唤起下一轮。多实例通过数据库锁领取。
  function wake() {
    if (stopped || (!generate && !runtime)) return;
    pending = true;
    running ??= (async () => {
      while (pending && !stopped) {
        pending = false;
        await schedule();
        await drain();
      }
    })().catch(() => console.error('采集队列暂时不可用')).finally(() => { running = null; });
    return running;
  }

  return {
    configured: !!generate, manual, wake, schedule, drain,
    start() {
      if ((!generate && !runtime) || timer) return;
      timer = setInterval(wake, 60000);
      timer.unref();
      wake();
    },
    async stop() {
      stopped = true;
      clearInterval(timer);
      shutdown.abort();
      await running;
    },
    async get(id) { return job(await load(pool, id)); },
    async list({ module, limit, offset }) {
      check(!module || MODULES.includes(module));
      const where = module ? ' WHERE module=?' : '';
      const args = module ? [module] : [];
      const [count] = await rows(pool, 'SELECT COUNT(*) AS total FROM content_jobs' + where, args);
      const list = await rows(pool, 'SELECT * FROM content_jobs' + where +
        ' ORDER BY created_ms DESC,id DESC LIMIT ? OFFSET ?', [...args, limit, offset]);
      return { total: Number(count.total), items: list.map(job) };
    },
  };
}
