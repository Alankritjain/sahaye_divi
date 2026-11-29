import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Building2, MapPin, Phone, Search } from 'lucide-react';
import api from '@/lib/api';

export default function HospitalSearch() {
  const [q, setQ] = useState('');
  const [speciality, setSpeciality] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['hospitals', q, speciality],
    queryFn: () => api.get(`/hospitals?search=${q}&speciality=${speciality}&limit=20`).then(r => r.data.data),
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <Building2 className="w-6 h-6" /> Find Hospitals
        </h1>
        <p className="text-text-muted text-sm">Search verified hospitals by name or speciality</p>
      </div>
      <div className="card mb-5">
        <div className="grid md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input className="input-field pl-9" placeholder="Search hospital name…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <select className="input-field" value={speciality} onChange={e => setSpeciality(e.target.value)}>
            <option value="">All specialities</option>
            {['Cardiology','Neurology','Orthopaedics','Trauma','Paediatrics','Oncology','Multi-speciality'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((h: any) => (
          <div key={h._id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5" style={{ color: '#063C32' }} />
                <div className="font-heading font-semibold text-sm text-text">{h.name}</div>
              </div>
              {h.verificationStatus === 'VERIFIED' && (
                <span className="badge-green text-[10px]">Verified</span>
              )}
            </div>
            <div className="text-xs text-text-muted mb-2 flex items-start gap-1">
              <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" /> {h.address}
            </div>
            {h.specialities?.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {h.specialities.slice(0, 3).map((s: string) => (
                  <span key={s} className="badge-green text-[10px]">{s}</span>
                ))}
              </div>
            )}
            {h.contactPhone && (
              <div className="text-xs text-text-muted flex items-center gap-1 mt-2">
                <Phone className="w-3 h-3" /> {h.contactPhone}
              </div>
            )}
            {h.isEmergencyReady !== undefined && (
              <div className={`text-xs font-semibold mt-2 ${h.isEmergencyReady ? 'text-success' : 'text-emergency'}`}>
                {h.isEmergencyReady ? '✓ Emergency ready' : '✗ Not accepting emergencies'}
              </div>
            )}
          </div>
        ))}
        {!isLoading && items.length === 0 && (
          <div className="col-span-2 text-center py-10 text-text-muted text-sm">No hospitals found. Register your hospital on SAHAYE.</div>
        )}
      </div>
    </div>
  );
}
