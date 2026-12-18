// 用同一份建表定义和业务代码做无凭据联调。MySQL 的行锁和迁移另有独立集成测试。
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function memoryContent() {
  const sql = readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8');
  const db = new DatabaseSync(':memory:');
  db.exec(sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS content_settings'))
    .replaceAll(' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4', '')
    .replace(/,\s*KEY ix_\w+ \([^)]+\)/g, '')
    .replace('UNIQUE KEY uq_auto_day', 'UNIQUE')
    .replace('INSERT IGNORE', 'INSERT OR IGNORE'));

  function query(sql, args = []) {
    const stmt = db.prepare(sql.replace(' FOR UPDATE', '')
      .replace('ON DUPLICATE KEY UPDATE', 'ON CONFLICT(news_id) DO UPDATE SET'));
    return [/^SELECT/.test(sql) ? stmt.all(...args) : stmt.run(...args)];
  }

  // 内存库只开一条连接，每次事务独占连接直到 release。
  let queue = Promise.resolve();
  async function getConnection() {
    const previous = queue;
    let release;
    queue = new Promise(resolve => { release = resolve; });
    await previous;
    return { query, beginTransaction: () => db.exec('BEGIN'), commit: () => db.exec('COMMIT'),
      rollback: () => db.exec('ROLLBACK'), release };
  }
  return {
    getConnection,
    async query(sql, args) {
      const conn = await getConnection();
      try { return query(sql, args); } finally { conn.release(); }
    },
    end: () => db.close(),
  };
}
