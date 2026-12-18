import { dbConfig, openDatabase } from '../src/config.mjs';
import { initSchema } from '../src/store.mjs';

let pool;
try {
  const config = dbConfig();
  pool = openDatabase(config);
  await initSchema(pool);
  console.log('账号、门户与内容管理表已就绪，当前数据库为 ' + config.database);
} catch (err) {
  console.error('初始化失败', err.code || err.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
