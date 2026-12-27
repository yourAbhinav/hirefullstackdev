import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { RESUMES_DIR, config } from './config.js';

if (!fs.existsSync(RESUMES_DIR)) {
  fs.mkdirSync(RESUMES_DIR, { recursive: true });
}

const allowedExtensions = new Set(['.pdf', '.doc', '.docx', '.txt', '.rtf']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(RESUMES_DIR, { recursive: true });
    cb(null, RESUMES_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = allowedExtensions.has(ext) ? ext : '.pdf';
    cb(null, `${crypto.randomBytes(16).toString('hex')}${safeExt}`);
  },
});

export const resumeUpload = multer({
  storage,
  limits: {
    fileSize: config.maxResumeBytes,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      cb(new Error('Only PDF, DOC, DOCX, TXT, and RTF resume files are allowed.'));
      return;
    }
    cb(null, true);
  },
});
