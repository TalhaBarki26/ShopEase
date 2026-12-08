import crypto from 'node:crypto';

// ---------------------------------------------------------------
// ADMIN AUTHENTICATION (business tier)
// Only one person – the shop owner – may use the admin panel.
// The password is never stored in plain text: only a salted scrypt
// hash is kept in the server's private .env file (not in Git).
// ---------------------------------------------------------------

/** What the API layer needs from an authenticator (ISP / DIP). */
export interface IAuthenticator {
  /** false when no admin account has been configured on this server. */
  readonly enabled: boolean;
  /** Returns a signed session token, or null when the email/password is wrong. */
  login(email: string, password: string): string | null;
  /** true when the token is genuine and not expired. */
  isValid(token: string | undefined): boolean;
}

export interface AdminCredentials {
  email: string;
  /** format: scrypt:<salt hex>:<hash hex> – create it with `npm run set-admin` */
  passwordHash: string;
}

const KEY_LENGTH = 64;

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

const sameText = (a: string, b: string): boolean => {
  const x = crypto.createHash('sha256').update(a).digest();
  const y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
};

export class AdminAuthService implements IAuthenticator {
  readonly enabled: boolean;

  constructor(
    private readonly credentials: AdminCredentials | null,
    private readonly secret: string = crypto.randomBytes(32).toString('hex'),
    private readonly sessionMs: number = 8 * 60 * 60 * 1000, // 8 hours
  ) {
    this.enabled = !!credentials?.email && !!credentials?.passwordHash;
  }

  login(email: string, password: string): string | null {
    if (!this.enabled || typeof email !== 'string' || typeof password !== 'string') return null;
    const emailOk = sameText(email.trim().toLowerCase(), this.credentials!.email.trim().toLowerCase());
    const passwordOk = verifyPassword(password, this.credentials!.passwordHash); // always run: same timing
    if (!emailOk || !passwordOk) return null;
    const payload = Buffer.from(JSON.stringify({ sub: 'admin', exp: Date.now() + this.sessionMs })).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  isValid(token: string | undefined): boolean {
    if (!this.enabled || !token) return false;
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;
    const expected = Buffer.from(this.sign(payload));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return data.sub === 'admin' && typeof data.exp === 'number' && data.exp > Date.now();
    } catch {
      return false;
    }
  }

  private sign(payload: string): string {
    return crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
  }
}

/** Slows down password guessing: max 5 wrong tries per IP address in 15 minutes. */
export class LoginAttemptLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(private readonly maxFailures = 5, private readonly windowMs = 15 * 60 * 1000) {}

  isBlocked(key: string): boolean {
    return this.recent(key).length >= this.maxFailures;
  }

  recordFailure(key: string): void {
    this.failures.set(key, [...this.recent(key), Date.now()]);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  private recent(key: string): number[] {
    const since = Date.now() - this.windowMs;
    return (this.failures.get(key) ?? []).filter((t) => t > since);
  }
}

/** Reads the admin account from environment variables (filled from the server's .env file). */
export function adminAuthFromEnv(env: NodeJS.ProcessEnv = process.env): AdminAuthService {
  const email = env.ADMIN_EMAIL?.trim();
  const passwordHash = env.ADMIN_PASSWORD_HASH?.trim();
  return new AdminAuthService(
    email && passwordHash ? { email, passwordHash } : null,
    env.SESSION_SECRET?.trim() || undefined,
  );
}
