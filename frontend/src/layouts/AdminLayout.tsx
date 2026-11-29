import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Heart, LayoutDashboard, Users, Building2, Ambulance, Droplets, AlertTriangle, FileText, MessageSquare, Settings, LogOut, Menu, X, Stethoscope } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/components/Toast';

const NAV_LINKS = [
  { to: '/account', icon: <Settings className="w-4 h-4" />, label: 'Account settings' },
  { to: '/admin', end: true, icon: <LayoutDashboard className="w-4 h-4" />, label: 'Dashboard' },
  { to: '/admin/users', icon: <Users className="w-4 h-4" />, label: 'Users' },
  { to: '/admin/hospitals', icon: <Building2 className="w-4 h-4" />, label: 'Hospitals' },
  { to: '/admin/doctors', icon: <Stethoscope className="w-4 h-4" />, label: 'Doctors' },
  { to: '/admin/ambulances', icon: <Ambulance className="w-4 h-4" />, label: 'Ambulances' },
  { to: '/admin/blood-banks', icon: <Droplets className="w-4 h-4" />, label: 'Blood Banks' },
  { to: '/admin/emergencies', icon: <AlertTriangle className="w-4 h-4" />, label: 'Emergencies' },
  { to: '/admin/audit-logs', icon: <FileText className="w-4 h-4" />, label: 'Audit Logs' },
  { to: '/admin/complaints', icon: <MessageSquare className="w-4 h-4" />, label: 'Complaints' },
  { to: '/admin/config', icon: <Settings className="w-4 h-4" />, label: 'Platform Config' },
];

export default function AdminLayout() {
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
          <span className="text-xs text-emergency ml-auto font-semibold">ADMIN</span>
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
          <div className="text-xs text-emergency mb-3 font-semibold">Administrator</div>
          <button onClick={handleLogout} className="sidebar-link w-full text-emergency hover:bg-red-50">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <div className="flex-1 md:ml-60 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-border flex items-center px-4 sticky top-0 z-10">
          <button className="md:hidden" onClick={() => setSidebarOpen(o => !o)}>
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex-1" />
          <div className="text-xs font-semibold px-3 py-1 rounded-full" style={{ background: '#EAF3EF', color: '#063C32' }}>
            Admin Panel
          </div>
        </header>
        <main className="flex-1 p-6 animate-fade-in"><Outlet /></main>
      </div>
    </div>
  );
}
