import { create } from 'zustand';
import api, { clearSession } from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';

export type UserRole = 'PATIENT' | 'GUARDIAN' | 'HOSPITAL' | 'DOCTOR' | 'AMBULANCE' | 'ADMIN';
export interface AuthUser { id: string; email: string; name: string; role: UserRole; phone?: string; status: string }
export interface RegisterData { email: string; password: string; name: string; phone: string; role: UserRole; termsAccepted: boolean }
interface AuthState {
  user: AuthUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  sessionChecked: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  setTokens: (access: string, refresh: string) => void;
  loadMe: () => Promise<void>;
}
export const roleHome = (role?: UserRole) => role === 'GUARDIAN' || role === 'PATIENT' ? '/patient' : role === 'DOCTOR' ? '/account' : role ? `/${role.toLowerCase()}` : '/login';
const empty = { user: null, token: null, refreshToken: null, isAuthenticated: false, sessionChecked: true };
let sessionVersion = 0;
export const useAuthStore = create<AuthState>()((set) => {
  const accept = (data: { user: AuthUser; accessToken: string; refreshToken: string }) => {
    sessionVersion += 1;
    disconnectSocket();
    localStorage.setItem('sahaye_token', data.accessToken);
    localStorage.setItem('sahaye_refresh_token', data.refreshToken);
    set({ user: data.user, token: data.accessToken, refreshToken: data.refreshToken, isAuthenticated: true, sessionChecked: true });
  };
  return {
    ...empty,
    sessionChecked: !localStorage.getItem('sahaye_token'),
    token: localStorage.getItem('sahaye_token'),
    refreshToken: localStorage.getItem('sahaye_refresh_token'),
    login: async (email, password) => accept((await api.post('/auth/login', { email, password })).data.data),
    register: async (payload) => accept((await api.post('/auth/register', payload)).data.data),
    logout: async () => {
      const refreshToken = localStorage.getItem('sahaye_refresh_token');
      clearSession();
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    },
    setTokens: (access, refresh) => {
      localStorage.setItem('sahaye_token', access);
      localStorage.setItem('sahaye_refresh_token', refresh);
      set({ token: access, refreshToken: refresh });
    },
    loadMe: async () => {
      const version = sessionVersion;
      if (!localStorage.getItem('sahaye_token')) { set(empty); return; }
      const { data } = await api.get('/auth/me');
      if (version === sessionVersion && localStorage.getItem('sahaye_token')) set({ user: data.data, isAuthenticated: true, sessionChecked: true });
    },
  };
});
window.addEventListener('sahaye:session-ended', () => { sessionVersion += 1; disconnectSocket(); useAuthStore.setState(empty); });
window.addEventListener('sahaye:tokens', (event) => {
  const tokens = (event as CustomEvent).detail;
  disconnectSocket();
  useAuthStore.setState({ token: tokens.accessToken, refreshToken: tokens.refreshToken, user: tokens.user });
});
window.addEventListener('storage', (event) => {
  if (event.key === 'sahaye_token') window.location.reload();
});
