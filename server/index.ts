import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { config, DIST_DIR } from './config.js';
import { ensureSchema } from './db.js';
import { attachAuthContext } from './auth.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import developerRoutes from './routes/developer.js';
import companyRoutes from './routes/company.js';
import adminRoutes from './routes/admin.js';

const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api', attachAuthContext);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'devhire-api' });
});

app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/developer', developerRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Serve built React app in production (or when dist/ exists)
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Centralized error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Error]', err?.message || err);
  const status = err?.name === 'MulterError' || String(err?.message || '').includes('resume files') ? 400 : 500;
  res.status(status).json({
    success: false,
    message: status === 400 ? String(err.message) : 'An unexpected server error occurred.',
  });
});

async function start() {
  try {
    await ensureSchema();
    app.listen(config.port, '127.0.0.1', () => {
      console.log(`DevHire API server listening on http://127.0.0.1:${config.port}`);
    });
  } catch (err) {
    console.error('Failed to initialize server:', err);
    process.exit(1);
  }
}

start();
