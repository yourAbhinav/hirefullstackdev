import { Router } from 'express';
import { pool } from '../db.js';
import { asyncHandler, getSettingsMap, isValidEmail, normalizeEmail, parseTechStack, sanitizeText } from '../utils.js';
import { config } from '../config.js';

const router = Router();

router.get(
  '/site',
  asyncHandler(async (_req, res) => {
    const settings = await getSettingsMap();
    res.json({
      success: true,
      site: {
        siteName: settings.site_name || config.siteNameFallback,
        siteDescription: settings.site_description || 'Connect with talented full stack developers.',
        contactEmail: settings.contact_email || 'support@devhire.com',
        maintenanceMode: settings.maintenance_mode === '1' || settings.maintenance_mode === 'true',
        phone: '+1 (234) 567-8900',
        address: '123 Tech Street, San Francisco, CA 94102, United States',
      },
    });
  })
);

router.get(
  '/jobs',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const jobType = sanitizeText(req.query.job_type, 40);
    const workMode = sanitizeText(req.query.work_mode, 40);
    const experience = sanitizeText(req.query.experience, 50);
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12) || 12));
    const offset = (page - 1) * limit;

    const where = ["j.status = 'active'"];
    const params: unknown[] = [];

    if (featured) {
      where.push('j.featured = 1');
    }
    if (search) {
      where.push('(j.title LIKE ? OR j.description LIKE ? OR j.tech_stack LIKE ? OR u.company_name LIKE ? OR j.location LIKE ?)');
      const pat = `%${search}%`;
      params.push(pat, pat, pat, pat, pat);
    }
    if (jobType) {
      where.push('j.job_type = ?');
      params.push(jobType);
    }
    if (workMode) {
      where.push('j.work_mode = ?');
      params.push(workMode);
    }
    if (experience) {
      where.push('j.experience_level LIKE ?');
      params.push(`%${experience}%`);
    }

    const whereSql = where.join(' AND ');
    const [countRows] = await pool.query<any[]>(
      `SELECT COUNT(*) AS total FROM jobs j LEFT JOIN users u ON u.id = j.company_id WHERE ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await pool.query<any[]>(
      `SELECT j.id, j.title, j.company_id, j.description, j.requirements, j.salary_min, j.salary_max,
              j.experience_level, j.job_type, j.work_mode, j.location, j.tech_stack,
              j.applications_count, j.status, j.featured, j.created_at,
              COALESCE(u.company_name, u.fullName, 'Company') AS company_name,
              COALESCE(u.profile_image, '') AS company_photo
       FROM jobs j
       LEFT JOIN users u ON u.id = j.company_id
       WHERE ${whereSql}
       ORDER BY j.featured DESC, j.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const jobs = rows.map((row) => ({
      ...row,
      id: Number(row.id),
      company_id: Number(row.company_id),
      featured: Boolean(row.featured),
      tech_stack_list: parseTechStack(row.tech_stack),
    }));

    res.json({
      success: true,
      jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

router.get(
  '/jobs/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    const [rows] = await pool.query<any[]>(
      `SELECT j.id, j.title, j.company_id, j.description, j.requirements, j.salary_min, j.salary_max,
              j.experience_level, j.job_type, j.work_mode, j.location, j.tech_stack,
              j.applications_count, j.status, j.featured, j.created_at,
              COALESCE(u.company_name, u.fullName, 'Company') AS company_name,
              COALESCE(u.company_description, '') AS company_description
       FROM jobs j
       LEFT JOIN users u ON u.id = j.company_id
       WHERE j.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }
    const job = rows[0];
    res.json({
      success: true,
      job: {
        ...job,
        id: Number(job.id),
        company_id: Number(job.company_id),
        featured: Boolean(job.featured),
        tech_stack_list: parseTechStack(job.tech_stack),
      },
    });
  })
);

router.get(
  '/developers',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const tech = sanitizeText(req.query.tech, 80);
    const experience = sanitizeText(req.query.experience, 50);
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12) || 12));
    const offset = (page - 1) * limit;

    const where = ["role = 'developer'"];
    const params: unknown[] = [];

    if (search) {
      where.push('(fullName LIKE ? OR techStack LIKE ? OR bio LIKE ?)');
      const pat = `%${search}%`;
      params.push(pat, pat, pat);
    }
    if (tech) {
      where.push('techStack LIKE ?');
      params.push(`%${tech}%`);
    }
    if (experience) {
      where.push('experience LIKE ?');
      params.push(`%${experience}%`);
    }

    const whereSql = where.join(' AND ');
    const [countRows] = await pool.query<any[]>(`SELECT COUNT(*) AS total FROM users WHERE ${whereSql}`, params);
    const total = Number(countRows[0]?.total ?? 0);

    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, experience, techStack, portfolio_url, profile_image, bio, verified, created_at
       FROM users WHERE ${whereSql} ORDER BY verified DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const developers = rows.map((row) => ({
      ...row,
      id: Number(row.id),
      verified: Boolean(row.verified),
      tech_stack_list: parseTechStack(row.techStack),
    }));

    res.json({
      success: true,
      developers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

router.get(
  '/technologies',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query<any[]>(`SELECT id, name, icon, category FROM technologies ORDER BY category, name`);
    res.json({ success: true, technologies: rows });
  })
);

router.get(
  '/testimonials',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query<any[]>(
      `SELECT t.id, t.text, t.rating, t.user_type, t.featured, t.created_at,
              u.fullName AS name, u.company_name, u.profile_image
       FROM testimonials t
       INNER JOIN users u ON u.id = t.user_id
       ORDER BY t.featured DESC, t.created_at DESC
       LIMIT 12`
    );
    res.json({ success: true, testimonials: rows });
  })
);

router.post(
  '/contact',
  asyncHandler(async (req, res) => {
    const fullName = sanitizeText(req.body?.full_name ?? req.body?.name, 255);
    const email = normalizeEmail(req.body?.email);
    const subject = sanitizeText(req.body?.subject, 255);
    const message = sanitizeText(req.body?.message, 5000);

    if (!fullName || !email || !subject || !message) {
      res.status(400).json({ success: false, message: 'Please fill in all fields.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }

    const userId = req.currentUser?.id ?? null;
    await pool.query(
      `INSERT INTO contact_messages (user_id, full_name, email, subject, message, status) VALUES (?, ?, ?, ?, ?, 'new')`,
      [userId, fullName, email, subject, message]
    );

    res.status(201).json({
      success: true,
      message: 'Thank you for contacting us. We will get back to you shortly.',
    });
  })
);

export default router;
