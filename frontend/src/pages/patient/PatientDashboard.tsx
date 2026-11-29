import { useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Activity, ChevronRight, Stethoscope, Droplets, Building2 } from 'lucide-react';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

function SOSHoldButton() {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const navigate = useNavigate();

  const start = useCallback(() => {
    if (holding) return;
    setHolding(true);
    let p = 0;
    intervalRef.current = window.setInterval(() => {
      p += 3.33;
      setProgress(Math.min(p, 100));
      if (p >= 100) {
        clearInterval(intervalRef.current!);
        setHolding(false);
        setProgress(0);
        navigate('/patient/sos');
      }
    }, 100);
  }, [holding, navigate]);

  const stop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setHolding(false);
    setProgress(0);
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        {holding && <div className="absolute inset-0 rounded-full animate-ping bg-red-300 opacity-40 scale-110" />}
        <button
          onMouseDown={start} onMouseUp={stop} onMouseLeave={stop}
          onTouchStart={start} onTouchEnd={stop}
          className="w-24 h-24 rounded-full text-white font-bold flex flex-col items-center justify-center select-none shadow-xl transition-transform active:scale-95"
          style={{
            background: `conic-gradient(#E53935 ${progress * 3.6}deg, rgba(229,57,53,0.3) ${progress * 3.6}deg)`,
          }}
          aria-label="Hold for SOS"
        >
          <span className="text-xl">🆘</span>
          <span className="text-xs font-bold">SOS</span>
        </button>
      </div>
      <p className="text-xs text-text-muted">{holding ? 'Keep holding…' : 'Hold 3 sec'}</p>
    </div>
  );
}

export default function PatientDashboard() {
  const { user } = useAuthStore();

  const { data: notifs } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications?limit=3').then(r => r.data.data?.items ?? []),
  });

  const { data: emergencies } = useQuery({
    queryKey: ['my-emergencies'],
    queryFn: () => api.get('/emergencies/my?limit=1').then(r => Array.isArray(r.data.data) ? r.data.data : r.data.data?.items ?? []),
  });

  const latestEmergency = emergencies?.[0];

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text">
          Hello, {user?.name?.split(' ')[0] ?? 'there'} 👋
        </h1>
        <p className="text-text-muted text-sm">Emergency healthcare coordination at your fingertips</p>
      </div>

      <div className="grid md:grid-cols-3 gap-5 mb-6">
        {/* SOS Card */}
        <div className="card md:col-span-1 flex flex-col items-center text-center border-2" style={{ borderColor: 'rgba(229,57,53,0.2)' }}>
          <div className="text-sm font-semibold text-emergency mb-4 uppercase tracking-wide">Emergency SOS</div>
          <SOSHoldButton />
          <p className="text-xs text-text-muted mt-4">Your location will be shared with matched hospitals & ambulances</p>
        </div>

        {/* Quick links */}
        <div className="md:col-span-2 grid grid-cols-2 gap-4">
          {[
            { icon: <Building2 className="w-6 h-6" />, title: 'Find Hospitals', desc: 'Nearby & by speciality', to: '/patient/hospitals' },
            { icon: <Stethoscope className="w-6 h-6" />, title: 'Book Doctor', desc: 'OPD appointments', to: '/patient/doctors' },
            { icon: <Droplets className="w-6 h-6" />, title: 'Blood Banks', desc: 'Find by blood group', to: '/patient/blood-banks' },
            { icon: <Activity className="w-6 h-6" />, title: 'Health Profile', desc: 'QR, medical history', to: '/patient/profile' },
          ].map(({ icon, title, desc, to }) => (
            <Link key={to} to={to} className="card hover:shadow-md transition-all group flex gap-3 items-start p-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#EAF3EF', color: '#063C32' }}>
                {icon}
              </div>
              <div>
                <div className="font-semibold text-sm text-text group-hover:text-primary">{title}</div>
                <div className="text-xs text-text-muted">{desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Latest emergency */}
      {latestEmergency && (
        <div className="card mb-5 border-l-4 border-emergency">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emergency uppercase tracking-wide mb-1">Active / Recent Emergency</div>
              <div className="font-heading font-bold text-text">{latestEmergency.category}</div>
              <div className="text-sm text-text-muted">Status: <span className="font-semibold">{latestEmergency.status}</span></div>
            </div>
            <Link to={`/patient/emergencies/${latestEmergency._id}`} className="btn-outline text-sm py-2 px-4">
              View <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Notifications */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading font-semibold text-base text-text flex items-center gap-2">
            <Bell className="w-4 h-4" /> Recent notifications
          </h2>
          <Link to="/patient/notifications" className="text-xs text-primary font-semibold">View all</Link>
        </div>
        {notifs?.length === 0 && <p className="text-sm text-text-muted">No notifications yet.</p>}
        {notifs?.map((n: any) => (
          <div key={n._id} className="py-2.5 border-b border-border last:border-0">
            <div className="text-sm font-medium text-text">{n.title}</div>
            <div className="text-xs text-text-muted">{n.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
