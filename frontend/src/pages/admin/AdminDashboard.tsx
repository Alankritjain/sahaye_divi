import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, LayoutDashboard, Users, Building2, AlertTriangle, Activity } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

type VerificationType = 'hospitals' | 'doctors' | 'ambulances' | 'blood-banks';
type VerificationItem = {
  _id: string;
  name?: string;
  providerName?: string;
  vehicleNumber?: string;
  email?: string;
  registrationNumber?: string;
  driverName?: string;
};

export default function AdminDashboard() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.get('/admin/dashboard').then(r => r.data.data),
    refetchInterval: 30000,
  });

  const stats = [
    { label: 'Total Users', value: data?.metrics?.totalUsers ?? '—', icon: <Users className="w-6 h-6" />, color: 'text-primary' },
    { label: 'Hospitals', value: data?.metrics?.totalHospitals ?? '—', icon: <Building2 className="w-6 h-6" />, color: 'text-success' },
    { label: 'Emergencies', value: data?.metrics?.totalEmergencies ?? '—', icon: <AlertTriangle className="w-6 h-6" />, color: 'text-emergency' },
    { label: 'Ambulances', value: data?.metrics?.totalAmbulances ?? '—', icon: <Activity className="w-6 h-6" />, color: 'text-blue-600' },
  ];

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <LayoutDashboard className="w-6 h-6" /> Admin Dashboard
        </h1>
        <p className="text-text-muted text-sm">Platform overview and management</p>
      </div>

      {isLoading && <div className="flex gap-2 items-center text-text-muted mb-6"><Loader2 className="w-4 h-4 animate-spin" /> Loading stats…</div>}
      {isError && <div className="card flex items-center justify-between gap-3 mb-6 text-sm text-emergency" role="alert">
        <span>Dashboard statistics could not be loaded.</span>
        <button type="button" className="btn-outline" onClick={() => refetch()}>Retry</button>
      </div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon, color }) => (
          <div key={label} className="card text-center">
            <div className={`flex justify-center mb-2 ${color}`}>{icon}</div>
            <div className={`font-heading font-bold text-3xl ${color} mb-1`}>{value}</div>
            <div className="text-xs text-text-muted">{label}</div>
          </div>
        ))}
      </div>

      {/* Verification queues */}
      <div className="grid md:grid-cols-2 gap-5">
        <PendingVerificationList type="hospitals" label="Hospitals pending verification" />
        <PendingVerificationList type="doctors" label="Doctors pending verification" />
        <PendingVerificationList type="ambulances" label="Ambulances pending verification" />
        <PendingVerificationList type="blood-banks" label="Blood banks pending verification" />
      </div>
    </div>
  );
}

function PendingVerificationList({ type, label }: { type: VerificationType; label: string }) {
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ items: VerificationItem[] }>({
    queryKey: [`admin-${type}`],
    queryFn: () => api.get(`/admin/${type}?verificationStatus=PENDING&limit=5`).then(r => r.data.data),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, verificationStatus }: { id: string; verificationStatus: 'VERIFIED' | 'REJECTED' }) =>
      api.patch(`/admin/${type}/${id}/verify`, { verificationStatus }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`admin-${type}`] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      toast('success', 'Verification updated');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Failed'),
  });

  const items = data?.items ?? [];

  return (
    <div className="card">
      <h2 className="font-heading font-semibold text-sm text-text mb-3">{label} ({items.length})</h2>
      {isLoading && <Loader2 className="w-4 h-4 animate-spin text-text-muted" />}
      {isError && <div className="flex items-center justify-between gap-3 text-sm text-emergency" role="alert">
        <span>Verification records could not be loaded.</span>
        <button type="button" className="btn-outline" onClick={() => refetch()}>Retry</button>
      </div>}
      {!isLoading && !isError && items.length === 0 && (
        <p className="text-text-muted text-sm">No pending verifications.</p>
      )}
      <div className="space-y-2">
        {items.map((item: any) => (
          <div key={item._id} className="p-3 border border-border rounded-xl">
            <div className="font-semibold text-sm text-text mb-1">{item.name ?? item.providerName ?? item.vehicleNumber}</div>
            <div className="text-xs text-text-muted mb-2">{item.email ?? item.registrationNumber ?? item.vehicleNumber ?? item.driverName}</div>
            <div className="flex gap-2">
              <button onClick={() => verifyMutation.mutate({ id: item._id, verificationStatus: 'VERIFIED' })}
                disabled={verifyMutation.isPending}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ background: '#16845B' }}>Approve</button>
              <button onClick={() => verifyMutation.mutate({ id: item._id, verificationStatus: 'REJECTED' })}
                disabled={verifyMutation.isPending}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold border border-emergency text-emergency hover:bg-red-50">Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
