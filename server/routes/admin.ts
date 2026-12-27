import path from 'path';
import fs from 'fs';
import { Router } from 'express';
import { pool } from '../db.js';
import { hashPassword, requireAdmin, requireSuperAdmin } from '../auth.js';
import {
  asyncHandler,
  formatFileSize,
  getMimeType,
  getSettingsMap,
  isValidEmail,
  logAdminAction,
  normalizeEmail,
  parseTechStack,
  resolveResumePath,
  resumeExistsOnDisk,
  sanitizeText,
  sendCsv,
} from '../utils.js';

const router = Router();
router.use(requireAdmin);

// Dashboard overview
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [[totalUsers]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM users`);
    const [[activeUsers]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM users WHERE verified = 1`);
    const [[totalApps]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM applications`);
    const [[pendingApps]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM applications WHERE status = 'pending'`);
    const [[totalJobs]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM jobs`);
    const [[activeJobs]] = await pool.query<any[]>(`SELECT COUNT(*) AS count FROM jobs WHERE status = 'active'`);
    const [[totalResumes]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS count FROM applications WHERE resume_path IS NOT NULL AND resume_path != ''`
    );

    const [recentApplications] = await pool.query<any[]>(
      `SELECT id, full_name, email, job_position, status, resume_path, created_at FROM applications ORDER BY created_at DESC LIMIT 6`
    );
    const [recentUsers] = await pool.query<any[]>(
      `SELECT id, fullName, email, role, verified, created_at FROM users ORDER BY created_at DESC LIMIT 6`
    );
    const [recentJobs] = await pool.query<any[]>(
      `SELECT id, title, company_id, status, applications_count, created_at FROM jobs ORDER BY created_at DESC LIMIT 6`
    );
    const [monthlyUsers] = await pool.query<any[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) GROUP BY month ORDER BY month`
    );
    const [monthlyApplications] = await pool.query<any[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count FROM applications WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) GROUP BY month ORDER BY month`
    );
    const [statusBreakdown] = await pool.query<any[]>(
      `SELECT status, COUNT(*) AS count FROM applications GROUP BY status`
    );

    res.json({
      success: true,
      stats: {
        totalUsers: Number(totalUsers?.count ?? 0),
        activeUsers: Number(activeUsers?.count ?? 0),
        totalApplications: Number(totalApps?.count ?? 0),
        pendingApplications: Number(pendingApps?.count ?? 0),
        totalJobs: Number(totalJobs?.count ?? 0),
        activeJobs: Number(activeJobs?.count ?? 0),
        totalResumes: Number(totalResumes?.count ?? 0),
      },
      recentApplications,
      recentUsers,
      recentJobs,
      monthlyUsers: monthlyUsers.map((r) => ({ month: r.month, count: Number(r.count) })),
      monthlyApplications: monthlyApplications.map((r) => ({ month: r.month, count: Number(r.count) })),
      statusBreakdown: statusBreakdown.map((r) => ({ status: r.status, count: Number(r.count) })),
    });
  })
);

