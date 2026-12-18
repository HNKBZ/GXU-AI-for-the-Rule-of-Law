import { createApp } from './app.mjs';
import { createMailer, dbConfig, openDatabase, serverConfig } from './config.mjs';
import { databaseUnavailable, mysqlStore } from './store.mjs';
import { aiConfig } from './ai-config.mjs';
import { mysqlPortalStore } from './portal-store.mjs';
import { contentStore } from './content-store.mjs';
import { contentJobs } from './content-jobs.mjs';

let pool;
try {
  const config = serverConfig();
  pool = openDatabase(dbConfig());
  try {
    await pool.query('SELECT id, email, password_hash, disabled, is_admin FROM users LIMIT 0');
    await pool.query('SELECT request_id, code_mac FROM auth_email_codes LIMIT 0');
    await pool.query('SELECT token_hash FROM auth_sessions LIMIT 0');
    await pool.query('SELECT version FROM content_settings WHERE id=1');
    await pool.query('SELECT version FROM ai_config WHERE id=1');
  } catch (error) {
    if (['ER_BAD_FIELD_ERROR', 'ER_NO_SUCH_TABLE'].includes(error.code)) {
      console.error('请在 backend 目录先执行 npm run db:init 升级数据库结构。');
    }
    // A local SSH tunnel may open after the dev server. The pool reconnects on the next request.
    if (!databaseUnavailable(error) || process.env.NODE_ENV === 'production') throw error;
    console.warn('暂时无法连接数据库，请检查 MySQL 或 SSH 隧道。恢复后可直接重试。');
  }
  const store = mysqlStore(pool);
  const runtime = aiConfig({ pool, secret: config.secret, env: process.env });
  const jobs = contentJobs({ pool, runtime });
  const app = createApp({
    store,
    content: contentStore(pool), jobs, adminEmails: process.env.ADMIN_EMAILS,
    portal: mysqlPortalStore(pool),
    runtime,
    secret: config.secret,
    sendMail: createMailer(config.smtp),
    trustLocalProxy: config.trustLocalProxy,
  });
  const server = app.listen(config.port, config.host, error => {
    if (error) {
      console.error('无法监听 HTTP 端口', error.code);
      process.exitCode = 1;
      void pool.end();
      return;
    }
    jobs.start();
    console.log('GXU 后端已启动 http://' + config.host + ':' + config.port);
  });
  const timer = setInterval(() => {
    store.cleanup().catch(error => console.error('清理过期记录失败', error.code));
  }, 15 * 60 * 1000);
  timer.unref();

  function stop() {
    clearInterval(timer);
    const stopped = jobs.stop();
    app.locals.closeStreams?.();
    server.close(async () => { await stopped; await pool.end(); });
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (err) {
  console.error('启动失败', err.code || err.message);
  process.exitCode = 1;
  await pool?.end();
}
