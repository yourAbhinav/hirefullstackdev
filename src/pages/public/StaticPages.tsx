import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Mail, MapPin, Phone, Send, Star } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import type { Testimonial } from '../../types';

export function HowItWorksPage() {
  const steps = [
    { num: '01', title: 'Create Your Profile', desc: 'Register as a developer or company in under 60 seconds with secure server-side sessions.' },
    { num: '02', title: 'Discover Opportunities', desc: 'Filter active full stack roles by work mode, job type, experience, or tech stack.' },
    { num: '03', title: 'Apply With Your Resume', desc: 'Upload PDF, DOC, or DOCX resumes directly with your cover note and portfolio URL.' },
    { num: '04', title: 'Interview & Get Hired', desc: 'Track status updates from pending and shortlisted through interview scheduling and approval.' },
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Process</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">How It Works</h1>
        <p className="mt-3 text-slate-600 text-sm">A transparent, four-step hiring workflow built for speed and quality.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <div key={s.num} className="card p-6">
            <div className="text-xs font-mono font-bold text-indigo-600 mb-3">STEP {s.num}</div>
            <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-12 text-center">
        <Link to="/register" className="btn-primary !px-6 !py-3">Get Started Free</Link>
      </div>
    </div>
  );
}

export function PricingPage() {
  const plans = [
    { name: 'Starter', price: '$0', period: '/month', desc: 'For developers exploring roles', features: ['Unlimited job applications', 'Resume uploads & tracking', 'Saved jobs list', 'Developer directory listing'], cta: 'Join as Developer', to: '/register' },
    { name: 'Growth', price: '$199', period: '/month', desc: 'For scaling startups', featured: true, features: ['Up to 15 active job posts', 'Applicant status pipeline', 'Interview scheduling', 'Resume preview & download'], cta: 'Start Hiring', to: '/register' },
    { name: 'Enterprise', price: 'Custom', period: '', desc: 'For large engineering orgs', features: ['Unlimited job postings', 'Dedicated account support', 'Admin audit & analytics', 'Custom SLA & onboarding'], cta: 'Contact Sales', to: '/contact' },
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Pricing</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Simple, Transparent Plans</h1>
        <p className="mt-3 text-slate-600 text-sm">Free for developers. Straightforward pricing for growing hiring teams.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((p) => (
          <div key={p.name} className={`card p-8 flex flex-col ${p.featured ? 'border-indigo-500 ring-2 ring-indigo-500/20' : ''}`}>
            {p.featured && <span className="self-start rounded-full bg-indigo-600 px-3 py-0.5 text-[11px] font-semibold text-white mb-4">Most Popular</span>}
            <h3 className="text-xl font-bold text-slate-900">{p.name}</h3>
            <p className="text-sm text-slate-500 mt-1">{p.desc}</p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-slate-900">{p.price}</span>
              <span className="text-sm text-slate-500">{p.period}</span>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-slate-700 flex-1">
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" /> {f}
                </li>
              ))}
            </ul>
            <Link to={p.to} className={`mt-8 w-full ${p.featured ? 'btn-primary' : 'btn-secondary'}`}>{p.cta}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TestimonialsPage() {
  const [items, setItems] = useState<Testimonial[]>([]);
  useEffect(() => {
    apiGet<{ testimonials: Testimonial[] }>('/api/testimonials').then((d) => setItems(d.testimonials || [])).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Stories</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Testimonials</h1>
        <p className="mt-3 text-slate-600 text-sm">What developers and hiring teams say about working with us.</p>
      </div>
      {items.length === 0 ? (
        <div className="card p-12 text-center text-sm text-slate-500">
          No testimonials have been published yet.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <div key={t.id} className="card p-6">
              <div className="flex gap-1 text-amber-400 mb-3">
                {Array.from({ length: Math.min(5, t.rating || 5) }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">"{t.text}"</p>
              <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
                <strong className="text-slate-900">{t.name}</strong> {t.company_name ? `· ${t.company_name}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ContactPage() {
  const { site, notify } = useApp();
  const [form, setForm] = useState({ full_name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiPost<{ message: string }>('/api/contact', form);
      notify(res.message, 'success');
      setForm({ full_name: '', email: '', subject: '', message: '' });
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="mb-10">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Support</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Get in Touch</h1>
        <p className="mt-2 text-sm text-slate-600">Have questions about hiring or applying? Send us a message.</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-6 space-y-5 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-indigo-600 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Email</div>
                <div className="text-slate-600">{site.contactEmail}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-indigo-600 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Phone</div>
                <div className="text-slate-600">{site.phone}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-indigo-600 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Office</div>
                <div className="text-slate-600">{site.address}</div>
              </div>
            </div>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="card p-6 sm:p-8 lg:col-span-3 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Full Name</label>
              <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Subject</label>
            <input className="input" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <div>
            <label className="label">Message</label>
            <textarea className="input min-h-[140px]" required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" /> {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function LegalPage({ title, summary }: { title: string; summary: string }) {
  const { site } = useApp();
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="card p-8 sm:p-12 space-y-5 text-sm text-slate-700 leading-relaxed">
        <span className="text-xs font-mono font-semibold uppercase tracking-wider text-indigo-600">Legal · {site.siteName}</span>
        <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>
        <p className="text-base font-medium text-slate-800">{summary}</p>
        <hr className="border-slate-200" />
        <p>We store account credentials using bcrypt password hashing and authenticate users with server-side HTTP-only session cookies. Uploaded resumes are restricted to approved document formats and served only to authorized hiring companies and platform administrators.</p>
        <p>For privacy inquiries, data removal requests, or policy questions, contact <strong>{site.contactEmail}</strong>.</p>
      </div>
    </div>
  );
}
