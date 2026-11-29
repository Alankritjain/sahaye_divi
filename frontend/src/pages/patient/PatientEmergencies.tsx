import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Loader2, ChevronRight, AlertTriangle, Clock } from 'lucide-react';
import api from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'badge-yellow',
  MATCHED: 'badge-green',
  HOSPITAL_ACCEPTED: 'badge-green',
  AMBULANCE_ASSIGNED: 'badge-green',
  EN_ROUTE: 'badge-green',
  ARRIVED: 'badge-green',
  COMPLETED: 'badge bg-gray-100 text-gray-600',
  CANCELLED: 'badge bg-gray-100 text-gray-500',
};

export default function PatientEmergencies() {
  const { data, isLoading } = useQuery({
    queryKey: ['patient-emergencies'],
    queryFn: () => api.get('/emergencies/my').then(r => r.data.data),
  });

  const items = Array.isArray(data) ? data : data?.items ?? [];

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <AlertTriangle className="w-6 h-6" /> My Emergencies
        </h1>
        <p className="text-text-muted text-sm">History and status of your emergency requests</p>
      </div>
      {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      {!isLoading && items.length === 0 && (
        <div className="card text-center py-10">
          <AlertTriangle className="w-10 h-10 mx-auto text-text-muted mb-3" />
          <div className="font-heading font-semibold text-text mb-1">No emergencies yet</div>
          <div className="text-text-muted text-sm">Use SOS to request emergency coordination.</div>
        </div>
      )}
      <div className="space-y-3">
        {items.map((e: any) => (
          <Link key={e._id} to={`/patient/emergencies/${e._id}`}
            className="card flex items-start justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={STATUS_COLORS[e.status] ?? 'badge'}>{e.status}</span>
              </div>
              <div className="font-heading font-semibold text-sm text-text">{e.category}</div>
              <div className="text-xs text-text-muted flex items-center gap-1 mt-1">
                <Clock className="w-3 h-3" />
                {new Date(e.createdAt).toLocaleString('en-IN')}
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-text-muted mt-1" />
          </Link>
        ))}
      </div>
    </div>
  );
}
