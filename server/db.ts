import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

async function columnExists(table: string, column: string): Promise<boolean> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [table, column]
  );
  return rows.length > 0;
}

export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_sessions (
      id VARCHAR(128) PRIMARY KEY,
      scope ENUM('user', 'admin') NOT NULL,
      subject_id INT NOT NULL,
      role VARCHAR(50) NOT NULL,
      csrf_token VARCHAR(128) NOT NULL,
      ip_address VARCHAR(45) DEFAULT NULL,
      user_agent VARCHAR(255) DEFAULT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_app_sessions_expires (expires_at),
      INDEX idx_app_sessions_subject (scope, subject_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Ensure admin_accounts has all enhanced columns and roles
  const [roleCol] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin_accounts' AND COLUMN_NAME = 'role' LIMIT 1`
  );
  if (roleCol.length > 0 && !String(roleCol[0].COLUMN_TYPE).includes("'admin'")) {
    await pool.query(
      `ALTER TABLE admin_accounts MODIFY role ENUM('super_admin', 'admin', 'manager', 'reviewer', 'recruiter', 'editor', 'viewer') NOT NULL DEFAULT 'viewer'`
    );
  }

  const adminCols: Array<[string, string]> = [
    ['firebase_uid', 'VARCHAR(255) DEFAULT NULL'],
    ['profile_image', 'VARCHAR(255) DEFAULT NULL'],
    ['last_login_ip', 'VARCHAR(45) DEFAULT NULL'],
    ['failed_login_attempts', 'INT NOT NULL DEFAULT 0'],
    ['locked_until', 'TIMESTAMP NULL DEFAULT NULL'],
  ];
  for (const [col, def] of adminCols) {
    if (!(await columnExists('admin_accounts', col))) {
      await pool.query(`ALTER TABLE admin_accounts ADD COLUMN ${col} ${def}`);
    }
  }

  const auditCols: Array<[string, string]> = [
    ['entity_type', "VARCHAR(50) NOT NULL DEFAULT ''"],
    ['entity_id', 'INT DEFAULT NULL'],
    ['old_values', 'JSON DEFAULT NULL'],
    ['new_values', 'JSON DEFAULT NULL'],
    ['ip_address', 'VARCHAR(45) DEFAULT NULL'],
    ['user_agent', 'VARCHAR(500) DEFAULT NULL'],
  ];
  for (const [col, def] of auditCols) {
    if (!(await columnExists('admin_audit_logs', col))) {
      await pool.query(`ALTER TABLE admin_audit_logs ADD COLUMN ${col} ${def}`);
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id INT PRIMARY KEY AUTO_INCREMENT,
      admin_id INT DEFAULT NULL,
      type ENUM('info', 'success', 'warning', 'error', 'security') NOT NULL DEFAULT 'info',
      title VARCHAR(255) NOT NULL,
      message TEXT,
      action_url VARCHAR(255) DEFAULT NULL,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (admin_id) REFERENCES admin_accounts(id) ON DELETE CASCADE,
      INDEX idx_admin_id (admin_id),
      INDEX idx_is_read (is_read),
      INDEX idx_type (type),
      INDEX idx_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS platform_settings (
      id INT PRIMARY KEY AUTO_INCREMENT,
      setting_key VARCHAR(100) NOT NULL UNIQUE,
      setting_value TEXT,
      setting_type ENUM('string', 'integer', 'boolean', 'json') NOT NULL DEFAULT 'string',
      category VARCHAR(50) NOT NULL DEFAULT 'general',
      description TEXT,
      is_public BOOLEAN NOT NULL DEFAULT FALSE,
      updated_by INT DEFAULT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (updated_by) REFERENCES admin_accounts(id) ON DELETE SET NULL,
      INDEX idx_category (category),
      INDEX idx_setting_key (setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_access_requests (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      request_note TEXT NULL,
      status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
      approval_token VARCHAR(128) NOT NULL,
      token_expires_at DATETIME NOT NULL,
      requested_ip VARCHAR(45) DEFAULT NULL,
      reviewed_by INT DEFAULT NULL,
      reviewed_at DATETIME DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_admin_access_email_pending (email, status),
      UNIQUE KEY uniq_admin_access_token (approval_token),
      INDEX idx_admin_access_status (status),
      INDEX idx_admin_access_expires (token_expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Seed default platform settings cleanly if missing
  const defaults: Array<[string, string, string, string, boolean]> = [
    ['site_name', config.siteNameFallback, 'string', 'general', true],
    ['site_description', 'Connect with talented full stack developers', 'string', 'general', true],
    ['contact_email', 'support@devhire.com', 'string', 'general', true],
    ['maintenance_mode', '0', 'boolean', 'general', true],
    ['min_password_length', '8', 'integer', 'security', false],
    ['require_uppercase', '1', 'boolean', 'security', false],
    ['require_lowercase', '1', 'boolean', 'security', false],
    ['require_numbers', '1', 'boolean', 'security', false],
    ['require_special_chars', '0', 'boolean', 'security', false],
    ['session_timeout', '3600', 'integer', 'security', false],
    ['max_login_attempts', '5', 'integer', 'security', false],
    ['email_notifications', '1', 'boolean', 'notifications', false],
    ['new_user_alerts', '1', 'boolean', 'notifications', false],
    ['application_alerts', '1', 'boolean', 'notifications', false],
    ['security_alerts', '1', 'boolean', 'notifications', false],
  ];

  for (const [key, value, type, category, isPublic] of defaults) {
    await pool.query(
      `INSERT IGNORE INTO platform_settings (setting_key, setting_value, setting_type, category, is_public) VALUES (?, ?, ?, ?, ?)`,
      [key, value, type, category, isPublic ? 1 : 0]
    );
  }
}
