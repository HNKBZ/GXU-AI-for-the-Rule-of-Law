// 前端联调用的模拟后端。不读取 .env，不连接数据库，不发送邮件，验证码打印在终端。
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createApp, normalizeEmail } from '../src/app.mjs';
import { memoryStore } from '../test/memory-store.mjs';
import { memoryPortalStore } from '../test/memory-portal-store.mjs';
import { memoryContent } from '../test/memory-content.mjs';
import { contentStore } from '../src/content-store.mjs';
import { contentJobs } from '../src/content-jobs.mjs';
import { aiConfig } from '../src/ai-config.mjs';

// 可选的本机演示账号只保存 scrypt 哈希，和连接 MySQL 的服务相互独立。
const local = new URL('../.env.mock.local', import.meta.url);
const config = existsSync(local) ? parseEnv(readFileSync(local, 'utf8')) : {};
const port = Number(process.env.MOCK_PORT || config.MOCK_PORT) || 3100;
let account;
if (config.MOCK_ADMIN_EMAIL || config.MOCK_ADMIN_HASH) {
  const email = normalizeEmail(config.MOCK_ADMIN_EMAIL);
  const hash = config.MOCK_ADMIN_HASH;
  if (!email || !/^scrypt-v1\$[\w-]{22}\$[\w-]{43}$/.test(hash)) {
    throw new Error('请检查 .env.mock.local 中的演示管理员邮箱与密码哈希');
  }
  account = { email, hash };
}
const pool = memoryContent();
const runtime = aiConfig({ pool, secret: randomBytes(32), demo: true });
const app = createApp({
  content: contentStore(pool),
  runtime, jobs: contentJobs({ pool, runtime }),
  adminEmails: account?.email ?? 'admin@example.test',
  store: memoryStore(Date.now, account),
  portal: memoryPortalStore(),
  secret: randomBytes(32),
  sendMail: async (email, code) => console.log('[模拟邮件]', email, '验证码', code),
});
app.listen(port, '127.0.0.1', error => {
  if (error) {
    console.error('无法监听端口', port, error.code);
    process.exitCode = 1;
  } else console.log('模拟后端已启动 http://127.0.0.1:' + port);
});
