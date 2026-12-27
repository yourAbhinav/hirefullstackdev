import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { config } from './config.js';
import { pool } from './db.js';
import { getClientIp, getUserAgent } from './utils.js';

export interface SessionInfo {
  id: string;
  scope: 'user' | 'admin';
  subjectId: number;
  role: string;
  csrfToken: string;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'developer' | 'company';
  phone: string | null;
  experience: string | null;
  techStack: string | null;
  portfolio_url: string | null;
  company_name: string | null;
  company_description: string | null;
  profile_image: string | null;
  bio: string | null;
  verified: boolean;
  provider: string | null;
}

export interface AuthAdmin {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  profile_image: string | null;
  last_login_at: string | null;
}

declare global {
  namespace Express {
    interface Request {
      userSession?: SessionInfo | null;
      adminSession?: SessionInfo | null;
      currentUser?: AuthUser | null;
      currentAdmin?: AuthAdmin | null;
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  // PHP password_hash uses $2y$; bcryptjs uses $2a$ / $2b$ (identical algorithm)
  const normalized = hash.replace(/^\$2y\$/, '$2a$');
  return bcrypt.compare(password, normalized);
}

function signSessionId(sid: string): string {
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(sid).digest('hex');
  return `${sid}.${sig}`;
}

function verifySignedCookie(cookieValue: unknown): string | null {
  if (typeof cookieValue !== 'string' || !cookieValue.includes('.')) return null;
  const idx = cookieValue.lastIndexOf('.');
  const sid = cookieValue.slice(0, idx);
  const sig = cookieValue.slice(idx + 1);
  if (!sid || !sig) return null;

  const expected = crypto.createHmac('sha256', config.sessionSecret).update(sid).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return sid;
}

export async function createSession(
  req: Request,
  res: Response,
  scope: 'user' | 'admin',
  subjectId: number,
  role: string,
  remember = false
): Promise<SessionInfo> {
  const sid = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const ttlMs = remember ? config.sessionTtlMs : config.defaultSessionTtlMs;
  const expiresAt = new Date(Date.now() + ttlMs);
  const ip = getClientIp(req);
  const ua = getUserAgent(req);

  await pool.query(
    `INSERT INTO app_sessions (id, scope, subject_id, role, csrf_token, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [sid, scope, subjectId, role, csrfToken, ip, ua, expiresAt]
  );

  const cookieName = scope === 'admin' ? config.adminCookieName : config.userCookieName;
  res.cookie(cookieName, signSessionId(sid), {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction && req.secure,
    path: '/',
    maxAge: ttlMs,
  });

  return { id: sid, scope, subjectId, role, csrfToken };
}

export async function destroySession(req: Request, res: Response, scope: 'user' | 'admin'): Promise<void> {
  const cookieName = scope === 'admin' ? config.adminCookieName : config.userCookieName;
  const sid = verifySignedCookie(req.cookies?.[cookieName]);
  if (sid) {
    await pool.query(`DELETE FROM app_sessions WHERE id = ? AND scope = ?`, [sid, scope]);
  }
  res.clearCookie(cookieName, { path: '/', httpOnly: true, sameSite: 'lax' });
}

export async function loadSession(req: Request, scope: 'user' | 'admin'): Promise<SessionInfo | null> {
  const cookieName = scope === 'admin' ? config.adminCookieName : config.userCookieName;
  const sid = verifySignedCookie(req.cookies?.[cookieName]);
  if (!sid) return null;

  const [rows] = await pool.query<any[]>(
    `SELECT id, scope, subject_id, role, csrf_token, expires_at FROM app_sessions
     WHERE id = ? AND scope = ? AND expires_at > NOW() LIMIT 1`,
    [sid, scope]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    scope: row.scope,
    subjectId: Number(row.subject_id),
    role: row.role,
    csrfToken: row.csrf_token,
  };
}

export async function attachAuthContext(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    req.userSession = await loadSession(req, 'user');
    req.adminSession = await loadSession(req, 'admin');

    if (req.userSession) {
      const [rows] = await pool.query<any[]>(
        `SELECT id, fullName, email, role, phone, experience, techStack, portfolio_url, company_name, company_description, profile_image, bio, verified, provider
         FROM users WHERE id = ? LIMIT 1`,
        [req.userSession.subjectId]
      );
      if (rows.length > 0) {
        const u = rows[0];
        req.currentUser = {
          ...u,
          id: Number(u.id),
          verified: Boolean(u.verified),
        };
      } else {
        req.userSession = null;
        req.currentUser = null;
      }
    }

    if (req.adminSession) {
      const [rows] = await pool.query<any[]>(
        `SELECT id, name, email, role, status, profile_image, last_login_at
         FROM admin_accounts WHERE id = ? AND status = 'active' LIMIT 1`,
        [req.adminSession.subjectId]
      );
      if (rows.length > 0) {
        req.currentAdmin = {
          ...rows[0],
          id: Number(rows[0].id),
        };
      } else {
        req.adminSession = null;
        req.currentAdmin = null;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }
  next();
}

export function requireDeveloper(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser || req.currentUser.role !== 'developer') {
    res.status(403).json({ success: false, message: 'Developer account required.' });
    return;
  }
  next();
}

export function requireCompany(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser || req.currentUser.role !== 'company') {
    res.status(403).json({ success: false, message: 'Company account required.' });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentAdmin) {
    res.status(401).json({ success: false, message: 'Admin authentication required.' });
    return;
  }
  next();
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentAdmin || req.currentAdmin.role !== 'super_admin') {
    res.status(403).json({ success: false, message: 'Super Admin access required.' });
    return;
  }
  next();
}

export async function isLoginThrottled(throttleKey: string, maxAttempts = 5, windowSeconds = 900): Promise<boolean> {
  const cutoff = new Date(Date.now() - windowSeconds * 1000);
  const [rows] = await pool.query<any[]>(
    `SELECT COUNT(*) AS total FROM login_attempts WHERE throttle_key = ? AND success = 0 AND created_at >= ?`,
    [throttleKey, cutoff]
  );
  return Number(rows[0]?.total ?? 0) >= maxAttempts;
}

export async function recordLoginFailure(throttleKey: string, email: string, req: Request): Promise<void> {
  await pool.query(
    `INSERT INTO login_attempts (throttle_key, email, ip_address, user_agent, success) VALUES (?, ?, ?, ?, 0)`,
    [throttleKey, email, getClientIp(req), getUserAgent(req)]
  );
}

export async function clearLoginFailures(throttleKey: string): Promise<void> {
  await pool.query(`DELETE FROM login_attempts WHERE throttle_key = ?`, [throttleKey]);
}
