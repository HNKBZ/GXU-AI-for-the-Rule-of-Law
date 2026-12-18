import express from 'express';
import { check, NEWS_MODULES, only } from './content.mjs';
import { OPINION_STATUS } from './court.mjs';

function page(query) {
  const { page = '1', pageSize = '20' } = query;
  check([page, pageSize].every(n => typeof n === 'string' && /^[1-9]\d{0,5}$/.test(n)));
  check(Number(pageSize) <= 100);
  return { limit: Number(pageSize), offset: (Number(page) - 1) * Number(pageSize) };
}

export function contentRoutes({ content, jobs, adminEmails, store, currentUser, limiter, ai, portal, runtime }) {
  const router = express.Router();
  const read = limiter(600);
  const admins = new Set((adminEmails || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
  const listed = email => admins.has(email.toLowerCase());
  const isAdmin = user => user.isAdmin === true || listed(user.email);
  async function capabilities() {
    if (!runtime) return { aiConfigured: jobs.configured, searchSupported: true };
    const current = await runtime.current();
    return { aiConfigured: !!current.ai, searchSupported: current.search };
  }

  router.get('/portal/content', read, async (_req, res) => {
    const view = await content.view();
    const service = runtime ? await runtime.current() : { ai };
    if (!service.ai) view.features = { consult: false, privacy: false, letter: false };
    if (service.ai && service.source) view.aiSource = service.source;
    res.json(view);
  });
  router.get('/news', read, async (req, res) => {
    const { category } = req.query;
    check(category === undefined || NEWS_MODULES.includes(category));
    const { news, sources, day } = await content.view();
    const items = category ? news.filter(item => item.category === category) : news;
    res.json({ items, total: items.length, day, sources });
  });
  router.get('/news/hot', read, async (_req, res) => {
    const { hot, day } = await content.view();
    res.json({ items: hot, day });
  });
  router.get('/news/:id', read, async (req, res) => {
    res.json({ item: await content.findNews(req.params.id) });
  });
  router.post('/news/:id/view', limiter(60), async (req, res) => {
    res.json(await content.countView(req.params.id));
  });
  router.get('/laws', read, async (_req, res) => {
    const items = await content.catalog();
    res.json({ items, total: items.length });
  });
  router.get('/quiz/today', read, async (_req, res) => {
    const { quiz, day, sources } = await content.view();
    res.json({ item: quiz, day, source: sources.quiz.source });
  });

  const admin = express.Router();
  router.use('/admin', limiter(600), async (req, res, next) => {
    const user = await currentUser(req);
    check(user, 'UNAUTHORIZED', 401);
    check(isAdmin(user), 'FORBIDDEN', 403);
    res.locals.admin = { id: String(user.id), email: user.email };
    next();
  }, express.json({ limit: '48kb', inflate: false }), admin);

  admin.get('/me', (_req, res) => res.json({ user: res.locals.admin, role: 'admin' }));
  if (runtime) {
    const probes = limiter(12);
    admin.get('/ai-config', async (_req, res) => res.json(await runtime.get()));
    admin.post('/ai-config/test', probes, async (req, res) => res.json(await runtime.test(req.body)));
    admin.patch('/ai-config', probes, async (req, res) => {
      const saved = await runtime.save(req.body, res.locals.admin.id);
      jobs.wake();
      res.json(saved);
    });
  }
  admin.get('/overview', async (_req, res) => {
    const [stats, users, summary, view] = await Promise.all([
      content.overview(), store.listUsers({ limit: 1, offset: 0 }), portal?.summary(), content.view(),
    ]);
    res.json({ ...stats, users: users.total, counters: summary?.counters, news: view.news.length,
      laws: view.laws.length, sources: view.sources, ...await capabilities() });
  });
  admin.get('/settings', async (_req, res) => {
    res.json({ settings: await content.settings(), ...await capabilities() });
  });
  async function update(req, res) {
    const capability = await capabilities();
    if (req.params.module && req.body?.autoEnabled === true) {
      check(capability.aiConfigured, 'AI_NOT_CONFIGURED', 503);
      check(capability.searchSupported || req.params.module === 'quiz', 'SEARCH_UNSUPPORTED', 409);
    }
    const settings = await content.updateSettings(req.body, req.params.module, res.locals.admin.id);
    jobs.wake();
    res.json({ settings, ...capability });
  }
  admin.patch('/settings', update);
  admin.patch('/modules/:module', update);
  async function queue(res, input) {
    const job = await jobs.manual(input, res.locals.admin.id);
    res.status(202).json({ job });
  }
  admin.post('/modules/:module/refresh', (req, res) => {
    only(req.body ?? {}, []);
    return queue(res, { module: req.params.module });
  });
  admin.post('/news/sync', (req, res) => {
    only(req.body, ['category']);
    check(NEWS_MODULES.includes(req.body.category));
    return queue(res, { module: req.body.category });
  });
  admin.get('/jobs', async (req, res) => {
    res.json(await jobs.list({ ...page(req.query), module: req.query.module }));
  });
  admin.get('/jobs/:id', async (req, res) => res.json({ job: await jobs.get(req.params.id) }));

  admin.get('/content', async (req, res) => {
    const { module, status, jobId } = req.query;
    res.json(await content.items({ ...page(req.query), module, status, jobId }));
  });
  admin.get('/content/:id', async (req, res) => res.json({ item: await content.get(req.params.id) }));
  admin.post('/content', async (req, res) => {
    only(req.body, ['module', 'data']);
    res.status(201).json({ item: await content.create(req.body, res.locals.admin.id) });
  });
  admin.patch('/content/:id', async (req, res) => {
    only(req.body, ['version', 'data']);
    res.json({ item: await content.edit(req.params.id, req.body, res.locals.admin.id) });
  });
  admin.post('/content/:id/review', async (req, res) => {
    only(req.body, ['version', 'action', 'note']);
    res.json({ item: await content.review(req.params.id, req.body, res.locals.admin.id) });
  });
  admin.post('/content/:id/explain', (req, res) => {
    only(req.body, ['version']);
    return queue(res, { itemId: req.params.id, version: req.body.version });
  });

  if (content.court) {
    const library = content.court;
    admin.get('/court/cases', async (_req, res) => res.json({ items: await library.list(true) }));
    admin.get('/court/cases/:id', async (req, res) => res.json(await library.get(req.params.id, true)));
    admin.post('/court/cases', async (req, res) => res.status(201).json(await library.save(null, req.body, res.locals.admin.id)));
    admin.patch('/court/cases/:id', async (req, res) => res.json(await library.save(req.params.id, req.body, res.locals.admin.id)));
  }

  // 模拟法庭评议理由：审核通过后才在门户公开，票数不受审核影响
  if (portal?.listOpinions) {
    admin.get('/court/opinions', async (req, res) => {
      const { status = 'pending' } = req.query;
      check(OPINION_STATUS.includes(status));
      res.json(await portal.listOpinions({ ...page(req.query), status }));
    });
    admin.post('/court/opinions/:id/review', async (req, res) => {
      only(req.body, ['action']);
      check(/^[1-9]\d{0,19}$/.test(req.params.id) && ['approve', 'reject'].includes(req.body.action));
      const status = req.body.action === 'approve' ? 'approved' : 'rejected';
      check(await portal.reviewOpinion(req.params.id, status), 'NOT_FOUND', 404);
      res.json({ id: req.params.id, status });
    });
  }

  // 多人庭审记录：列表与单场明细
  if (portal?.rooms?.listRooms) {
    admin.get('/court/rooms', async (req, res) => res.json(await portal.rooms.listRooms(page(req.query))));
    admin.get('/court/rooms/:id', async (req, res) => {
      check(/^[1-9]\d{0,18}$/.test(req.params.id));
      const room = await portal.rooms.getRoom(req.params.id);
      check(room, 'NOT_FOUND', 404);
      res.json({ room });
    });
  }

  admin.get('/users', async (req, res) => {
    const { email } = req.query;
    check(email === undefined || (typeof email === 'string' && email.length <= 254));
    const result = await store.listUsers({ ...page(req.query), email: email?.trim().toLowerCase() });
    res.json({ total: result.total, items: result.items.map(u => ({ ...u, isAdmin: isAdmin(u) })) });
  });
  async function manage(id, disabled, res) {
    check(/^[1-9]\d{0,19}$/.test(id));
    const user = await store.manageUser(id, disabled, listed);
    check(user, 'NOT_FOUND', 404);
    check(!user.protected, 'PROTECTED_ACCOUNT', 403);
    res.json({ user });
  }
  admin.patch('/users/:id', (req, res) => {
    only(req.body, ['disabled']);
    check(typeof req.body.disabled === 'boolean');
    return manage(req.params.id, req.body.disabled, res);
  });
  admin.post('/users/:id/revoke-sessions', (req, res) => {
    only(req.body ?? {}, []);
    return manage(req.params.id, undefined, res);
  });
  return router;
}
