import path from 'path';
import fs from 'fs';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireCompany } from '../auth.js';
import { asyncHandler, getMimeType, parseTechStack, resolveResumePath, sanitizeText } from '../utils.js';

const router = Router();
router.use(requireCompany);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const [[totalJobs]] = await pool.query<any[]>(`SELECT COUNT(*) AS total FROM jobs WHERE company_id = ?`, [companyId]);
    const [[activeJobs]] = await pool.query<any[]>(`SELECT COUNT(*) AS total FROM jobs WHERE company_id = ? AND status = 'active'`, [companyId]);
    const [[totalApps]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS total FROM applications a INNER JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ?`,
      [companyId]
    );
    const [[pendingApps]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS total FROM applications a INNER JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND a.status = 'pending'`,
      [companyId]
    );

    const [recentApplications] = await pool.query<any[]>(
      `SELECT a.id, a.full_name, a.email, a.job_position, a.status, a.created_at, j.title AS job_title
       FROM applications a INNER JOIN jobs j ON j.id = a.job_id
       WHERE j.company_id = ? ORDER BY a.created_at DESC LIMIT 8`,
      [companyId]
    );

    const [recentJobs] = await pool.query<any[]>(
      `SELECT id, title, status, applications_count, location, work_mode, job_type, created_at
       FROM jobs WHERE company_id = ? ORDER BY created_at DESC LIMIT 6`,
      [companyId]
    );

    res.json({
      success: true,
      stats: {
        totalJobs: Number(totalJobs?.total ?? 0),
        activeJobs: Number(activeJobs?.total ?? 0),
        totalApplications: Number(totalApps?.total ?? 0),
        pendingApplications: Number(pendingApps?.total ?? 0),
      },
      recentApplications,
      recentJobs,
    });
  })
);

