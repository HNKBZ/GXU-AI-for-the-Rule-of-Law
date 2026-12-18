import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { check, ContentError, only } from './content.mjs';
import { locked, readSettings, rows } from './content-store.mjs';
import { aiClient } from './ai-client.mjs';
import { createLegalAI } from './legal-ai.mjs';
import { createContentAI } from './content-ai.mjs';

const PROVIDERS = {
  qwen: { platform: 'bailian', models: ['qwen3.7-plus', 'qwen3.7-flash', 'qwen3.7-max'] },
  'deepseek-bailian': { platform: 'bailian', models: ['deepseek-v4.1-flash', 'deepseek-v4-pro'] },
  deepseek: { platform: 'deepseek', models: ['deepseek-flash', 'deepseek-v4-pro'] },
};

function encrypt(secret, platform, value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  cipher.setAAD(Buffer.from('gxu-ai-v1/' + platform));
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

function decrypt(secret, platform, value) {
  try {
    const bytes = Buffer.from(value, 'base64');
    const cipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from('gxu-ai-v1/' + platform));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
  } catch {
    throw new ContentError('AI_KEY_UNREADABLE', 503);
  }
}

export function aiConfig({ pool, secret, env = {}, demo = false, fetchImpl = fetch, now = Date.now }) {
  check(!env.AI_CONFIG_KEY || /^[a-f0-9]{64}$/i.test(env.AI_CONFIG_KEY), 'INVALID_AI_CONFIG_KEY');
  const key = env.AI_CONFIG_KEY ? Buffer.from(env.AI_CONFIG_KEY, 'hex') :
    hkdfSync('sha256', secret, 'gxu-ai', 'provider-credentials-v1', 32);
  const environment = {
    bailian: env.DASHSCOPE_API_KEY?.trim() || '',
    deepseek: env.DEEPSEEK_API_KEY?.trim() || '',
  };
  const defaults = env.QWEN_MODEL?.trim() || PROVIDERS.qwen.models[0];
  const models = provider => provider === 'qwen' && /^qwen[\w.-]{1,90}$/.test(defaults)
    ? [...new Set([defaults, ...PROVIDERS.qwen.models])] : PROVIDERS[provider].models;
  const options = (provider, model, apiKey) => ({
    provider, model, apiKey, fetchImpl,
    workspace: provider === 'deepseek' ? undefined : env.DASHSCOPE_WORKSPACE,
  });
  let cache, lastProbe;

  async function read(db) {
    const [row] = await rows(db, 'SELECT * FROM ai_config WHERE id=1');
    if (!row) return { provider: 'qwen', model: models('qwen')[0], keys: {}, version: 0, updatedAt: null };
    check(Object.hasOwn(PROVIDERS, row.provider) && models(row.provider).includes(row.model), 'INVALID_AI_CONFIG', 503);
    return { provider: row.provider, model: row.model, keys: JSON.parse(row.encrypted_keys),
      version: row.version, updatedAt: Number(row.updated_ms) };
  }

  function credential(state, platform) {
    const encrypted = state.keys[platform];
    return encrypted ? decrypt(key, platform, encrypted) : environment[platform];
  }

  function describe(state) {
    const { provider, model, version, updatedAt } = state;
    const providers = Object.entries(PROVIDERS).map(([id, { platform }]) => {
      const info = { id, platform, models: models(id), search: true };
      if (demo) return { ...info, source: 'demo' };
      try {
        const apiKey = credential(state, platform);
        const source = state.keys[platform] ? 'database' : apiKey ? 'environment' : 'none';
        return { ...info, source, masked: apiKey ? '•••• ' + apiKey.slice(-4) : '',
          canRestore: source === 'database' && !!environment[platform] };
      } catch {
        return { ...info, source: 'unreadable', canRestore: !!environment[platform] };
      }
    });
    return { provider, model, providers, version, updatedAt, demo };
  }

  // 查询当前版本，让其他进程的保存立即生效。仅在切换时重建法条向量缓存。
  async function current(db = pool) {
    const state = await read(db);
    if (cache?.version === state.version) return cache;
    const { provider, model, version } = state;
    const platform = PROVIDERS[provider].platform;
    let apiKey;
    try { apiKey = credential(state, platform); }
    catch (error) {
      if (error.code !== 'AI_KEY_UNREADABLE') throw error;
    }
    const config = options(provider, model, demo ? '' : apiKey);
    cache = { version, source: provider === 'qwen' ? 'qwen' : 'deepseek', search: true,
      courtChat: config.apiKey ? aiClient(config).chat : null,
      ai: createLegalAI(config), generate: createContentAI(config) };
    return cache;
  }

  function candidate(state, body) {
    only(body, ['provider', 'model', 'version', 'apiKey', 'restore']);
    const { provider, model, version, restore = false } = body;
    check(version === state.version, 'STALE_VERSION', 409);
    check(typeof provider === 'string' && Object.hasOwn(PROVIDERS, provider) && models(provider).includes(model),
      'INVALID_AI_MODEL');
    check(typeof restore === 'boolean' && (body.apiKey === undefined || typeof body.apiKey === 'string'));
    const platform = PROVIDERS[provider].platform;
    const entered = body.apiKey?.trim();
    check(!restore || (!entered && !!environment[platform]));
    if (demo) {
      check(!entered && !restore, 'DEMO_NO_KEYS');
      return { provider, model, platform };
    }
    if (entered) {
      check(/^sk-[a-z0-9._-]{12,500}$/i.test(entered), 'INVALID_API_KEY');
      check(platform !== 'deepseek' || !entered.startsWith('sk-ws-'), 'WRONG_KEY_PLATFORM');
      const other = platform === 'bailian' ? 'deepseek' : 'bailian';
      let otherKey;
      try { otherKey = credential(state, other); } catch { /* 允许修复损坏的配置 */ }
      check(entered !== otherKey && entered !== environment[other], 'WRONG_KEY_PLATFORM');
    }
    const apiKey = entered || (restore ? environment[platform] : credential(state, platform));
    check(apiKey, 'AI_KEY_REQUIRED');
    return { provider, model, platform, apiKey, entered, restore };
  }

  async function probe(input, reuse) {
    if (demo) return;
    const { provider, model, apiKey } = input;
    const fingerprint = createHash('sha256').update(JSON.stringify([provider, model, apiKey])).digest('hex');
    if (reuse && lastProbe?.fingerprint === fingerprint && lastProbe.until > now()) return;
    lastProbe = null;
    const signal = AbortSignal.timeout(18000);
    try {
      const reply = await aiClient(options(provider, model, apiKey)).chat([
        { role: 'user', content: '仅返回这个 JSON 对象 {"ok":true}' },
      ], 640, signal);
      check(JSON.parse(reply)?.ok === true, 'AI_INVALID_ANSWER', 502);
      lastProbe = { fingerprint, until: now() + 120000 };
    } catch (error) {
      if (error instanceof ContentError) throw error;
      if (error instanceof SyntaxError) throw new ContentError('AI_INVALID_ANSWER', 502);
      throw new ContentError(signal.aborted ? 'AI_TIMEOUT' : 'AI_UNAVAILABLE', signal.aborted ? 504 : 502);
    }
  }

  return {
    current,
    async get() { return describe(await read(pool)); },
    async test(body) {
      const input = candidate(await read(pool), body);
      check((await readSettings(pool)).aiEnabled, 'AI_DISABLED', 403);
      await probe(input, false);
      return { ok: true, demo };
    },
    async save(body, actor) {
      const input = candidate(await read(pool), body);
      const verify = (await readSettings(pool)).aiEnabled;
      if (verify) await probe(input, true);
      return locked(pool, async (db, settings) => {
        const state = await read(db);
        check(state.version === body.version && verify === settings.aiEnabled, 'STALE_VERSION', 409);
        const { provider, model, platform, restore, entered } = input;
        if (restore) delete state.keys[platform];
        if (entered) state.keys[platform] = encrypt(key, platform, entered);
        const args = [provider, model, JSON.stringify(state.keys), state.version + 1, now(), actor];
        if (state.version) {
          await db.query('UPDATE ai_config SET provider=?,model=?,encrypted_keys=?,version=?,updated_ms=?,editor=? WHERE id=1', args);
        } else {
          await db.query('INSERT INTO ai_config (id,provider,model,encrypted_keys,version,updated_ms,editor) VALUES (1,?,?,?,?,?,?)', args);
        }
        return { ...describe(await read(db)), verified: verify && !demo };
      });
    },
  };
}