// Notifications
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const adminId = req.currentAdmin!.id;
    const [[unread]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS count FROM admin_notifications WHERE admin_id = ? AND is_read = FALSE`,
      [adminId]
    );
    const [notifications] = await pool.query<any[]>(
      `SELECT id, type, title, message, action_url, is_read, created_at FROM admin_notifications WHERE admin_id = ? ORDER BY created_at DESC LIMIT 15`,
      [adminId]
    );
    res.json({
      success: true,
      unreadCount: Number(unread?.count ?? 0),
      notifications: notifications.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
    });
  })
);

router.post(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    await pool.query(`UPDATE admin_notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND admin_id = ?`, [
      Number(req.params.id),
      req.currentAdmin!.id,
    ]);
    res.json({ success: true });
  })
);

router.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await pool.query(`UPDATE admin_notifications SET is_read = TRUE, read_at = NOW() WHERE admin_id = ? AND is_read = FALSE`, [
      req.currentAdmin!.id,
    ]);
    res.json({ success: true });
  })
);

// Users management
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const role = sanitizeText(req.query.role, 30);
    const status = sanitizeText(req.query.status, 30);
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20) || 20));
    const offset = (page - 1) * limit;

    const where = ['1=1'];
    const params: unknown[] = [];
    if (search) {
      where.push('(fullName LIKE ? OR email LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (role) {
      where.push('role = ?');
      params.push(role);
    }
    if (status === 'verified') {
      where.push('verified = 1');
    } else if (status === 'unverified') {
      where.push('verified = 0');
    }
    const whereSql = where.join(' AND ');

    const [[countRow]] = await pool.query<any[]>(`SELECT COUNT(*) AS total FROM users WHERE ${whereSql}`, params);
    const total = Number(countRow?.total ?? 0);
    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, email, role, provider, verified, profile_image, phone, experience, techStack, company_name, last_login_at, created_at
       FROM users WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      users: rows.map((u) => ({ ...u, id: Number(u.id), verified: Boolean(u.verified) })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

router.get(
  '/users/export',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const role = sanitizeText(req.query.role, 30);
    const status = sanitizeText(req.query.status, 30);

    const where = ['1=1'];
    const params: unknown[] = [];
    if (search) {
      where.push('(fullName LIKE ? OR email LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (role) {
      where.push('role = ?');
      params.push(role);
    }
    if (status === 'verified') where.push('verified = 1');
    else if (status === 'unverified') where.push('verified = 0');

    const [rows] = await pool.query<any[]>(
      `SELECT id, fullName, email, role, phone, experience, techStack, company_name, verified, provider, created_at
       FROM users WHERE ${where.join(' AND ')} ORDER BY created_at DESC`,
      params
    );

    sendCsv(
      res,
      `devhire-users-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Name', 'Email', 'Role', 'Phone', 'Experience', 'Tech Stack', 'Company', 'Verified', 'Provider', 'Created At'],
      rows.map((r) => [
        r.id,
        r.fullName,
        r.email,
        r.role,
        r.phone ?? '',
        r.experience ?? '',
        r.techStack ?? '',
        r.company_name ?? '',
        r.verified ? 'Yes' : 'No',
        r.provider ?? '',
        r.created_at ?? '',
      ])
    );
  })
);

router.post(
  '/users',
  asyncHandler(async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 255);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const role = req.body?.role === 'company' ? 'company' : 'developer';
    const verified = Boolean(req.body?.verified);
    const phone = sanitizeText(req.body?.phone, 20);
    const companyName = role === 'company' ? sanitizeText(req.body?.company_name || fullName, 255) : null;

    if (!fullName || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ success: false, message: 'Name, valid email, and 8+ character password are required.' });
      return;
    }

    const [existing] = await pool.query<any[]>(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (existing.length > 0) {
      res.status(409).json({ success: false, message: 'Email already exists.' });
      return;
    }

    const hash = await hashPassword(password);
    const [result] = await pool.query<any>(
      `INSERT INTO users (fullName, email, password, role, phone, company_name, verified, provider) VALUES (?, ?, ?, ?, ?, ?, ?, 'password')`,
      [fullName, email, hash, role, phone || null, companyName, verified ? 1 : 0]
    );
    await logAdminAction(req.currentAdmin!.id, 'create_user', 'user', Number(result.insertId), null, { email, role }, req);
    res.status(201).json({ success: true, id: Number(result.insertId), message: 'User created.' });
  })
);

router.put(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const fullName = sanitizeText(req.body?.fullName, 255);
    const role = req.body?.role === 'company' ? 'company' : 'developer';
    const verified = Boolean(req.body?.verified);
    const phone = sanitizeText(req.body?.phone, 20);
    const experience = sanitizeText(req.body?.experience, 50);

    await pool.query(
      `UPDATE users SET fullName = COALESCE(NULLIF(?, ''), fullName), role = ?, verified = ?, phone = ?, experience = ?, updated_at = NOW() WHERE id = ?`,
      [fullName, role, verified ? 1 : 0, phone || null, experience || null, id]
    );
    await logAdminAction(req.currentAdmin!.id, 'update_user', 'user', id, null, { role, verified }, req);
    res.json({ success: true, message: 'User updated.' });
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await pool.query(`DELETE FROM users WHERE id = ?`, [id]);
    await logAdminAction(req.currentAdmin!.id, 'delete_user', 'user', id, null, null, req);
    res.json({ success: true, message: 'User deleted.' });
  })
);

// Jobs management
router.get(
  '/jobs',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const status = sanitizeText(req.query.status, 30);
    const where = ['1=1'];
    const params: unknown[] = [];

    if (search) {
      where.push('(j.title LIKE ? OR u.company_name LIKE ? OR j.location LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      where.push('j.status = ?');
      params.push(status);
    }

    const [rows] = await pool.query<any[]>(
      `SELECT j.*, COALESCE(u.company_name, u.fullName, 'Company') AS company_name
       FROM jobs j LEFT JOIN users u ON u.id = j.company_id
       WHERE ${where.join(' AND ')} ORDER BY j.created_at DESC`,
      params
    );
    res.json({
      success: true,
      jobs: rows.map((r) => ({ ...r, id: Number(r.id), featured: Boolean(r.featured), tech_stack_list: parseTechStack(r.tech_stack) })),
    });
  })
);

