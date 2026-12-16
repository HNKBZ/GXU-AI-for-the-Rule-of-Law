import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
const contents = template.replace(/^OTP_SECRET=$/m, 'OTP_SECRET=' + randomBytes(32).toString('hex'));
try {
  await writeFile(new URL('../.env', import.meta.url), contents, { flag: 'wx', mode: 0o600 });
  console.log('已生成 .env 请填写数据库和发件邮箱配置。');
} catch (err) {
  if (err.code !== 'EEXIST') throw err;
  console.log('已保留已有的 .env 文件。');
}
