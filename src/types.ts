export interface SiteInfo {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  maintenanceMode: boolean;
  phone: string;
  address: string;
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: 'developer' | 'company';
  phone?: string | null;
  experience?: string | null;
  techStack?: string | null;
  tech_stack_list?: string[];
  portfolio_url?: string | null;
  company_name?: string | null;
  company_description?: string | null;
  profile_image?: string | null;
  bio?: string | null;
  verified: boolean;
  provider?: string | null;
  last_login_at?: string | null;
  created_at?: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  profile_image?: string | null;
  last_login_at?: string | null;
  last_login_ip?: string | null;
  created_at?: string;
}

export interface Job {
  id: number;
  title: string;
  company_id: number;
  company_name: string;
  company_description?: string;
  company_photo?: string;
  description: string;
  requirements: string;
  salary_min: number | null;
  salary_max: number | null;
  experience_level: string | null;
  job_type: 'full-time' | 'part-time' | 'contract' | 'freelance';
  work_mode: 'remote' | 'hybrid' | 'on-site';
  location: string | null;
  tech_stack: string | null;
  tech_stack_list: string[];
  applications_count: number;
  status: 'active' | 'inactive' | 'closed';
  featured: boolean;
  created_at: string;
}

export interface DeveloperProfile {
  id: number;
  fullName: string;
  experience: string | null;
  techStack: string | null;
  tech_stack_list: string[];
  portfolio_url: string | null;
  profile_image: string | null;
  bio: string | null;
  verified: boolean;
  created_at: string;
}

export interface ApplicationRecord {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  experience: string | null;
  tech_stack: string | null;
  job_position: string;
  job_title?: string | null;
  company_name?: string | null;
  portfolio_url: string | null;
  message: string | null;
  resume_path: string | null;
  has_resume_file?: boolean;
  job_id: number | null;
  user_id?: number | null;
  user_email?: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'interview' | 'reviewed' | 'shortlisted';
  admin_notes?: string | null;
  interview_date?: string | null;
  rating?: number | null;
  feedback?: string | null;
  created_at: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Testimonial {
  id: number;
  name: string;
  company_name: string | null;
  profile_image: string | null;
  text: string;
  rating: number;
  user_type: string;
  created_at: string;
}

export interface AdminNotification {
  id: number;
  type: 'info' | 'success' | 'warning' | 'error' | 'security';
  title: string;
  message: string | null;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}
