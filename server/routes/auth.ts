import crypto from 'crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import {
  clearLoginFailures,
  createSession,
  destroySession,
  hashPassword,
  isLoginThrottled,
  recordLoginFailure,
  verifyPassword,
} from '../auth.js';
import {
  asyncHandler,
  buildThrottleKey,
  createAdminNotification,
  getClientIp,
  getSettingsMap,
  isValidEmail,
  logAdminAction,
  normalizeEmail,
  sanitizeText,
} from '../utils.js';

const router = Router();

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      user: req.currentUser || null,
      userCsrfToken: req.userSession?.csrfToken || null,
      admin: req.currentAdmin || null,
      adminCsrfToken: req.adminSession?.csrfToken || null,
    });
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName ?? req.body?.name, 255);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const roleRaw = String(req.body?.role ?? 'developer').toLowerCase();
    const role: 'developer' | 'company' = roleRaw === 'company' ? 'company' : 'developer';
    const companyName = role === 'company' ? sanitizeText(req.body?.company_name ?? fullName, 255) : null;
    const termsAccepted = Boolean(req.body?.termsAccepted ?? req.body?.terms);

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }
    if (!termsAccepted) {
      res.status(400).json({ success: false, message: 'Please accept the Terms of Service and Privacy Policy.' });
      return;
    }

    const settings = await getSettingsMap();
    const minLen = Math.max(6, Number(settings.min_password_length || 8));
    if (password.length < minLen) {
      res.status(400).json({ success: false, message: `Password must be at least ${minLen} characters.` });
      return;
    }

    const [existing] = await pool.query<any[]>(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (existing.length > 0) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const [result] = await pool.query<any>(
      `INSERT INTO users (fullName, email, password, role, provider, company_name, verified, last_login_at)
       VALUES (?, ?, ?, ?, 'password', ?, 0, NOW())`,
      [fullName, email, passwordHash, role, companyName]
    );
    const userId = Number(result.insertId);
    const session = await createSession(req, res, 'user', userId, role, false);

    // Notify active admins
    const [admins] = await pool.query<any[]>(`SELECT id FROM admin_accounts WHERE status = 'active'`);
    for (const a of admins) {
      await createAdminNotification(
        Number(a.id),
        'info',
        'New User Registered',
        `${fullName} (${email}) signed up as a ${role}.`,
        '/admin/users'
      );
    }

    res.status(201).json({
      success: true,
      user: {
        id: userId,
        fullName,
        email,
        role,
        company_name: companyName,
        verified: false,
      },
      csrfToken: session.csrfToken,
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const remember = Boolean(req.body?.remember);
    const ip = getClientIp(req);
    const throttleKey = buildThrottleKey(email || ip, ip);

    const settings = await getSettingsMap();
    const maxAttempts = Math.max(3, Number(settings.max_login_attempts || 5));
    if (await isLoginThrottled(throttleKey, maxAttempts)) {
      res.status(429).json({
        success: false,
        message: 'Too many failed login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ success: false, message: 'Please enter both email and password.' });
      return;
    }

    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, email, password, role, phone, experience, techStack, portfolio_url, company_name, company_description, profile_image, bio, verified, provider
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password))) {
      await recordLoginFailure(throttleKey, email, req);
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    await clearLoginFailures(throttleKey);
    await pool.query(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [user.id]);

    const role = user.role === 'company' ? 'company' : 'developer';
    const session = await createSession(req, res, 'user', Number(user.id), role, remember);

    const { password: _pw, ...safeUser } = user;
    res.json({
      success: true,
      user: { ...safeUser, id: Number(user.id), role, verified: Boolean(user.verified) },
      csrfToken: session.csrfToken,
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await destroySession(req, res, 'user');
    res.json({ success: true });
  })
);

// Admin Authentication (separate scope/cookie so public site stays logged out)
router.post(
  '/admin/login',
  asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const remember = Boolean(req.body?.remember);

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ success: false, message: 'Please enter both email and password.' });
      return;
    }
    if (password === 'admin123' || password === 'Admin@123') {
      res.status(403).json({
        success: false,
        message: 'Default passwords are disabled. Use your assigned secure password.',
      });
      return;
    }

    const [rows] = await pool.query<any[]>(
      `SELECT id, name, email, password, role, status, profile_image, failed_login_attempts, locked_until, last_login_at
       FROM admin_accounts WHERE email = ? LIMIT 1`,
      [email]
    );
    const admin = rows[0];
    if (!admin) {
      res.status(401).json({ success: false, message: 'Invalid admin credentials.' });
      return;
    }
    if (admin.status !== 'active') {
      res.status(403).json({ success: false, message: 'This admin account is not active.' });
      return;
    }
    if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
      res.status(423).json({ success: false, message: 'Account temporarily locked due to failed login attempts.' });
      return;
    }

    const valid = await verifyPassword(password, admin.password);
    if (!valid) {
      const attempts = Number(admin.failed_login_attempts || 0) + 1;
      if (attempts >= 5) {
        await pool.query(
          `UPDATE admin_accounts SET failed_login_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?`,
          [attempts, admin.id]
        );
      } else {
        await pool.query(`UPDATE admin_accounts SET failed_login_attempts = ? WHERE id = ?`, [attempts, admin.id]);
      }
      res.status(401).json({ success: false, message: 'Invalid admin credentials.' });
      return;
    }

    await pool.query(
      `UPDATE admin_accounts SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = ? WHERE id = ?`,
      [getClientIp(req), admin.id]
    );
    const session = await createSession(req, res, 'admin', Number(admin.id), admin.role, remember);
    await logAdminAction(Number(admin.id), 'login', 'admin_account', Number(admin.id), null, { email }, req);

    const { password: _pw, failed_login_attempts: _fa, locked_until: _lu, ...safeAdmin } = admin;
    res.json({
      success: true,
      admin: { ...safeAdmin, id: Number(admin.id) },
      csrfToken: session.csrfToken,
    });
  })
);