router.get(
  '/jobs',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const [rows] = await pool.query<any[]>(
      `SELECT id, title, description, requirements, salary_min, salary_max, experience_level,
              job_type, work_mode, location, tech_stack, applications_count, status, featured, created_at, updated_at
       FROM jobs WHERE company_id = ? ORDER BY created_at DESC`,
      [companyId]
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
    const companyId = req.currentUser!.id;
    const title = sanitizeText(req.body?.title, 255);
    const description = sanitizeText(req.body?.description, 8000);
    const requirements = sanitizeText(req.body?.requirements, 5000);
    const salaryMin = req.body?.salary_min ? Number(req.body.salary_min) : null;
    const salaryMax = req.body?.salary_max ? Number(req.body.salary_max) : null;
    const experienceLevel = sanitizeText(req.body?.experience_level, 50);
    const jobType = ['full-time', 'part-time', 'contract', 'freelance'].includes(req.body?.job_type) ? req.body.job_type : 'full-time';
    const workMode = ['remote', 'hybrid', 'on-site'].includes(req.body?.work_mode) ? req.body.work_mode : 'remote';
    const location = sanitizeText(req.body?.location, 255);
    const techStack = sanitizeText(Array.isArray(req.body?.tech_stack) ? req.body.tech_stack.join(', ') : req.body?.tech_stack, 1000);
    const status = ['active', 'inactive', 'closed'].includes(req.body?.status) ? req.body.status : 'active';

    if (!title || !description || !requirements) {
      res.status(400).json({ success: false, message: 'Title, description, and requirements are required.' });
      return;
    }

    const [result] = await pool.query<any>(
      `INSERT INTO jobs (title, company_id, description, requirements, salary_min, salary_max, experience_level, job_type, work_mode, location, tech_stack, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, companyId, description, requirements, salaryMin, salaryMax, experienceLevel || null, jobType, workMode, location || null, techStack || null, status]
    );
    res.status(201).json({ success: true, id: Number(result.insertId), message: 'Job created successfully.' });
  })
);

router.put(
  '/jobs/:id',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const id = Number(req.params.id);
    const [existing] = await pool.query<any[]>(`SELECT id FROM jobs WHERE id = ? AND company_id = ? LIMIT 1`, [id, companyId]);
    if (existing.length === 0) {
      res.status(404).json({ success: false, message: 'Job not found.' });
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
    const techStack = sanitizeText(Array.isArray(req.body?.tech_stack) ? req.body.tech_stack.join(', ') : req.body?.tech_stack, 1000);
    const status = ['active', 'inactive', 'closed'].includes(req.body?.status) ? req.body.status : 'active';

    await pool.query(
      `UPDATE jobs SET title=?, description=?, requirements=?, salary_min=?, salary_max=?, experience_level=?, job_type=?, work_mode=?, location=?, tech_stack=?, status=?, updated_at=NOW()
       WHERE id=? AND company_id=?`,
      [title, description, requirements, salaryMin, salaryMax, experienceLevel || null, jobType, workMode, location || null, techStack || null, status, id, companyId]
    );
    res.json({ success: true, message: 'Job updated successfully.' });
  })
);

router.delete(
  '/jobs/:id',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const id = Number(req.params.id);
    const [result] = await pool.query<any>(`DELETE FROM jobs WHERE id = ? AND company_id = ?`, [id, companyId]);
    if (result.affectedRows === 0) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }
    res.json({ success: true, message: 'Job deleted successfully.' });
  })
);

router.get(
  '/applicants',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const jobId = req.query.job_id ? Number(req.query.job_id) : null;
    const status = sanitizeText(req.query.status, 30);
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10) || 10));
    const offset = (page - 1) * limit;

    const where = ['j.company_id = ?'];
    const params: unknown[] = [companyId];
    if (jobId && jobId > 0) {
      where.push('a.job_id = ?');
      params.push(jobId);
    }
    if (status) {
      where.push('a.status = ?');
      params.push(status);
    }
    const whereSql = where.join(' AND ');

    const [[countRow]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS total FROM applications a INNER JOIN jobs j ON j.id = a.job_id WHERE ${whereSql}`,
      params
    );
    const total = Number(countRow?.total ?? 0);

    const [rows] = await pool.query<any[]>(
      `SELECT a.id, a.full_name, a.email, a.phone, a.experience, a.tech_stack, a.job_position,
              a.portfolio_url, a.message, a.resume_path, a.job_id, a.status, a.interview_date,
              a.rating, a.feedback, a.created_at, j.title AS job_title
       FROM applications a INNER JOIN jobs j ON j.id = a.job_id
       WHERE ${whereSql} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      applicants: rows,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

router.patch(
  '/applicants/:id',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const id = Number(req.params.id);
    const allowedStatuses = ['pending', 'approved', 'rejected', 'interview', 'reviewed', 'shortlisted'];
    const status = String(req.body?.status ?? '');
    const interviewDate = req.body?.interview_date ? sanitizeText(req.body.interview_date, 40) : null;
    const feedback = sanitizeText(req.body?.feedback, 3000);
    const rating = req.body?.rating ? Math.min(5, Math.max(1, Number(req.body.rating))) : null;

    if (status && !allowedStatuses.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status.' });
      return;
    }

    const [owned] = await pool.query<any[]>(
      `SELECT a.id FROM applications a INNER JOIN jobs j ON j.id = a.job_id WHERE a.id = ? AND j.company_id = ? LIMIT 1`,
      [id, companyId]
    );
    if (owned.length === 0) {
      res.status(404).json({ success: false, message: 'Applicant not found.' });
      return;
    }

    await pool.query(
      `UPDATE applications SET
        status = COALESCE(NULLIF(?, ''), status),
        interview_date = ?,
        feedback = COALESCE(NULLIF(?, ''), feedback),
        rating = COALESCE(?, rating),
        updated_at = NOW()
       WHERE id = ?`,
      [status, interviewDate || null, feedback, rating, id]
    );
    res.json({ success: true, message: 'Applicant updated.' });
  })
);

router.get(
  '/applicants/:id/resume',
  asyncHandler(async (req, res) => {
    const companyId = req.currentUser!.id;
    const id = Number(req.params.id);
    const preview = req.query.preview === '1';

    const [rows] = await pool.query<any[]>(
      `SELECT a.resume_path FROM applications a INNER JOIN jobs j ON j.id = a.job_id WHERE a.id = ? AND j.company_id = ? LIMIT 1`,
      [id, companyId]
    );
    if (rows.length === 0 || !rows[0].resume_path) {
      res.status(404).json({ success: false, message: 'Resume not found.' });
      return;
    }

    const fullPath = resolveResumePath(rows[0].resume_path);
    if (!fullPath || !fs.existsSync(fullPath)) {
      res.status(404).json({ success: false, message: 'Resume file is missing on server.' });
      return;
    }

    const mime = getMimeType(fullPath);
    const fileName = path.basename(fullPath).replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `${preview && mime === 'application/pdf' ? 'inline' : 'attachment'}; filename="${fileName}"`);
    fs.createReadStream(fullPath).pipe(res);
  })
);

export default router;
