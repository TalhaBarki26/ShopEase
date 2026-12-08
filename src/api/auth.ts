import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { IAuthenticator, LoginAttemptLimiter } from '../business/auth/AdminAuth';

// ---------------------------------------------------------------
// API LAYER – admin login / logout and the guards that protect the
// admin page and the admin-only API endpoints.
// ---------------------------------------------------------------

export const SESSION_COOKIE = 'shopease_admin';

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

const isAdmin = (auth: IAuthenticator, req: Request) => auth.isValid(readCookie(req, SESSION_COOKIE));

/** For API calls: 401 JSON when the visitor is not the logged-in admin. */
export function requireAdminApi(auth: IAuthenticator): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (isAdmin(auth, req)) return next();
    res.status(401).json({ error: 'Admin login required' });
  };
}

/** For the admin page: send visitors who are not logged in to the login page. */
export function requireAdminPage(auth: IAuthenticator): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (isAdmin(auth, req)) return next();
    res.redirect(302, '/login.html');
  };
}

export function authRoutes(auth: IAuthenticator, limiter = new LoginAttemptLimiter()): Router {
  const r = Router();

  r.post('/login', (req, res) => {
    const key = req.ip ?? 'unknown';
    if (!auth.enabled) {
      res.status(503).json({ error: 'Admin login has not been set up on this server yet.' });
      return;
    }
    if (limiter.isBlocked(key)) {
      res.status(429).json({ error: 'Too many wrong attempts. Try again in 15 minutes.' });
      return;
    }
    const { email, password } = req.body ?? {};
    const token = auth.login(String(email ?? ''), String(password ?? ''));
    if (!token) {
      limiter.recordFailure(key);
      res.status(401).json({ error: 'Wrong email or password.' });
      return;
    }
    limiter.reset(key);
    res.setHeader('Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${8 * 60 * 60}` +
      (req.secure ? '; Secure' : ''));
    res.json({ ok: true });
  });

  r.post('/logout', (_req, res) => {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  r.get('/me', (req, res) => {
    res.json({ admin: isAdmin(auth, req), loginAvailable: auth.enabled });
  });

  return r;
}