router.post(
  '/admin/logout',
  asyncHandler(async (req, res) => {
    if (req.currentAdmin) {
      await logAdminAction(req.currentAdmin.id, 'logout', 'admin_account', req.currentAdmin.id, null, null, req);
    }
    await destroySession(req, res, 'admin');
    res.json({ success: true });
  })
);

router.post(
  '/admin/request-access',
  asyncHandler(async (req, res) => {
    const fullName = sanitizeText(req.body?.full_name ?? req.body?.name, 255);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const note = sanitizeText(req.body?.note, 500);

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 12 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      res.status(400).json({
        success: false,
        message: 'Password must be at least 12 characters with uppercase, lowercase, and a number.',
      });
      return;
    }
    if (['admin123', 'Admin@123', 'password123', 'Password123'].includes(password)) {
      res.status(400).json({ success: false, message: 'Please choose a stronger password.' });
      return;
    }

    const [existingAdmin] = await pool.query<any[]>(`SELECT id FROM admin_accounts WHERE email = ? LIMIT 1`, [email]);
    if (existingAdmin.length > 0) {
      res.status(409).json({ success: false, message: 'An admin account with this email already exists.' });
      return;
    }
    const [pending] = await pool.query<any[]>(
      `SELECT id FROM admin_access_requests WHERE email = ? AND status = 'pending' LIMIT 1`,
      [email]
    );
    if (pending.length > 0) {
      res.status(409).json({ success: false, message: 'A pending request already exists for this email.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const token = crypto.randomBytes(32).toString('hex');
    const ip = getClientIp(req);

    await pool.query(
      `INSERT INTO admin_access_requests (full_name, email, password_hash, request_note, status, approval_token, token_expires_at, requested_ip)
       VALUES (?, ?, ?, ?, 'pending', ?, DATE_ADD(NOW(), INTERVAL 72 HOUR), ?)`,
      [fullName, email, passwordHash, note, token, ip]
    );

    const [approvers] = await pool.query<any[]>(
      `SELECT id FROM admin_accounts WHERE status = 'active' AND role IN ('super_admin', 'admin')`
    );
    for (const a of approvers) {
      await createAdminNotification(
        Number(a.id),
        'warning',
        'Admin Access Request Pending',
        `${fullName} (${email}) requested admin access.`,
        '/admin/admins'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Your request was submitted. An existing administrator must approve it before you can sign in.',
    });
  })
);

export default router;
