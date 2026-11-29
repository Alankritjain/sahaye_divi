import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Droplets, MapPin, Phone } from 'lucide-react';
import api from '@/lib/api';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

export default function BloodBankSearch() {
  const [group, setGroup] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['blood-banks', group],
    queryFn: () => api.get(`/blood-banks?bloodGroup=${group}&limit=20`).then(r => r.data.data),
  });

  const items = data?.items ?? [];

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text flex items-center gap-2">
          <Droplets className="w-6 h-6" /> Blood Banks
        </h1>
        <p className="text-text-muted text-sm">Find blood availability by group and location</p>
      </div>
      <div className="card mb-5">
        <div>
          <label className="label mb-2">Filter by blood group</label>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setGroup('')}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-all ${!group ? 'bg-primary text-white border-primary' : 'border-border text-text-muted'}`}>
              All
            </button>
            {BLOOD_GROUPS.map(g => (
              <button key={g} onClick={() => setGroup(g)}
                className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-all ${group === g ? 'text-white border-emergency' : 'border-border text-text-muted'}`}
                style={group === g ? { background: '#E53935' } : {}}>
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>
      {isLoading && <div className="flex gap-2 text-text-muted items-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>}
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((bb: any) => (
          <div key={bb._id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start gap-2 mb-2">
              <Droplets className="w-5 h-5 mt-0.5" style={{ color: '#E53935' }} />
              <div>
                <div className="font-heading font-semibold text-sm text-text">{bb.name}</div>
                {bb.verificationStatus === 'VERIFIED' && <span className="badge-green text-[10px]">Verified</span>}
              </div>
            </div>
            <div className="text-xs text-text-muted flex items-start gap-1 mb-3">
              <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" /> {bb.address}
            </div>
            {bb.inventory && bb.inventory.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-text mb-2">Available blood groups:</div>
                <div className="flex flex-wrap gap-1.5">
                  {bb.inventory.map((inv: any) => (
                    <div key={inv.bloodGroup} className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold ${inv.units > 0 ? 'bg-tint text-success' : 'bg-gray-100 text-gray-400'}`}>
                      <span style={{ color: inv.units > 0 ? '#E53935' : undefined }}>{inv.bloodGroup}</span>
                      <span>{inv.units}u</span>
                      {inv.isStale && <span className="text-yellow-600">⚠</span>}
                    </div>
                  ))}
                </div>
                {bb.inventory.some((i: any) => i.isStale) && (
                  <p className="text-xs text-yellow-600 mt-2">⚠ Some inventory data is older than 24h — verify before proceeding</p>
                )}
              </div>
            )}
            {bb.phone && (
              <div className="text-xs text-text-muted flex items-center gap-1 mt-3">
                <Phone className="w-3 h-3" /> {bb.phone}
              </div>
            )}
          </div>
        ))}
        {!isLoading && items.length === 0 && (
          <div className="col-span-2 text-center py-10 text-text-muted text-sm">No blood banks found.</div>
        )}
      </div>
    </div>
  );
}