router.post(
  '/jobs',
  asyncHandler(async (req, res) => {
    let companyId = Number(req.body?.company_id || 0);
    if (!companyId) {
      const [companies] = await pool.query<any[]>(`SELECT id FROM users WHERE role = 'company' ORDER BY id ASC LIMIT 1`);
      companyId = Number(companies[0]?.id || 0);
    }
    if (!companyId) {
      res.status(400).json({ success: false, message: 'No company account found to attach this job to.' });
      return;
    }

    const title = sanitizeText(req.body?.title, 255);
    const description = sanitizeText(req.body?.description, 8000);
    const requirements = sanitizeText(req.body?.requirements, 5000);
    const salaryMin = req.body?.salary_min ? Number(req.body.salary_min) : null;
    const salaryMax = req.body?.salary_max ? Number(req.body.salary_max) : null;
    const experienceLevel = sanitizeText(req.body?.experience_level, 50);
    const jobType = ['full-time', 'part-time', 'contract', 'freelance'].includes(req.body?.job_type) ? req.body.job_type : 'full-time';
    const workMode = ['remote', 'hybrid', 'on-site'].includes(req.body?.work_mode) ? req.body.work_mode : 'remote';
    const location = sanitizeText(req.body?.location, 255);
    const techStack = sanitizeText(req.body?.tech_stack, 1000);
    const status = ['active', 'inactive', 'closed'].includes(req.body?.status) ? req.body.status : 'active';
    const featured = Boolean(req.body?.featured);

    if (!title || !description || !requirements) {
      res.status(400).json({ success: false, message: 'Title, description, and requirements are required.' });
      return;
    }

    const [result] = await pool.query<any>(
      `INSERT INTO jobs (title, company_id, description, requirements, salary_min, salary_max, experience_level, job_type, work_mode, location, tech_stack, status, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, companyId, description, requirements, salaryMin, salaryMax, experienceLevel || null, jobType, workMode, location || null, techStack || null, status, featured ? 1 : 0]
    );
    await logAdminAction(req.currentAdmin!.id, 'create_job', 'job', Number(result.insertId), null, { title }, req);
    res.status(201).json({ success: true, id: Number(result.insertId), message: 'Job created.' });
  })
);

router.put(
  '/jobs/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const title = sanitizeText(req.body?.title, 255);
    const description = sanitizeText(req.body?.description, 8000);
    const requirements = sanitizeText(req.body?.requirements, 5000);
    const salaryMin = req.body?.salary_min ? Number(req.body.salary_min) : null;
    const salaryMax = req.body?.salary_max ? Number(req.body.salary_max) : null;
    const experienceLevel = sanitizeText(req.body?.experience_level, 50);
    const jobType = ['full-time', 'part-time', 'contract', 'freelance'].includes(req.body?.job_type) ? req.body.job_type : 'full-time';
    const workMode = ['remote', 'hybrid', 'on-site'].includes(req.body?.work_mode) ? req.body.work_mode : 'remote';
    const location = sanitizeText(req.body?.location, 255);
    const techStack = sanitizeText(req.body?.tech_stack, 1000);
    const status = ['active', 'inactive', 'closed'].includes(req.body?.status) ? req.body.status : 'active';
    const featured = Boolean(req.body?.featured);

    await pool.query(
      `UPDATE jobs SET title=?, description=?, requirements=?, salary_min=?, salary_max=?, experience_level=?, job_type=?, work_mode=?, location=?, tech_stack=?, status=?, featured=?, updated_at=NOW() WHERE id=?`,
      [title, description, requirements, salaryMin, salaryMax, experienceLevel || null, jobType, workMode, location || null, techStack || null, status, featured ? 1 : 0, id]
    );
    await logAdminAction(req.currentAdmin!.id, 'update_job', 'job', id, null, { title, status, featured }, req);
    res.json({ success: true, message: 'Job updated.' });
  })
);

router.delete(
  '/jobs/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await pool.query(`DELETE FROM jobs WHERE id = ?`, [id]);
    await logAdminAction(req.currentAdmin!.id, 'delete_job', 'job', id, null, null, req);
    res.json({ success: true, message: 'Job deleted.' });
  })
);

// Applications management
function buildApplicationWhere(query: Record<string, any>): { whereSql: string; params: unknown[] } {
  const exportAll = Boolean(query.all);
  const search = sanitizeText(query.search, 120);
  const status = sanitizeText(query.status, 30);
  const dateRange = sanitizeText(query.date_range, 30);
  const jobId = Number(query.job_id || 0);

  const where = ['1=1'];
  const params: unknown[] = [];

  if (!exportAll && search) {
    where.push('(a.full_name LIKE ? OR a.email LIKE ? OR a.job_position LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (!exportAll && status) {
    where.push('a.status = ?');
    params.push(status);
  }
  if (!exportAll && jobId > 0) {
    where.push('a.job_id = ?');
    params.push(jobId);
  }
  if (!exportAll && dateRange) {
    if (dateRange === 'today') where.push('DATE(a.created_at) = CURDATE()');
    else if (dateRange === 'week') where.push('a.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    else if (dateRange === 'month') where.push('a.created_at >= DATE_SUB(NOW(), INTERVAL 1 MONTH)');
    else if (dateRange === 'quarter') where.push('a.created_at >= DATE_SUB(NOW(), INTERVAL 3 MONTH)');
  }

  return { whereSql: where.join(' AND '), params };
}

router.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25) || 25));
    const offset = (page - 1) * limit;
    const { whereSql, params } = buildApplicationWhere(req.query);

    const [[countRow]] = await pool.query<any[]>(`SELECT COUNT(*) AS total FROM applications a WHERE ${whereSql}`, params);
    const total = Number(countRow?.total ?? 0);

    const [rows] = await pool.query<any[]>(
      `SELECT a.*, u.fullName AS user_name, u.email AS user_email, j.title AS job_title
       FROM applications a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN jobs j ON a.job_id = j.id
       WHERE ${whereSql}
       ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const statusCounts: Record<string, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      interview: 0,
      reviewed: 0,
      shortlisted: 0,
    };
    const [counts] = await pool.query<any[]>(`SELECT status, COUNT(*) AS count FROM applications GROUP BY status`);
    for (const c of counts) {
      statusCounts[c.status] = Number(c.count);
    }

    const [jobs] = await pool.query<any[]>(`SELECT id, title FROM jobs ORDER BY title ASC`);

    res.json({
      success: true,
      applications: rows.map((r) => ({ ...r, id: Number(r.id), has_resume_file: resumeExistsOnDisk(r.resume_path) })),
      statusCounts,
      jobs,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

router.get(
  '/applications/export',
  asyncHandler(async (req, res) => {
    const { whereSql, params } = buildApplicationWhere(req.query);
    const [rows] = await pool.query<any[]>(
      `SELECT a.id, a.full_name, a.email, a.phone, a.experience, a.tech_stack, a.job_position,
              j.title AS job_title, a.status, a.portfolio_url, a.resume_path, a.admin_notes,
              a.interview_date, a.rating, a.feedback, a.created_at
       FROM applications a
       LEFT JOIN jobs j ON a.job_id = j.id
       WHERE ${whereSql}
       ORDER BY a.created_at DESC`,
      params
    );

    sendCsv(
      res,
      `devhire-applications-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Applicant Name', 'Applicant Email', 'Phone', 'Experience', 'Tech Stack', 'Position', 'Job Title', 'Status', 'Portfolio URL', 'Resume Path', 'Admin Notes', 'Interview Date', 'Rating', 'Feedback', 'Applied At'],
      rows.map((r) => [
        r.id,
        r.full_name,
        r.email,
        r.phone ?? '',
        r.experience ?? '',
        r.tech_stack ?? '',
        r.job_position ?? '',
        r.job_title ?? '',
        r.status ?? '',
        r.portfolio_url ?? '',
        r.resume_path ?? '',
        r.admin_notes ?? '',
        r.interview_date ?? '',
        r.rating ?? '',
        r.feedback ?? '',
        r.created_at ?? '',
      ])
    );
  })
);

router.patch(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const allowed = ['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'];
    const status = String(req.body?.status ?? '');
    const adminNotes = req.body?.admin_notes !== undefined ? sanitizeText(req.body.admin_notes, 4000) : undefined;
    const interviewDate = req.body?.interview_date !== undefined ? sanitizeText(req.body.interview_date, 40) : undefined;
    const rating = req.body?.rating !== undefined ? (req.body.rating ? Math.min(5, Math.max(1, Number(req.body.rating))) : null) : undefined;
    const feedback = req.body?.feedback !== undefined ? sanitizeText(req.body.feedback, 4000) : undefined;

    if (status && !allowed.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status value.' });
      return;
    }

    const sets: string[] = ['updated_at = NOW()'];
    const params: unknown[] = [];
    if (status) {
      sets.push('status = ?');
      params.push(status);
    }
    if (adminNotes !== undefined) {
      sets.push('admin_notes = ?');
      params.push(adminNotes || null);
    }
    if (interviewDate !== undefined) {
      sets.push('interview_date = ?');
      params.push(interviewDate || null);
    }
    if (rating !== undefined) {
      sets.push('rating = ?');
      params.push(rating);
    }
    if (feedback !== undefined) {
      sets.push('feedback = ?');
      params.push(feedback || null);
    }
    params.push(id);

    await pool.query(`UPDATE applications SET ${sets.join(', ')} WHERE id = ?`, params);
    await logAdminAction(req.currentAdmin!.id, 'update_application', 'application', id, null, { status, adminNotes }, req);
    res.json({ success: true, message: 'Application updated.' });
  })
);

router.post(
  '/applications/bulk',
  asyncHandler(async (req, res) => {
    const action = String(req.body?.action ?? '');
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0) : [];
    if (!ids.length) {
      res.status(400).json({ success: false, message: 'Select at least one application.' });
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    const statusMap: Record<string, string> = {
      approve: 'approved',
      reject: 'rejected',
      interview: 'interview',
      review: 'reviewed',
      shortlist: 'shortlisted',
    };

    if (action === 'delete') {
      await pool.query(`DELETE FROM applications WHERE id IN (${placeholders})`, ids);
      await logAdminAction(req.currentAdmin!.id, 'bulk_delete_applications', 'application', null, null, { ids }, req);
      res.json({ success: true, message: `Deleted ${ids.length} application(s).` });
      return;
    }

    const nextStatus = statusMap[action];
    if (!nextStatus) {
      res.status(400).json({ success: false, message: 'Unsupported bulk action.' });
      return;
    }
    await pool.query(`UPDATE applications SET status = ?, updated_at = NOW() WHERE id IN (${placeholders})`, [nextStatus, ...ids]);
    await logAdminAction(req.currentAdmin!.id, `bulk_${action}_applications`, 'application', null, null, { ids, status: nextStatus }, req);
    res.json({ success: true, message: `Updated ${ids.length} application(s) to ${nextStatus}.` });
  })
);

router.delete(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    await pool.query(`DELETE FROM applications WHERE id = ?`, [id]);
    await logAdminAction(req.currentAdmin!.id, 'delete_application', 'application', id, null, null, req);
    res.json({ success: true, message: 'Application deleted.' });
  })
);

// Resumes
router.get(
  '/resumes',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const status = sanitizeText(req.query.status, 30);
    const where = ["a.resume_path IS NOT NULL AND a.resume_path != ''"];
    const params: unknown[] = [];

    if (search) {
      where.push('(a.full_name LIKE ? OR a.email LIKE ? OR a.job_position LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      where.push('a.status = ?');
      params.push(status);
    }

    const [rows] = await pool.query<any[]>(
      `SELECT a.id, a.full_name, a.email, a.job_position, a.status, a.resume_path, a.created_at
       FROM applications a WHERE ${where.join(' AND ')} ORDER BY a.created_at DESC`,
      params
    );

    const resumes = rows.map((r) => {
      const fullPath = resolveResumePath(r.resume_path);
      const exists = Boolean(fullPath && fs.existsSync(fullPath));
      const sizeBytes = exists && fullPath ? fs.statSync(fullPath).size : 0;
      return {
        ...r,
        id: Number(r.id),
        filename: path.basename(String(r.resume_path)),
        exists,
        file_extension: path.extname(String(r.resume_path)).replace('.', '').toLowerCase(),
        file_size: exists ? formatFileSize(sizeBytes) : 'Missing',
      };
    });

    res.json({ success: true, resumes });
  })
);

router.get(
  '/resumes/:appId/file',
  asyncHandler(async (req, res) => {
    const appId = Number(req.params.appId);
    const preview = req.query.preview === '1';

    const [rows] = await pool.query<any[]>(`SELECT full_name, resume_path FROM applications WHERE id = ? LIMIT 1`, [appId]);
    if (rows.length === 0 || !rows[0].resume_path) {
      res.status(404).json({ success: false, message: 'Resume not found.' });
      return;
    }
    const fullPath = resolveResumePath(rows[0].resume_path);
    if (!fullPath || !fs.existsSync(fullPath)) {
      res.status(404).json({ success: false, message: 'Resume file not found on server.' });
      return;
    }

    await logAdminAction(req.currentAdmin!.id, 'download_resume', 'application', appId, null, { preview }, req);
    const mime = getMimeType(fullPath);
    const fileName = path.basename(fullPath).replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `${preview && mime === 'application/pdf' ? 'inline' : 'attachment'}; filename="${fileName}"`);
    fs.createReadStream(fullPath).pipe(res);
  })
);

// Admin accounts & access requests (Super Admin only)
router.get(
  '/admins',
  requireSuperAdmin,
  asyncHandler(async (_req, res) => {
    const [admins] = await pool.query<any[]>(
      `SELECT id, name, email, role, status, last_login_at, last_login_ip, created_at FROM admin_accounts ORDER BY created_at DESC`
    );
    const [requests] = await pool.query<any[]>(
      `SELECT id, full_name, email, request_note, requested_ip, approval_token, token_expires_at, created_at
       FROM admin_access_requests WHERE status = 'pending' ORDER BY created_at DESC`
    );
    const [activity] = await pool.query<any[]>(
      `SELECT al.id, al.action, al.entity_id, al.created_at, a.name AS actor_name
       FROM admin_audit_logs al LEFT JOIN admin_accounts a ON al.admin_id = a.id
       WHERE al.entity_type IN ('admin_account', 'admin_access_request')
       ORDER BY al.created_at DESC LIMIT 8`
    );
    res.json({ success: true, admins, pendingRequests: requests, activity });
  })
);

router.post(
  '/admins',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const name = sanitizeText(req.body?.name, 255);
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');
    const role = req.body?.role === 'super_admin' ? 'super_admin' : 'admin';

    if (!name || !isValidEmail(email) || password.length < 10) {
      res.status(400).json({ success: false, message: 'Name, valid email, and 10+ character password are required.' });
      return;
    }
    const [existing] = await pool.query<any[]>(`SELECT id FROM admin_accounts WHERE email = ? LIMIT 1`, [email]);
    if (existing.length > 0) {
      res.status(409).json({ success: false, message: 'Admin email already exists.' });
      return;
    }

    const hash = await hashPassword(password);
    const [result] = await pool.query<any>(
      `INSERT INTO admin_accounts (name, email, password, role, status) VALUES (?, ?, ?, ?, 'active')`,
      [name, email, hash, role]
    );
    await logAdminAction(req.currentAdmin!.id, 'create_admin', 'admin_account', Number(result.insertId), null, { email, role }, req);
    res.status(201).json({ success: true, id: Number(result.insertId), message: 'Admin account created.' });
  })
);

router.put(
  '/admins/:id',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const status = ['active', 'inactive', 'suspended'].includes(req.body?.status) ? req.body.status : 'active';
    const role = req.body?.role === 'super_admin' ? 'super_admin' : 'admin';
    if (id === req.currentAdmin!.id && status !== 'active') {
      res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
      return;
    }
    await pool.query(`UPDATE admin_accounts SET role = ?, status = ? WHERE id = ?`, [role, status, id]);
    await logAdminAction(req.currentAdmin!.id, 'update_admin', 'admin_account', id, null, { role, status }, req);
    res.json({ success: true, message: 'Admin account updated.' });
  })
);

router.patch(
  '/admins/:id/password',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const password = String(req.body?.password ?? '');
    if (password.length < 10) {
      res.status(400).json({ success: false, message: 'Password must be at least 10 characters.' });
      return;
    }
    const hash = await hashPassword(password);
    await pool.query(`UPDATE admin_accounts SET password = ? WHERE id = ?`, [hash, id]);
    await logAdminAction(req.currentAdmin!.id, 'change_admin_password', 'admin_account', id, null, null, req);
    res.json({ success: true, message: 'Admin password updated.' });
  })
);

router.post(
  '/access-requests/:token/approve',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const token = String(req.params.token);
    const [rows] = await pool.query<any[]>(
      `SELECT * FROM admin_access_requests WHERE approval_token = ? AND status = 'pending' AND token_expires_at > NOW() LIMIT 1`,
      [token]
    );
    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Request not found or expired.' });
      return;
    }
    const r = rows[0];
    const [result] = await pool.query<any>(
      `INSERT INTO admin_accounts (name, email, password, role, status) VALUES (?, ?, ?, 'admin', 'active')`,
      [r.full_name, r.email, r.password_hash]
    );
    await pool.query(`UPDATE admin_access_requests SET status = 'approved', reviewed_by = ?, reviewed_at = NOW() WHERE id = ?`, [
      req.currentAdmin!.id,
      r.id,
    ]);
    await logAdminAction(req.currentAdmin!.id, 'approve_admin_request', 'admin_access_request', Number(r.id), null, { email: r.email, new_admin_id: Number(result.insertId) }, req);
    res.json({ success: true, message: 'Admin access request approved.' });
  })
);

router.post(
  '/access-requests/:token/reject',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const token = String(req.params.token);
    await pool.query(`UPDATE admin_access_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = NOW() WHERE approval_token = ? AND status = 'pending'`, [
      req.currentAdmin!.id,
      token,
    ]);
    res.json({ success: true, message: 'Admin access request rejected.' });
  })
);

// Analytics
router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.start_date || ''))
      ? String(req.query.start_date)
      : new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
    const endDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.end_date || ''))
      ? String(req.query.end_date)
      : new Date().toISOString().slice(0, 10);

    const [[stats]] = await pool.query<any[]>(
      `SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM users WHERE verified = 1) AS active_users,
        (SELECT COUNT(*) FROM applications) AS total_applications,
        (SELECT COUNT(*) FROM applications WHERE status = 'pending') AS pending_applications,
        (SELECT COUNT(*) FROM applications WHERE status = 'approved') AS approved_applications,
        (SELECT COUNT(*) FROM applications WHERE status = 'rejected') AS rejected_applications,
        (SELECT COUNT(*) FROM applications WHERE status = 'interview') AS interview_applications,
        (SELECT COUNT(*) FROM jobs) AS total_jobs,
        (SELECT COUNT(*) FROM jobs WHERE status = 'active') AS active_jobs,
        (SELECT COUNT(*) FROM applications WHERE resume_path IS NOT NULL AND resume_path != '') AS total_resumes`
    );

    const [userGrowth] = await pool.query<any[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count FROM users WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY month ORDER BY month`,
      [startDate, endDate]
    );
    const [appTrends] = await pool.query<any[]>(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, status, COUNT(*) AS count FROM applications WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY month, status ORDER BY month`,
      [startDate, endDate]
    );
    const [jobPerformance] = await pool.query<any[]>(
      `SELECT j.id, j.title, j.status, COUNT(a.id) AS application_count FROM jobs j LEFT JOIN applications a ON j.id = a.job_id GROUP BY j.id ORDER BY application_count DESC LIMIT 10`
    );
    const [topTechStacks] = await pool.query<any[]>(
      `SELECT techStack AS tech_stack, COUNT(*) AS count FROM users WHERE techStack IS NOT NULL AND techStack != '' GROUP BY techStack ORDER BY count DESC LIMIT 10`
    );

    const totalApps = Number(stats.total_applications || 0);
    const approved = Number(stats.approved_applications || 0);
    const rejected = Number(stats.rejected_applications || 0);

    res.json({
      success: true,
      range: { startDate, endDate },
      stats: {
        totalUsers: Number(stats.total_users || 0),
        activeUsers: Number(stats.active_users || 0),
        totalApplications: totalApps,
        pendingApplications: Number(stats.pending_applications || 0),
        approvedApplications: approved,
        rejectedApplications: rejected,
        interviewApplications: Number(stats.interview_applications || 0),
        totalJobs: Number(stats.total_jobs || 0),
        activeJobs: Number(stats.active_jobs || 0),
        totalResumes: Number(stats.total_resumes || 0),
        approvalRate: totalApps > 0 ? Number(((approved / totalApps) * 100).toFixed(1)) : 0,
        rejectionRate: totalApps > 0 ? Number(((rejected / totalApps) * 100).toFixed(1)) : 0,
      },
      userGrowth: userGrowth.map((r) => ({ month: r.month, count: Number(r.count) })),
      appTrends: appTrends.map((r) => ({ month: r.month, status: r.status, count: Number(r.count) })),
      jobPerformance: jobPerformance.map((r) => ({ ...r, application_count: Number(r.application_count) })),
      topTechStacks: topTechStacks.map((r) => ({ tech_stack: r.tech_stack, count: Number(r.count) })),
    });
  })
);

// Audit logs
router.get(
  '/logs',
  asyncHandler(async (req, res) => {
    const search = sanitizeText(req.query.search, 120);
    const where = ['1=1'];
    const params: unknown[] = [];
    if (search) {
      where.push('(al.action LIKE ? OR al.entity_type LIKE ? OR a.name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const [rows] = await pool.query<any[]>(
      `SELECT al.*, a.name AS admin_name, a.email AS admin_email
       FROM admin_audit_logs al LEFT JOIN admin_accounts a ON al.admin_id = a.id
       WHERE ${where.join(' AND ')} ORDER BY al.created_at DESC LIMIT 100`,
      params
    );
    res.json({ success: true, logs: rows });
  })
);

router.get(
  '/logs/export',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query<any[]>(
      `SELECT al.created_at, a.name AS admin_name, al.action, al.entity_type, al.entity_id, al.ip_address
       FROM admin_audit_logs al LEFT JOIN admin_accounts a ON al.admin_id = a.id
       ORDER BY al.created_at DESC LIMIT 500`
    );
    sendCsv(
      res,
      `devhire-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Admin', 'Action', 'Entity Type', 'Entity ID', 'IP Address'],
      rows.map((r) => [r.created_at, r.admin_name ?? '', r.action, r.entity_type ?? '', r.entity_id ?? '', r.ip_address ?? ''])
    );
  })
);

// Platform settings
router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const m = await getSettingsMap();
    res.json({
      success: true,
      settings: {
        site_name: m.site_name || 'DevHire',
        site_description: m.site_description || 'Connect with talented full stack developers',
        contact_email: m.contact_email || 'admin@devhire.com',
        maintenance_mode: m.maintenance_mode === '1' || m.maintenance_mode === 'true',
        min_password_length: Number(m.min_password_length || 8),
        require_uppercase: m.require_uppercase === '1' || m.require_uppercase === 'true',
        require_lowercase: m.require_lowercase === '1' || m.require_lowercase === 'true',
        require_numbers: m.require_numbers === '1' || m.require_numbers === 'true',
        require_special_chars: m.require_special_chars === '1' || m.require_special_chars === 'true',
        session_timeout: Number(m.session_timeout || 3600),
        max_login_attempts: Number(m.max_login_attempts || 5),
        email_notifications: m.email_notifications === '1' || m.email_notifications === 'true',
        new_user_alerts: m.new_user_alerts === '1' || m.new_user_alerts === 'true',
        application_alerts: m.application_alerts === '1' || m.application_alerts === 'true',
        security_alerts: m.security_alerts === '1' || m.security_alerts === 'true',
      },
    });
  })
);

router.put(
  '/settings/:section',
  asyncHandler(async (req, res) => {
    const section = req.params.section;
    const upsert = async (key: string, value: string, type: string, category: string) => {
      await pool.query(
        `INSERT INTO platform_settings (setting_key, setting_value, setting_type, category, updated_by)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = NOW()`,
        [key, value, type, category, req.currentAdmin!.id]
      );
    };

    if (section === 'general') {
      await upsert('site_name', sanitizeText(req.body?.site_name, 120) || 'DevHire', 'string', 'general');
      await upsert('site_description', sanitizeText(req.body?.site_description, 500), 'string', 'general');
      await upsert('contact_email', sanitizeText(req.body?.contact_email, 255), 'string', 'general');
      await upsert('maintenance_mode', req.body?.maintenance_mode ? '1' : '0', 'boolean', 'general');
    } else if (section === 'security') {
      await upsert('min_password_length', String(Math.min(32, Math.max(6, Number(req.body?.min_password_length || 8)))), 'integer', 'security');
      await upsert('require_uppercase', req.body?.require_uppercase ? '1' : '0', 'boolean', 'security');
      await upsert('require_lowercase', req.body?.require_lowercase ? '1' : '0', 'boolean', 'security');
      await upsert('require_numbers', req.body?.require_numbers ? '1' : '0', 'boolean', 'security');
      await upsert('require_special_chars', req.body?.require_special_chars ? '1' : '0', 'boolean', 'security');
      await upsert('session_timeout', String(Math.min(86400, Math.max(300, Number(req.body?.session_timeout || 3600)))), 'integer', 'security');
      await upsert('max_login_attempts', String(Math.min(10, Math.max(3, Number(req.body?.max_login_attempts || 5)))), 'integer', 'security');
    } else if (section === 'notifications') {
      await upsert('email_notifications', req.body?.email_notifications ? '1' : '0', 'boolean', 'notifications');
      await upsert('new_user_alerts', req.body?.new_user_alerts ? '1' : '0', 'boolean', 'notifications');
      await upsert('application_alerts', req.body?.application_alerts ? '1' : '0', 'boolean', 'notifications');
      await upsert('security_alerts', req.body?.security_alerts ? '1' : '0', 'boolean', 'notifications');
    } else {
      res.status(400).json({ success: false, message: 'Invalid settings section.' });
      return;
    }

    await logAdminAction(req.currentAdmin!.id, 'update_settings', 'platform_settings', null, null, { section }, req);
    res.json({ success: true, message: `${section.charAt(0).toUpperCase() + section.slice(1)} settings updated.` });
  })
);

export default router;
