import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { site, user } = useApp();

  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white font-display font-bold text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                <Code2 className="h-4 w-4" />
              </span>
              {site.siteName}
            </Link>
            <p className="mt-4 text-sm leading-relaxed max-w-sm text-slate-400">
              {site.siteDescription || 'We connect talented full stack developers with verified companies looking for top engineering talent.'}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-white transition">Home</Link></li>
              <li><Link to="/jobs" className="hover:text-white transition">Browse Jobs</Link></li>
              <li><Link to="/developers" className="hover:text-white transition">Developers</Link></li>
              <li><Link to="/how-it-works" className="hover:text-white transition">How It Works</Link></li>
              <li><Link to="/pricing" className="hover:text-white transition">Pricing</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Portals</h4>
            <ul className="space-y-2.5 text-sm">
              {user?.role === 'developer' ? (
                <>
                  <li><Link to="/profile" className="hover:text-white transition">My Profile</Link></li>
                  <li><Link to="/applications" className="hover:text-white transition">My Applications</Link></li>
                  <li><Link to="/saved-jobs" className="hover:text-white transition">Saved Jobs</Link></li>
                  <li><Link to="/apply" className="hover:text-white transition">Apply Now</Link></li>
                </>
              ) : user?.role === 'company' ? (
                <>
                  <li><Link to="/company/dashboard" className="hover:text-white transition">Company Dashboard</Link></li>
                  <li><Link to="/company/jobs" className="hover:text-white transition">Manage Jobs</Link></li>
                  <li><Link to="/company/applicants" className="hover:text-white transition">Applicants</Link></li>
                </>
              ) : (
                <>
                  <li><Link to="/login" className="hover:text-white transition">Developer / Company Login</Link></li>
                  <li><Link to="/register" className="hover:text-white transition">Create Account</Link></li>
                </>
              )}
              <li><Link to="/admin/login" className="hover:text-white transition">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Contact</h4>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-indigo-400 shrink-0" /> {site.phone}</li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-indigo-400 shrink-0" /> {site.contactEmail}</li>
              <li className="flex items-start gap-2"><MapPin className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" /> San Francisco, CA</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>&copy; {new Date().getFullYear()} {site.siteName}. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-white transition">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition">Terms</Link>
            <Link to="/cookies" className="hover:text-white transition">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
