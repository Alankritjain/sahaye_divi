import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, AlertTriangle, Clock, CheckCircle, XCircle } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

export default function HospitalDashboard() {
  const qc = useQueryClient();

  const { data: emergencies, isLoading, isError, refetch } = useQuery({
    queryKey: ['hospital-emergencies'],
    queryFn: () => api.get('/emergencies/hospital').then(r => r.data.data),
    refetchInterval: 15000,
  });

  const respondMutation = useMutation({
    mutationFn: ({ emergencyId, accept, reason }: { emergencyId: string; accept: boolean; reason?: string }) =>
      api.post(`/emergencies/${emergencyId}/hospital-response`, { accept, reason }).then(r => r.data),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['hospital-emergencies'] });
      toast('success', variables.accept ? 'Emergency accepted.' : 'Request declined.');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Failed'),
  });

  const items = Array.isArray(emergencies) ? emergencies : emergencies?.items ?? [];
  const pending = items.filter((emergency: any) => emergency.status === 'HOSPITAL_NOTIFIED');
  const activeStatuses = ['HOSPITAL_ACCEPTED', 'AMBULANCE_REQUESTED', 'AMBULANCE_ASSIGNED', 'EN_ROUTE_PICKUP', 'AT_PICKUP', 'EN_ROUTE_HOSPITAL', 'ARRIVED'];
  const activeCount = items.filter((emergency: any) => activeStatuses.includes(emergency.status)).length;
  const todayCount = items.filter((emergency: any) => new Date(emergency.createdAt).toDateString() === new Date().toDateString()).length;

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text">Hospital Dashboard</h1>
        <p className="text-text-muted text-sm">Incoming emergency requests and coordination</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Pending', value: pending.length, color: 'text-emergency' },
          { label: 'Active', value: activeCount, color: 'text-success' },
          { label: 'Today', value: todayCount, color: 'text-primary' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card text-center">
            <div className={`font-heading font-bold text-3xl ${color} mb-1`}>{value}</div>
            <div className="text-xs text-text-muted">{label}</div>
          </div>
        ))}
      </div>

      {/* Incoming — PENDING */}
      {pending.length > 0 && (
        <div className="mb-5">
          <h2 className="font-heading font-semibold text-base text-emergency mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> New emergency requests ({pending.length})
          </h2>
          <div className="space-y-3">
            {pending.map((e: any) => (
              <div key={e._id} className="card border-2 border-emergency/30">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="badge-red text-xs mb-1 inline-block">Needs response</span>
                    <div className="font-heading font-bold text-text">{e.category}</div>
                    <div className="text-xs text-text-muted flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" /> {new Date(e.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-xs text-text-muted text-right">
                    {e.transport === 'AMBULANCE' && <div>🚑 Ambulance requested</div>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => respondMutation.mutate({ emergencyId: e._id, accept: true })}
                    disabled={respondMutation.isPending}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-semibold text-white transition-all"
                    style={{ background: '#16845B' }}>
                    <CheckCircle className="w-4 h-4" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => respondMutation.mutate({ emergencyId: e._id, accept: false, reason: 'No capacity' })}
                    disabled={respondMutation.isPending}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-semibold border border-emergency text-emergency transition-all hover:bg-red-50">
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All emergencies */}
      <div>
        <h2 className="font-heading font-semibold text-base text-text mb-3">All emergencies</h2>
        {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
        {isError && <div className="card flex items-center justify-between gap-3 text-sm text-emergency" role="alert">
          <span>Emergency requests could not be loaded.</span>
          <button type="button" onClick={() => refetch()} className="btn-secondary">Retry</button>
        </div>}
        {!isLoading && items.length === 0 && (
          <div className="card text-center py-8 text-text-muted text-sm">No emergencies assigned to this hospital yet.</div>
        )}
        <div className="space-y-2">
          {items.filter((e: any) => e.status !== 'MATCHED').map((e: any) => (
            <div key={e._id} className="card flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm text-text">{e.category}</div>
                <div className="text-xs text-text-muted">{new Date(e.createdAt).toLocaleString('en-IN')}</div>
              </div>
              <div className="text-xs font-semibold px-2 py-1 rounded-full bg-tint text-primary">{e.status}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
