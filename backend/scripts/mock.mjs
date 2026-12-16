// 前端联调用的模拟后端。不读取 .env，不连接数据库，不发送邮件，验证码打印在终端。
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.mjs';
import { memoryStore } from '../test/memory-store.mjs';

const port = Number(process.env.MOCK_PORT) || 3100;
const app = createApp({
  store: memoryStore(),
  secret: randomBytes(32),
  sendMail: async (email, code) => console.log('[模拟邮件]', email, '验证码', code),
});
app.listen(port, '127.0.0.1', error => {
  if (error) {
    console.error('无法监听端口', port, error.code);
    process.exitCode = 1;
  } else console.log('模拟后端已启动 http://127.0.0.1:' + port);
});
