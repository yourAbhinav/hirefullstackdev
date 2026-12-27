import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Zap,
  Lock,
} from 'lucide-react';
import { apiGet } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Job, Testimonial } from '../../types';
import { formatSalary } from '../../components/StatusBadge';

export function HomePage() {
  const { user, site } = useApp();
  const [featuredJobs, setFeaturedJobs] = useState<Job[]>([]);
  const [technologies, setTechnologies] = useState<Array<{ id: number; name: string; category: string }>>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);

  useEffect(() => {
    apiGet<{ jobs: Job[] }>('/api/jobs?featured=1&limit=4').then((d) => setFeaturedJobs(d.jobs || [])).catch(() => {});
    apiGet<{ technologies: any[] }>('/api/technologies').then((d) => setTechnologies(d.technologies || [])).catch(() => {});
    apiGet<{ testimonials: Testimonial[] }>('/api/testimonials').then((d) => setTestimonials(d.testimonials || [])).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.28),transparent_55%),radial-gradient(circle_at_80%_70%,rgba(139,92,246,0.22),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300 mb-6">
              <Sparkles className="h-3.5 w-3.5" /> Verified Full Stack Talent Platform
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Hire Top{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
                Full Stack
              </span>{' '}
              Developers
            </h1>
            <p className="mt-6 text-lg text-slate-300 leading-relaxed max-w-2xl">
              {site.siteName} helps startups and enterprises connect with skilled, verified engineers ready to ship production web applications.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user?.role === 'developer' ? '/apply' : '/register'} className="btn-primary !px-6 !py-3 !text-base">
                <Rocket className="h-4 w-4" /> Apply Now
              </Link>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/70 px-6 py-3 text-base font-semibold text-white hover:bg-slate-800 transition"
              >
                <Briefcase className="h-4 w-4" /> View Open Positions
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-3 gap-6 max-w-lg border-t border-slate-800 pt-8">
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold text-white">500+</div>
                <div className="text-xs text-slate-400 mt-1">Verified Developers</div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold text-white">120+</div>
                <div className="text-xs text-slate-400 mt-1">Partner Companies</div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold text-white">48h</div>
                <div className="text-xs text-slate-400 mt-1">Avg. Match Time</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Jobs */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Open Roles</span>
            <h2 className="text-3xl font-bold text-slate-900 mt-1">Featured Positions</h2>
          </div>
          <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            Browse all jobs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {featuredJobs.map((job) => (
            <div key={job.id} className="card p-6 hover:border-indigo-300 hover:shadow-md transition flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-indigo-600">{job.company_name}</span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">{job.title}</h3>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 capitalize shrink-0">
                  {job.work_mode}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600 line-clamp-2">{job.description}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {job.tech_stack_list.slice(0, 4).map((tech) => (
                  <span key={tech} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {tech}
                  </span>
                ))}
              </div>
              <div className="mt-auto pt-5 flex items-center justify-between border-t border-slate-100 text-sm">
                <div className="flex items-center gap-3 text-slate-500">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location || 'Remote'}</span>
                  <span className="font-semibold text-slate-900">{formatSalary(job.salary_min, job.salary_max)}</span>
                </div>
                <Link to={`/apply?job_id=${job.id}`} className="font-semibold text-indigo-600 hover:text-indigo-700">
                  Apply &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why choose us */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Why {site.siteName}</span>
            <h2 className="text-3xl font-bold text-slate-900 mt-1">Built for Fast, Trusted Hiring</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: 'Verified Accounts', desc: 'Role-scoped sessions, resume verification, and structured admin review workflows.' },
              { icon: Zap, title: 'Streamlined Applications', desc: 'Apply in minutes with prefilled profiles, resume uploads, and live status tracking.' },
              { icon: Users, title: 'Built for Both Sides', desc: 'Dedicated dashboards for developers, hiring companies, and platform administrators.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Technologies */}
      {technologies.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-8">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Tech Ecosystem</span>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">Stacks We Specialize In</h2>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {technologies.map((t) => (
              <span
                key={t.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs"
              >
                {t.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="bg-slate-900 text-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold text-center mb-10">Trusted by Builders</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {testimonials.slice(0, 3).map((t) => (
                <div key={t.id} className="rounded-2xl border border-slate-800 bg-slate-800/60 p-6">
                  <div className="flex gap-1 text-amber-400 mb-3">
                    {Array.from({ length: Math.min(5, t.rating || 5) }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">"{t.text}"</p>
                  <div className="mt-4 text-xs text-slate-400">
                    <strong className="text-white">{t.name}</strong> {t.company_name ? `· ${t.company_name}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Quick Apply Gate / CTA */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="card p-8 sm:p-12 text-center bg-gradient-to-br from-white to-indigo-50/50 border-indigo-100">
          {user?.role === 'developer' ? (
            <>
              <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto mb-4" />
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Ready to submit your next application?</h2>
              <p className="mt-3 text-sm text-slate-600 max-w-xl mx-auto">
                Your profile details are automatically prefilled and linked to your developer account.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link to="/apply" className="btn-primary">Open Application Form</Link>
                <Link to="/applications" className="btn-secondary">Track Applications</Link>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 mb-4">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {user?.role === 'company' ? 'Manage Your Hiring Pipeline' : 'Sign in to Apply'}
              </h2>
              <p className="mt-3 text-sm text-slate-600 max-w-xl mx-auto">
                {user?.role === 'company'
                  ? 'Your current account role is Company, so application submission is disabled. Post roles and review applicants from your dashboard.'
                  : 'Guest users cannot submit applications directly. Sign in or create a developer account so every application is tracked.'}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                {user?.role === 'company' ? (
                  <Link to="/company/dashboard" className="btn-primary">Go to Company Dashboard</Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-primary">Developer Login</Link>
                    <Link to="/register" className="btn-secondary">Create Account</Link>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
