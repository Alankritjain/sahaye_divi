import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Loader2, RefreshCw, XCircle } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';

type Appointment = {
  _id: string;
  doctorName: string;
  hospitalName: string;
  scheduledDate: string;
  timeSlot: string;
  reason?: string;
  status: 'REQUESTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
};

export default function PatientAppointments() {
  const queryClient = useQueryClient();
  const { data: appointments = [], isLoading, isError, refetch } = useQuery<Appointment[]>({
    queryKey: ['my-appointments'],
    queryFn: () => api.get('/appointments/my').then(response => response.data.data),
  });

  const cancelMutation = useMutation({
    mutationFn: (appointmentId: string) => api.patch(`/appointments/${appointmentId}/status`, { status: 'CANCELLED' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
      toast('success', 'Appointment cancelled.');
    },
    onError: error => toast('error', errorMessage(error, 'Appointment could not be cancelled.')),
  });

  return (
    <div className="max-w-4xl">
      <header className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <CalendarDays className="w-6 h-6" /> My appointments
        </h1>
        <p className="text-text-muted text-sm">Your OPD requests and booking status</p>
      </header>

      {isLoading && <div className="flex items-center gap-2 text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading appointments…</div>}
      {isError && <div className="card flex items-center justify-between gap-3 text-sm text-emergency" role="alert">
        <span>Appointments could not be loaded.</span>
        <button type="button" className="btn-outline inline-flex items-center gap-2" onClick={() => refetch()}><RefreshCw className="w-4 h-4" /> Retry</button>
      </div>}
      {!isLoading && !isError && appointments.length === 0 && (
        <div className="card py-8 text-center text-sm text-text-muted">No appointments yet. Choose a verified doctor to request an OPD slot.</div>
      )}
      <div className="space-y-3">
        {appointments.map(appointment => (
          <article key={appointment._id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-text">{appointment.doctorName}</h2>
              <p className="text-sm text-text-muted">{appointment.hospitalName}</p>
              <p className="mt-2 text-sm text-text">{appointment.scheduledDate} at {appointment.timeSlot}</p>
              {appointment.reason && <p className="mt-1 text-xs text-text-muted">Reason: {appointment.reason}</p>}
            </div>
            <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
              <span className="rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-primary">{appointment.status}</span>
              {['REQUESTED', 'CONFIRMED'].includes(appointment.status) && (
                <button type="button" className="btn-outline inline-flex items-center gap-2 text-sm" disabled={cancelMutation.isPending}
                  onClick={() => { if (window.confirm('Cancel this appointment?')) cancelMutation.mutate(appointment._id); }}>
                  <XCircle className="w-4 h-4" /> Cancel
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}