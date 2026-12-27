import { Router } from 'express';
import { pool } from '../db.js';
import { requireDeveloper } from '../auth.js';
import { resumeUpload } from '../uploads.js';
import { asyncHandler, createAdminNotification, isValidEmail, normalizeEmail, parseTechStack, sanitizeText } from '../utils.js';

const router = Router();
router.use(requireDeveloper);

router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, email, phone, experience, techStack, portfolio_url, bio, profile_image, role, verified, created_at, updated_at
       FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    const profile = rows[0];
    res.json({
      success: true,
      profile: profile
        ? { ...profile, id: Number(profile.id), verified: Boolean(profile.verified), tech_stack_list: parseTechStack(profile.techStack) }
        : null,
    });
  })
);

router.put(
  '/profile',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const fullName = sanitizeText(req.body?.fullName, 255);
    const phone = sanitizeText(req.body?.phone, 20);
    const experience = sanitizeText(req.body?.experience, 50);
    const techStack = sanitizeText(Array.isArray(req.body?.techStack) ? req.body.techStack.join(', ') : req.body?.techStack, 1000);
    const portfolioUrl = sanitizeText(req.body?.portfolio_url, 255);
    const bio = sanitizeText(req.body?.bio, 3000);

    if (fullName.length < 2) {
      res.status(400).json({ success: false, message: 'Full name is required.' });
      return;
    }

    await pool.query(
      `UPDATE users SET fullName = ?, phone = ?, experience = ?, techStack = ?, portfolio_url = ?, bio = ?, updated_at = NOW() WHERE id = ?`,
      [fullName, phone || null, experience || null, techStack || null, portfolioUrl || null, bio || null, userId]
    );

    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, email, phone, experience, techStack, portfolio_url, bio, profile_image, role, verified
       FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    res.json({
      success: true,
      message: 'Profile updated successfully.',
      profile: { ...rows[0], id: Number(rows[0].id), verified: Boolean(rows[0].verified) },
    });
  })
);

router.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const [rows] = await pool.query<any[]>(
      `SELECT a.id, a.full_name, a.email, a.phone, a.experience, a.tech_stack, a.job_position,
              a.portfolio_url, a.message, a.resume_path, a.job_id, a.status, a.interview_date,
              a.rating, a.feedback, a.created_at, a.updated_at,
              j.title AS job_title, COALESCE(c.company_name, c.fullName, 'Company') AS company_name
       FROM applications a
       LEFT JOIN jobs j ON j.id = a.job_id
       LEFT JOIN users c ON c.id = j.company_id
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC`,
      [userId]
    );
    res.json({ success: true, applications: rows });
  })
);

router.post(
  '/applications',
  resumeUpload.single('resume'),
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const fullName = sanitizeText(req.body?.full_name || req.currentUser!.fullName, 255);
    const email = normalizeEmail(req.body?.email || req.currentUser!.email);
    const phone = sanitizeText(req.body?.phone, 20);
    const experience = sanitizeText(req.body?.experience, 50);
    const techStack = sanitizeText(req.body?.tech_stack, 255);
    const portfolioUrl = sanitizeText(req.body?.portfolio_url, 255);
    const message = sanitizeText(req.body?.message, 5000);
    const rawJobId = req.body?.job_id ? Number(req.body.job_id) : null;
    let jobId: number | null = rawJobId && Number.isInteger(rawJobId) && rawJobId > 0 ? rawJobId : null;
    let jobPosition = sanitizeText(req.body?.job_position, 255) || 'General Application';

    if (!fullName || !isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Valid name and email are required.' });
      return;
    }

    if (jobId !== null) {
      const [jobs] = await pool.query<any[]>(`SELECT id, title, status FROM jobs WHERE id = ? LIMIT 1`, [jobId]);
      if (jobs.length === 0 || jobs[0].status !== 'active') {
        jobId = null;
      } else {
        jobPosition = jobs[0].title;
      }
    }

    const resumePath = req.file ? `uploads/resumes/${req.file.filename}` : null;

    const [result] = await pool.query<any>(
      `INSERT INTO applications
        (full_name, email, phone, experience, tech_stack, job_position, portfolio_url, message, resume_path, job_id, user_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [fullName, email, phone || null, experience || null, techStack || null, jobPosition, portfolioUrl || null, message || null, resumePath, jobId, userId]
    );

    if (jobId !== null) {
      await pool.query(`UPDATE jobs SET applications_count = applications_count + 1 WHERE id = ?`, [jobId]);
    }

    const [admins] = await pool.query<any[]>(`SELECT id FROM admin_accounts WHERE status = 'active'`);
    for (const a of admins) {
      await createAdminNotification(
        Number(a.id),
        'info',
        'New Job Application',
        `${fullName} applied for ${jobPosition}.`,
        '/admin/applications'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully!',
      applicationId: Number(result.insertId),
    });
  })
);

router.delete(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: 'Invalid application ID.' });
      return;
    }

    const [rows] = await pool.query<any[]>(`SELECT id, job_id FROM applications WHERE id = ? AND user_id = ? LIMIT 1`, [id, userId]);
    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Application not found.' });
      return;
    }

    await pool.query(`DELETE FROM applications WHERE id = ? AND user_id = ?`, [id, userId]);
    if (rows[0].job_id) {
      await pool.query(`UPDATE jobs SET applications_count = GREATEST(0, applications_count - 1) WHERE id = ?`, [rows[0].job_id]);
    }

    res.json({ success: true, message: 'Application withdrawn.' });
  })
);

router.get(
  '/saved-jobs',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const [rows] = await pool.query<any[]>(
      `SELECT j.id, j.title, j.location, j.job_type, j.work_mode, j.salary_min, j.salary_max,
              j.experience_level, j.tech_stack, j.status, j.featured, sj.created_at AS saved_at,
              COALESCE(u.company_name, u.fullName, 'Company') AS company_name
       FROM saved_jobs sj
       INNER JOIN jobs j ON j.id = sj.job_id
       LEFT JOIN users u ON u.id = j.company_id
       WHERE sj.user_id = ?
       ORDER BY sj.created_at DESC`,
      [userId]
    );
    res.json({
      success: true,
      savedJobs: rows.map((r) => ({ ...r, id: Number(r.id), tech_stack_list: parseTechStack(r.tech_stack) })),
    });
  })
);

router.post(
  '/saved-jobs/:jobId',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }
    await pool.query(`INSERT IGNORE INTO saved_jobs (user_id, job_id) VALUES (?, ?)`, [userId, jobId]);
    res.status(201).json({ success: true, message: 'Job saved.' });
  })
);

router.delete(
  '/saved-jobs/:jobId',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const jobId = Number(req.params.jobId);
    await pool.query(`DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?`, [userId, jobId]);
    res.json({ success: true, message: 'Job removed from saved list.' });
  })
);

router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const userId = req.currentUser!.id;
    const [rows] = await pool.query<any[]>(
      `SELECT m.id, m.sender_id, m.receiver_id, m.subject, m.message, m.read_status, m.created_at,
              s.fullName AS sender_name, r.fullName AS receiver_name
       FROM messages m
       LEFT JOIN users s ON s.id = m.sender_id
       LEFT JOIN users r ON r.id = m.receiver_id
       WHERE m.receiver_id = ? OR m.sender_id = ?
       ORDER BY m.created_at DESC LIMIT 50`,
      [userId, userId]
    );
    res.json({ success: true, messages: rows });
  })
);

export default router;
