import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Heart, LayoutDashboard, AlertTriangle, User, Hospital, Stethoscope, Droplets, Bell, LogOut, Menu, X, CalendarDays } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/components/Toast';

const NAV_LINKS = [
  { to: '/account', icon: <User className="w-4 h-4" />, label: 'Account settings' },
  { to: '/patient', end: true, icon: <LayoutDashboard className="w-4 h-4" />, label: 'Dashboard' },
  { to: '/patient/sos', icon: <AlertTriangle className="w-4 h-4" />, label: 'SOS Emergency' },
  { to: '/patient/profile', icon: <User className="w-4 h-4" />, label: 'My Profile' },
  { to: '/patient/emergencies', icon: <AlertTriangle className="w-4 h-4" />, label: 'My Emergencies' },
  { to: '/patient/hospitals', icon: <Hospital className="w-4 h-4" />, label: 'Find Hospitals' },
  { to: '/patient/doctors', icon: <Stethoscope className="w-4 h-4" />, label: 'Doctors' },
  { to: '/patient/appointments', icon: <CalendarDays className="w-4 h-4" />, label: 'My appointments' },
  { to: '/patient/blood-banks', icon: <Droplets className="w-4 h-4" />, label: 'Blood Banks' },
  { to: '/patient/notifications', icon: <Bell className="w-4 h-4" />, label: 'Notifications' },
];

export default function PatientLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try { await logout(); } catch { toast('warning', 'Signed out locally. Server logout could not be confirmed.'); }
    navigate('/login', { replace: true });
    toast('info', 'Signed out successfully.');
  };

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-30 w-60 bg-white border-r border-border flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        <div className="h-16 flex items-center px-4 border-b border-border gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#063C32' }}>
            <Heart className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-heading font-bold text-base" style={{ color: '#063C32' }}>SAHAYE</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
          {NAV_LINKS.map(({ to, end, icon, label }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
              {icon} {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-tint flex items-center justify-center">
              <User className="w-4 h-4" style={{ color: '#063C32' }} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-text truncate">{user?.name}</div>
              <div className="text-xs text-text-muted">Patient</div>
            </div>
          </div>
          <button onClick={handleLogout} className="sidebar-link w-full text-emergency hover:bg-red-50">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <div className="flex-1 md:ml-60 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-border flex items-center px-4 gap-3 sticky top-0 z-10">
          <button className="md:hidden" onClick={() => setSidebarOpen(o => !o)}>
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex-1" />
          <NavLink to="/patient/notifications" className="relative p-2 rounded-lg hover:bg-tint">
            <Bell className="w-5 h-5 text-text-muted" />
          </NavLink>
        </header>
        <main className="flex-1 p-6 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
