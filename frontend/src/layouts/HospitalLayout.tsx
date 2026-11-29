import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Heart, LayoutDashboard, Building2, AlertTriangle,
  Stethoscope, Droplets, Bell, LogOut, Menu, X, Calendar, Settings
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/components/Toast';

const NAV_LINKS = [
  { to: '/account', icon: <Settings className="w-4 h-4" />, label: 'Account settings' },
  { to: '/hospital', end: true, icon: <LayoutDashboard className="w-4 h-4" />, label: 'Dashboard' },
  { to: '/hospital/emergencies', icon: <AlertTriangle className="w-4 h-4" />, label: 'Emergencies' },
  { to: '/hospital/readiness', icon: <Settings className="w-4 h-4" />, label: 'Readiness & Beds' },
  { to: '/hospital/profile', icon: <Building2 className="w-4 h-4" />, label: 'Hospital Profile' },
  { to: '/hospital/doctors', icon: <Stethoscope className="w-4 h-4" />, label: 'Doctors' },
  { to: '/hospital/appointments', icon: <Calendar className="w-4 h-4" />, label: 'Appointments' },
  { to: '/hospital/blood-bank', icon: <Droplets className="w-4 h-4" />, label: 'Blood Bank' },
  { to: '/hospital/notifications', icon: <Bell className="w-4 h-4" />, label: 'Notifications' },
];

export default function HospitalLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try { await logout(); } catch { toast('warning', 'Signed out locally. Server logout could not be confirmed.'); }
    navigate('/login', { replace: true });
    toast('info', 'Signed out.');
  };

  return (
    <div className="min-h-screen bg-bg flex">
      <aside className={`fixed inset-y-0 left-0 z-30 w-60 bg-white border-r border-border flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        <div className="h-16 flex items-center px-4 border-b border-border gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: '#063C32' }}>
            <Heart className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-heading font-bold text-base" style={{ color: '#063C32' }}>SAHAYE</span>
          <span className="text-xs text-text-muted ml-auto">Hospital</span>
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
          <div className="text-sm font-semibold text-text truncate mb-1">{user?.name}</div>
          <div className="text-xs text-text-muted mb-3">Hospital Admin</div>
          <button onClick={handleLogout} className="sidebar-link w-full text-emergency hover:bg-red-50">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <div className="flex-1 md:ml-60 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-border flex items-center px-4 gap-3 sticky top-0 z-10">
          <button className="md:hidden" onClick={() => setSidebarOpen(o => !o)}>
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex-1" />
        </header>
        <main className="flex-1 p-6 animate-fade-in"><Outlet /></main>
      </div>
    </div>
  );
}
