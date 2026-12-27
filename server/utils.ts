import crypto from 'crypto';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { RESUMES_DIR, PROJECT_ROOT } from './config.js';
import { pool } from './db.js';

export function normalizeEmail(email: unknown): string {
  return String(email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function sanitizeText(value: unknown, maxLen = 5000): string {
  return String(value ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 45);
  }
  return (req.ip || req.socket.remoteAddress || '0.0.0.0').slice(0, 45);
}

export function getUserAgent(req: Request): string {
  return String(req.headers['user-agent'] ?? '').slice(0, 255);
}

export function buildThrottleKey(identifier: string, ip: string): string {
  return crypto.createHash('sha256').update(`${normalizeEmail(identifier)}|${ip}`).digest('hex');
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function sendCsv(res: Response, filename: string, headers: string[], rows: unknown[][]): void {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.send(lines.join('\r\n'));
}

export function parseTechStack(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  const str = String(raw ?? '').trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      // fall through to comma split
    }
  }
  return str
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function resolveResumePath(resumePath: string | null | undefined): string | null {
  if (!resumePath) return null;
  const cleaned = resumePath.replace(/\\/g, '/').trim();
  if (!cleaned) return null;

  const baseName = path.basename(cleaned);
  const candidates = [
    path.resolve(RESUMES_DIR, baseName),
    path.resolve(PROJECT_ROOT, cleaned.replace(/^\/+/, '')),
  ];

  const rootLower = path.resolve(RESUMES_DIR).toLowerCase() + path.sep;
  for (const candidate of candidates) {
    if (candidate.toLowerCase().startsWith(rootLower)) {
      return candidate;
    }
  }
  return null;
}

export function resumeExistsOnDisk(resumePath: string | null | undefined): boolean {
  const resolved = resolveResumePath(resumePath);
  if (!resolved) return false;
  try {
    return fs.existsSync(resolved) && fs.statSync(resolved).isFile();
  } catch {
    return false;
  }
}

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.txt': 'text/plain; charset=utf-8',
    '.rtf': 'application/rtf',
  };
  return map[ext] || 'application/octet-stream';
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${bytes} bytes`;
}

export function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: (err?: unknown) => void) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

export async function logAdminAction(
  adminId: number,
  action: string,
  entityType: string,
  entityId: number | null,
  oldValues: unknown = null,
  newValues: unknown = null,
  req?: Request
): Promise<void> {
  try {
    const ip = req ? getClientIp(req) : null;
    const ua = req ? getUserAgent(req) : null;
    await pool.query(
      `INSERT INTO admin_audit_logs (admin_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        adminId,
        action,
        entityType,
        entityId,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ip,
        ua,
      ]
    );
  } catch (err) {
    console.error('Failed to write admin audit log:', err);
  }
}

export async function createAdminNotification(
  adminId: number | null,
  type: 'info' | 'success' | 'warning' | 'error' | 'security',
  title: string,
  message: string,
  actionUrl: string | null = null
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO admin_notifications (admin_id, type, title, message, action_url) VALUES (?, ?, ?, ?, ?)`,
      [adminId, type, title, message, actionUrl]
    );
  } catch (err) {
    console.error('Failed to create admin notification:', err);
  }
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  try {
    const [rows] = await pool.query<any[]>(
      `SELECT setting_value FROM platform_settings WHERE setting_key = ? LIMIT 1`,
      [key]
    );
    const val = rows[0]?.setting_value;
    return val !== undefined && val !== null && String(val) !== '' ? String(val) : fallback;
  } catch {
    return fallback;
  }
}

export async function getSettingsMap(): Promise<Record<string, string>> {
  const [rows] = await pool.query<any[]>(`SELECT setting_key, setting_value FROM platform_settings`);
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.setting_key] = r.setting_value ?? '';
  }
  return map;
}
