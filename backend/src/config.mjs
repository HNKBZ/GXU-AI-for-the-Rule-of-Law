import { readFileSync as readGxuMysqlKey } from 'node:fs';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';

function required(key) {
  const value = process.env[key];
  if (!value?.trim()) throw new Error('请在 .env 中配置 ' + key);
  return value;
}

function port(key, fallback) {
  const n = Number(process.env[key] ?? fallback);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(key + ' 端口无效');
  return n;
}

export function dbConfig() {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: port('DB_PORT', 3306),
    database: process.env.DB_NAME || 'gxu_ai_law',
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
  };
}

export function openDatabase(options) {
  return mysql.createPool({
    ...(process.env.DB_SERVER_PUBLIC_KEY_FILE ? {
      serverPublicKey: readGxuMysqlKey(process.env.DB_SERVER_PUBLIC_KEY_FILE, 'utf8'),
    } : {}),
    ...options,
    charset: 'utf8mb4',
    timezone: 'Z',
    supportBigNumbers: true,
    bigNumberStrings: true,
    connectionLimit: 5,
    queueLimit: 50,
    connectTimeout: 6000,
  });
}

export function serverConfig() {
  const secret = required('OTP_SECRET');
  if (!/^[0-9a-f]{64}$/i.test(secret)) throw new Error('OTP_SECRET 应为 32 字节随机数的十六进制编码');
  const smtpPort = port('SMTP_PORT', 465);
  return {
    host: process.env.HOST || '127.0.0.1',
    port: port('PORT', 3000),
    trustLocalProxy: process.env.TRUST_LOCAL_PROXY === 'true',
    secret: Buffer.from(secret, 'hex'),
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.qq.com',
      port: smtpPort,
      secure: smtpPort === 465,
      requireTLS: smtpPort !== 465,
      auth: { user: required('SMTP_USER'), pass: required('SMTP_PASS') },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
      dnsTimeout: 5000,
      disableFileAccess: true,
      disableUrlAccess: true,
    },
  };
}

export async function createSmtpTransport(config) {
  // Use the OS resolver on networks where direct DNS queries time out.
  // Keep the original hostname for SNI and certificate verification.
  const { address } = await lookup(config.host);
  const servername = isIP(config.host) ? undefined : config.host;
  return nodemailer.createTransport({
    ...config,
    host: address,
    servername,
    tls: { servername, rejectUnauthorized: true, minVersion: 'TLSv1.2' },
  });
}

export function createMailer(config, transport) {
  const senderName = '法镜 AI · 未来法治实验室';
  return async (email, code) => {
    const sender = transport ?? await createSmtpTransport(config);
    await sender.sendMail({
      from: { name: senderName, address: config.auth.user },
      to: { address: email },
      subject: `【${senderName}】注册验证码`,
      text: '你的注册验证码是 ' + code + '，5 分钟内有效，仅能使用一次。请勿转发。若非本人操作，请忽略本邮件。',
    });
  };
}
