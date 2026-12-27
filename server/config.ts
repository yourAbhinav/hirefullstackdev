import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PROJECT_ROOT = path.basename(__dirname) === 'server' ? path.resolve(__dirname, '..') : __dirname;
export const UPLOADS_DIR = path.join(PROJECT_ROOT, 'uploads');
export const RESUMES_DIR = path.join(UPLOADS_DIR, 'resumes');
export const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || process.env.API_PORT || 4000),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? process.env.DB_PASS ?? '',
    database: process.env.DB_NAME || 'devhire',
  },
  sessionSecret: process.env.SESSION_SECRET || 'devhire-local-dev-secret-change-in-production',
  userCookieName: 'devhire_user_sid',
  adminCookieName: 'devhire_admin_sid',
  sessionTtlMs: 1000 * 60 * 60 * 24 * 30, // 30 days for remember-me
  defaultSessionTtlMs: 1000 * 60 * 60 * 24, // 24 hours
  siteNameFallback: process.env.SITE_NAME || 'DevHire',
  maxResumeBytes: 5 * 1024 * 1024, // 5 MB
};
