import { createApp } from './app.mjs';
import { createMailer, dbConfig, openDatabase, serverConfig } from './config.mjs';
import { databaseUnavailable, mysqlStore } from './store.mjs';

let pool;
try {
  const config = serverConfig();
  pool = openDatabase(dbConfig());
  try {
    await pool.query('SELECT id, email, password_hash FROM users LIMIT 0');
    await pool.query('SELECT request_id, code_mac FROM auth_email_codes LIMIT 0');
    await pool.query('SELECT token_hash FROM auth_sessions LIMIT 0');
  } catch (error) {
    // A local SSH tunnel may open after the dev server. The pool reconnects on the next request.
    if (!databaseUnavailable(error) || process.env.NODE_ENV === 'production') throw error;
    console.warn('暂时无法连接数据库，请检查 MySQL 或 SSH 隧道。恢复后可直接重试。');
  }
  const store = mysqlStore(pool);
  const app = createApp({
    store,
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
    console.log('GXU 注册服务已启动 http://' + config.host + ':' + config.port);
  });
  const timer = setInterval(() => {
    store.cleanup().catch(error => console.error('清理过期记录失败', error.code));
  }, 15 * 60 * 1000);
  timer.unref();

  function stop() {
    clearInterval(timer);
    server.close(() => pool.end());
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (err) {
  console.error('启动失败', err.code || err.message);
  process.exitCode = 1;
  await pool?.end();
}
