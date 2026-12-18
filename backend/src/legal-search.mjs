import { LAWS } from '../knowledge/laws.mjs';

function unitVector(values) {
  if (!Array.isArray(values) || !values.length || !values.every(Number.isFinite)) throw new Error('Invalid vector');
  const length = Math.hypot(...values);
  if (!length || !Number.isFinite(length)) throw new Error('Empty vector');
  return values.map(value => value / length);
}

// 百炼单批最多 10 条。整个进程共用一次索引构建，不缓存用户问题。
export function createLawSearch(post) {
  async function embed(input, signal) {
    const { data } = await post('embeddings', { model: 'text-embedding-v4', input, dimensions: 512 }, signal);
    if (!Array.isArray(data) || data.length !== input.length) throw new Error('Incomplete batch');
    return data.sort((a, b) => a.index - b.index).map((row, i) => {
      if (row.index !== i) throw new Error('Invalid vector index');
      return unitVector(row.embedding);
    });
  }

  const index = new Map();
  let retryAt = 0;
  function buildIndex(catalog) {
    const documents = catalog.map(law => [law.law, law.article, ...law.tags, law.text].join(' '));
    const active = new Set(documents);
    for (const key of index.keys()) if (!active.has(key)) index.delete(key);
    const missing = [...active].filter(key => !index.has(key));
    const signal = AbortSignal.timeout(12000);
    for (let i = 0; i < missing.length; i += 10) {
      const batch = missing.slice(i, i + 10);
      const vectors = embed(batch, signal);
      batch.forEach((key, j) => {
        const pending = vectors.then(values => values[j]).catch(error => {
          if (index.get(key) === pending) index.delete(key);
          throw error;
        });
        index.set(key, pending);
      });
    }
    return Promise.all(documents.map(key => index.get(key)));
  }

  return async function search(text, lawId, signal, task, catalog = LAWS) {
    if (lawId) return { retrieval: 'selected', laws: catalog.filter(law => law.id === lawId) };
    let scores;
    if (post && Date.now() >= retryAt) {
      try {
        const [vectors, queries] = await Promise.all([
          buildIndex(catalog), embed(text.match(/[\s\S]{1,3000}/gu), AbortSignal.any([signal, AbortSignal.timeout(12000)])),
        ]);
        scores = vectors.map(vector => {
          if (queries.some(query => query.length !== vector.length)) throw new Error('Vector dimension mismatch');
          return Math.max(...queries.map(query => vector.reduce((dot, x, j) => dot + x * query[j], 0)));
        });
      } catch {
        signal.throwIfAborted();
        // 仅向量服务不可用时仍能使用法条原文，避免每个请求反复重建索引。
        retryAt = Date.now() + 60000;
      }
    }
    const ranked = catalog.map((law, i) => {
      const matches = law.tags.filter(tag => text.includes(tag)).length;
      const exact = text.includes(law.article) && text.includes(law.law.replace('中华人民共和国', ''));
      return { law, score: (scores?.[i] ?? 0) + matches * 0.12 + Number(exact) };
    }).sort((a, b) => b.score - a.score);
    // 复核长协议时补齐个保法各类处理依据，避免将第三方共享与敏感信息同意混用。
    const shortlist = ranked.filter(({ law }, i) => i < (scores ? 7 : LAWS.length) ||
      (task === 'privacy' && law.law === '中华人民共和国个人信息保护法'));
    return { retrieval: scores ? 'semantic' : 'catalog', laws: shortlist.map(item => item.law) };
  };
}
