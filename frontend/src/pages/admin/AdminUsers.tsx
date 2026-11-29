import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Users, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

export default function AdminUsers() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-users', page, q, role],
    queryFn: () => api.get('/admin/users', { params: { page, limit: 15, search: q, role } }).then(r => r.data.data),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: any) =>
      api.patch(`/admin/users/${id}/status`, { status }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast('success', 'User status updated');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Failed'),
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <Users className="w-6 h-6" /> User Management
        </h1>
      </div>
      <div className="card mb-5">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input className="input-field pl-9" placeholder="Search by name or email…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
          </div>
          <select className="input-field w-40" value={role} onChange={e => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            {['PATIENT','GUARDIAN','HOSPITAL','DOCTOR','AMBULANCE','ADMIN'].map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>
      {isLoading && <div className="flex gap-2 items-center text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      {isError && <p role="alert">Unable to load users. <button className="btn-outline" onClick={() => refetch()}>Retry</button></p>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-tint">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted">Name</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted">Email</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted">Role</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.map((u: any) => (
              <tr key={u.id} className="border-t border-border hover:bg-tint/30">
                <td className="px-4 py-3 font-medium text-text">{u.name}</td>
                <td className="px-4 py-3 text-text-muted">{u.email}</td>
                <td className="px-4 py-3"><span className="badge-green text-[11px]">{u.role}</span></td>
                <td className="px-4 py-3">
                  <span className={`badge text-[11px] ${u.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>{u.status}</span>
                </td>
                <td className="px-4 py-3">
                  {u.role !== 'ADMIN' && (
                    <button
                      onClick={() => { if (window.confirm(`${u.status === 'ACTIVE' ? 'Suspend' : 'Activate'} this account?`)) statusMutation.mutate({ id: u.id, status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); }}
                      disabled={statusMutation.isPending}
                      className={`text-xs font-semibold py-1 px-2.5 rounded-lg border transition-all ${u.status === 'ACTIVE' ? 'border-emergency text-emergency hover:bg-red-50' : 'border-success text-success hover:bg-green-50'}`}>
                      {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && !isError && items.length === 0 && (
          <div className="text-center py-10 text-text-muted text-sm">No users found.</div>
        )}
      </div>
      {data?.pagination?.pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="btn-outline py-1.5 px-3 disabled:opacity-40">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-text-muted">Page {page} of {data.pagination.pages}</span>
          <button disabled={page >= data.pagination.pages} onClick={() => setPage(p => p + 1)} className="btn-outline py-1.5 px-3 disabled:opacity-40">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
