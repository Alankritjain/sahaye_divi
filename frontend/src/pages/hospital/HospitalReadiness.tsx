import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useState } from 'react';
import { Loader2, Settings, Save, BedDouble, RefreshCw } from 'lucide-react';
import api from '@/lib/api';
import { toast } from '@/components/Toast';

type HospitalRecord = {
  _id: string;
  name: string;
  emergencyReady: boolean;
  acceptingEmergencies: boolean;
  verificationStatus: string;
  totalBeds: number;
  availableBeds: number;
  icuTotal: number;
  icuAvailable: number;
};

type BedCounts = Pick<HospitalRecord, 'totalBeds' | 'availableBeds' | 'icuTotal' | 'icuAvailable'>;

export default function HospitalReadiness() {
  const qc = useQueryClient();
  const [selectedHospitalId, setSelectedHospitalId] = useState('');

  const { data: hospitals = [], isLoading, isError, refetch } = useQuery<HospitalRecord[]>({
    queryKey: ['my-hospital'],
    queryFn: () => api.get('/hospitals/mine').then(r => r.data.data),
  });
  const hospital = hospitals.find(item => item._id === selectedHospitalId) ?? hospitals[0];

  const readinessMutation = useMutation({
    mutationFn: ({ id, emergencyReady }: { id: string; emergencyReady: boolean }) =>
      api.patch(`/hospitals/${id}/readiness`, {
        emergencyReady,
        acceptingEmergencies: emergencyReady,
      }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-hospital'] });
      toast('success', 'Emergency readiness updated.');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Update failed'),
  });

  const bedsMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BedCounts }) =>
      api.patch(`/hospitals/${id}/beds`, payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-hospital'] });
      toast('success', 'Bed counts updated.');
    },
    onError: (err: any) => toast('error', err?.response?.data?.message ?? 'Update failed'),
  });

  const { register, handleSubmit } = useForm<BedCounts>({
    values: hospital ? {
      totalBeds: hospital.totalBeds ?? 0,
      availableBeds: hospital.availableBeds ?? 0,
      icuTotal: hospital.icuTotal ?? 0,
      icuAvailable: hospital.icuAvailable ?? 0,
    } : undefined,
  });

  if (isLoading) return <div className="flex gap-2 items-center text-text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>;

  if (isError) return (
    <div className="max-w-2xl card" role="alert">
      <p className="text-sm text-emergency mb-3">Hospital records could not be loaded.</p>
      <button type="button" onClick={() => refetch()} className="btn-primary inline-flex items-center gap-2">
        <RefreshCw className="w-4 h-4" /> Retry
      </button>
    </div>
  );

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <Settings className="w-6 h-6" /> Readiness & Bed Management
        </h1>
        <p className="text-text-muted text-sm">Update your emergency status and bed availability</p>
      </div>

      {hospitals.length === 0 ? (
        <div className="card text-sm text-text-muted">
          No hospital profile is linked to this account yet. Complete hospital onboarding before updating readiness or bed availability.
        </div>
      ) : <>
      {hospitals.length > 1 && (
        <div className="mb-5">
          <label htmlFor="hospital-record" className="label">Hospital profile</label>
          <select id="hospital-record" className="input-field" value={hospital?._id ?? ''} onChange={event => setSelectedHospitalId(event.target.value)}>
            {hospitals.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
          </select>
        </div>
      )}

      {/* Emergency readiness toggle */}
      <div className="card mb-5">
        <h2 className="font-heading font-semibold text-base text-text mb-3">Emergency Readiness</h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium text-text">Currently accepting emergencies</div>
            <div className={`text-sm font-semibold mt-0.5 ${hospital?.acceptingEmergencies ? 'text-success' : 'text-emergency'}`}>
              {hospital?.acceptingEmergencies ? 'OPEN — Accepting emergency requests' : 'CLOSED — Not accepting requests'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => readinessMutation.mutate({ id: hospital!._id, emergencyReady: !hospital?.emergencyReady })}
            disabled={readinessMutation.isPending || hospital?.verificationStatus === 'REJECTED'}
            className={`px-5 py-2.5 rounded-lg font-semibold text-sm text-white transition-all disabled:opacity-50 ${hospital?.acceptingEmergencies ? 'bg-emergency hover:bg-red-700' : 'bg-success hover:bg-green-700'}`}>
            {readinessMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (hospital?.acceptingEmergencies ? 'Mark closed' : 'Mark open')}
          </button>
        </div>
        {hospital?.verificationStatus === 'REJECTED' && <p className="mt-3 text-xs text-emergency">A rejected hospital cannot enable emergency readiness. Contact an administrator.</p>}
      </div>

      {/* Bed counts */}
      <form className="card" onSubmit={handleSubmit((payload) => bedsMutation.mutate({ id: hospital!._id, payload }))}>
        <h2 className="font-heading font-semibold text-base text-text mb-1 flex items-center gap-2">
          <BedDouble className="w-5 h-5" /> Bed Availability
        </h2>
        <p className="text-xs text-text-muted mb-4">Update these figures regularly. Availability is reported by the hospital and is not independently verified.</p>
        <div className="grid grid-cols-2 gap-4 mb-4">
          {[
            { name: 'totalBeds', label: 'Total beds' },
            { name: 'availableBeds', label: 'Available beds' },
            { name: 'icuTotal', label: 'Total ICU beds' },
            { name: 'icuAvailable', label: 'Available ICU beds' },
          ].map(({ name, label }) => (
            <div key={name}>
              <label htmlFor={`hospital-${name}`} className="label">{label}</label>
              <input id={`hospital-${name}`} type="number" min="0" step="1" required className="input-field" {...register(name as keyof BedCounts, { valueAsNumber: true, min: 0 })} />
            </div>
          ))}
        </div>
        <button type="submit" disabled={bedsMutation.isPending} className="btn-primary flex items-center gap-2">
          {bedsMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Update bed counts
        </button>
      </form>
      </>}
    </div>
  );
}
