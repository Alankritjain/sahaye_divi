import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Stethoscope, Search, Calendar } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

type OpdSlot = { day: string; startTime: string; endTime: string; slotDurationMinutes?: number };
type DoctorRecord = { _id: string; name: string; speciality: string; consultationFee?: number; verificationStatus: string; opdSchedule: OpdSlot[] };

export default function DoctorSearch() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [bookingDoctor, setBookingDoctor] = useState<DoctorRecord | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['doctors-search', q, speciality],
    queryFn: () => api.get('/doctors', { params: { search: q, speciality, availableForOpd: true, verifiedOnly: true, limit: 20 } }).then(r => r.data.data),
  });

  const appointmentMutation = useMutation({
    mutationFn: (payload: { doctorId: string; scheduledDate: string; timeSlot: string; reason?: string }) =>
      api.post('/appointments', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      toast('success', 'Appointment request submitted.');
      setBookingDoctor(null);
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Booking failed'),
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <Stethoscope className="w-6 h-6" /> Find Doctors
        </h1>
        <p className="text-text-muted text-sm">Search verified doctors and book OPD appointments</p>
      </div>
      <div className="card mb-5">
        <div className="grid md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input className="input-field pl-9" placeholder="Search doctor name…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <select className="input-field" value={speciality} onChange={e => setSpeciality(e.target.value)}>
            <option value="">All specialities</option>
            {['Cardiologist','Neurologist','Orthopaedic','Paediatrician','General Physician','Oncologist','Radiologist'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((d: DoctorRecord) => (
          <div key={d._id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#EAF3EF' }}>
                <Stethoscope className="w-5 h-5" style={{ color: '#063C32' }} />
              </div>
              <div>
                <div className="font-heading font-semibold text-sm text-text">{d.name}</div>
                <div className="text-xs text-text-muted">{d.speciality}</div>
                {d.verificationStatus === 'VERIFIED' && <span className="badge-green text-[10px] mt-1">Verified</span>}
              </div>
            </div>
            {d.consultationFee != null && (
              <div className="text-xs text-text-muted mb-2">Fee: ₹{d.consultationFee}</div>
            )}
            <button
              onClick={() => setBookingDoctor(d)}
              className="btn-primary text-xs py-2 px-3 w-full"
            >
              <Calendar className="w-3.5 h-3.5" /> Book appointment
            </button>
          </div>
        ))}
        {!isLoading && items.length === 0 && (
          <div className="col-span-2 text-center py-10 text-text-muted text-sm">No doctors found.</div>
        )}
      </div>

      {/* Booking modal */}
      {bookingDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="font-heading font-bold text-lg text-text mb-1">Book appointment</h3>
            <p className="text-text-muted text-sm mb-4">with {bookingDoctor.name} · {bookingDoctor.speciality}</p>
            <BookingForm
              doctorId={bookingDoctor._id}
              schedule={bookingDoctor.opdSchedule ?? []}
              onSubmit={(payload: { doctorId: string; scheduledDate: string; timeSlot: string; reason?: string }) => appointmentMutation.mutate(payload)}
              onCancel={() => setBookingDoctor(null)}
              loading={appointmentMutation.isPending}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function BookingForm({ doctorId, schedule, onSubmit, onCancel, loading }: {
  doctorId: string;
  schedule: OpdSlot[];
  onSubmit: (payload: { doctorId: string; scheduledDate: string; timeSlot: string; reason?: string }) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const times = getAvailableTimes(schedule, date);

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="appointment-date" className="label">Date</label>
        <input type="date" className="input-field" value={date} onChange={e => setDate(e.target.value)}
          id="appointment-date"
          min={new Date().toISOString().substring(0, 10)} />
      </div>
      <div>
        <label htmlFor="appointment-time" className="label">Available OPD time</label>
        <select id="appointment-time" className="input-field" value={time} onChange={e => setTime(e.target.value)} disabled={!date || times.length === 0}>
          <option value="">Choose a time</option>
          {times.map(slot => <option key={slot} value={slot}>{slot}</option>)}
        </select>
        {date && times.length === 0 && <p className="text-xs text-text-muted mt-1">No published OPD slots are available on this date.</p>}
      </div>
      <div>
        <label htmlFor="appointment-reason" className="label">Reason <span className="text-text-muted font-normal">(optional)</span></label>
        <input id="appointment-reason" className="input-field" value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for visit" />
      </div>
      <div className="flex gap-2 pt-2">
        <button type="button" onClick={onCancel} className="btn-outline flex-1">Cancel</button>
        <button
          type="button"
          disabled={!date || !time || loading}
          onClick={() => onSubmit({ doctorId, scheduledDate: date, timeSlot: time, reason: reason || undefined })}
          className="btn-primary flex-1"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Request appointment'}
        </button>
      </div>
    </div>
  );
}

function getAvailableTimes(schedule: OpdSlot[], date: string) {
  if (!date) return [];
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const times = new Set<string>();
  for (const slot of schedule.filter(item => item.day.toLowerCase() === weekday.toLowerCase())) {
    const [startHour, startMinute] = slot.startTime.split(':').map(Number);
    const [endHour, endMinute] = slot.endTime.split(':').map(Number);
    const duration = slot.slotDurationMinutes ?? 15;
    if (![startHour, startMinute, endHour, endMinute, duration].every(Number.isFinite) || duration <= 0) continue;
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    for (let minute = start; minute + duration <= end; minute += duration) {
      times.add(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`);
    }
  }
  return [...times].sort();
}
