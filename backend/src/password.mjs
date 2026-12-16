import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
// v1 fixes the parameters for existing hashes even if the defaults change later.
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummySalt = randomBytes(16);

export function validPassword(value) {
  if (typeof value !== 'string' || !value.isWellFormed() || !value.trim()) return false;
  const length = Array.from(value).length;
  return length >= 8 && length <= 128;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 32, options);
  return ['scrypt-v1', salt.toString('base64url'), hash.toString('base64url')].join('$');
}

export async function verifyPassword(password, encoded) {
  // Unknown emails and accounts without a password incur the same scrypt cost.
  const match = /^scrypt-v1\$([\w-]{22})\$([\w-]{43})$/.exec(encoded ?? '');
  const salt = match ? Buffer.from(match[1], 'base64url') : dummySalt;
  const hash = await derive(password, salt, 32, options);
  return !!match && timingSafeEqual(hash, Buffer.from(match[2], 'base64url'));
}
