import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, ExternalLink, Search, Users } from 'lucide-react';
import { apiGet } from '../../lib/api';
import type { DeveloperProfile, Pagination } from '../../types';

export function DevelopersPage() {
  const [developers, setDevelopers] = useState<DeveloperProfile[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [tech, setTech] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '12' });
      if (search.trim()) params.set('search', search.trim());
      if (tech.trim()) params.set('tech', tech.trim());
      const data = await apiGet<{ developers: DeveloperProfile[]; pagination: Pagination }>(`/api/developers?${params.toString()}`);
      setDevelopers(data.developers || []);
      setPagination(data.pagination);
    } finally {
      setLoading(false);
    }
  }, [page, search, tech]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Talent Directory</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Browse Developers</h1>
        <p className="text-sm text-slate-600 mt-2">Discover full stack engineers registered on the platform.</p>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); setPage(1); load(); }}
        className="card p-4 mb-8 grid gap-3 sm:grid-cols-4"
      >
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input !pl-10"
            placeholder="Search by name, skill, or bio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <input
          type="text"
          className="input"
          placeholder="Filter by tech (e.g. React)"
          value={tech}
          onChange={(e) => setTech(e.target.value)}
        />
        <button type="submit" className="btn-primary">Search Directory</button>
      </form>

      {loading ? (
        <div className="text-center py-16 text-sm text-slate-500">Loading developers...</div>
      ) : developers.length === 0 ? (
        <div className="card p-12 text-center">
          <Users className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">No developer profiles found yet</h3>
          <p className="text-sm text-slate-500 mt-1">Developers who register and complete their profiles will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {developers.map((dev) => (
            <div key={dev.id} className="card p-6 flex flex-col">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-bold text-white shrink-0">
                  {dev.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-bold text-slate-900 truncate">{dev.fullName}</h3>
                    {dev.verified && <BadgeCheck className="h-4 w-4 text-indigo-600 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-500">{dev.experience || 'Experience not listed'}</div>
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-600 line-clamp-3">{dev.bio || 'No bio added yet.'}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {dev.tech_stack_list.slice(0, 5).map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{t}</span>
                ))}
              </div>
              {dev.portfolio_url && (
                <div className="mt-auto pt-4 border-t border-slate-100">
                  <a
                    href={dev.portfolio_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Portfolio <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button type="button" className="btn-secondary !py-1.5 !px-3" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" className="btn-secondary !py-1.5 !px-3" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
