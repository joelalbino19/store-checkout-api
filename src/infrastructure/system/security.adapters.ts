import { createHash, randomBytes, scrypt, ScryptOptions, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { PasswordVerifier, SessionTokens } from '../../application/ports/security';

const KEY_LENGTH = 32;
const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const UNKNOWN_ACCOUNT_HASH = `${'0'.repeat(32)}:${'0'.repeat(KEY_LENGTH * 2)}`;

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

export class ScryptPasswordVerifier extends PasswordVerifier {
  async verify(password: string, hash: string | null): Promise<boolean> {
    const [salt, key] = (hash ?? UNKNOWN_ACCOUNT_HASH)
      .split(':')
      .map((part) => Buffer.from(part, 'hex'));
    return timingSafeEqual(await derive(password, salt, KEY_LENGTH, COST), key) && hash !== null;
  }
}

export class RandomSessionTokens extends SessionTokens {
  next(): string {
    return randomBytes(32).toString('base64url');
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
