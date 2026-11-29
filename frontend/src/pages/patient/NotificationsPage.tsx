import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Loader2, CheckCheck } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications?limit=50').then(r => r.data.data),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all').then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast('success', 'All notifications marked as read');
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
            <Bell className="w-6 h-6" /> Notifications
          </h1>
          <p className="text-text-muted text-sm">Platform alerts and updates</p>
        </div>
        {items.some((n: any) => !n.isRead) && (
          <button onClick={() => markAllMutation.mutate()} disabled={markAllMutation.isPending}
            className="btn-outline text-sm py-2 px-3 flex items-center gap-1.5">
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>
      {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      {!isLoading && items.length === 0 && (
        <div className="card text-center py-10">
          <Bell className="w-10 h-10 mx-auto text-text-muted mb-3" />
          <div className="font-semibold text-text mb-1">No notifications</div>
          <div className="text-text-muted text-sm">You'll receive alerts here for emergencies, appointments and updates.</div>
        </div>
      )}
      <div className="space-y-2">
        {items.map((n: any) => (
          <div key={n._id}
            className={`card transition-all border ${n.isRead ? 'opacity-70' : 'border-primary/20 bg-tint/30'}`}>
            <div className="flex items-start gap-3">
              <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${n.isRead ? 'bg-border' : 'bg-primary'}`} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm text-text">{n.title}</div>
                <div className="text-sm text-text-muted mt-0.5">{n.body}</div>
                <div className="text-xs text-text-muted mt-1">{new Date(n.createdAt).toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
