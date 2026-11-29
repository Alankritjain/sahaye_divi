import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
export const api = axios.create({ baseURL: BASE_URL, timeout: 15000, headers: { 'Content-Type': 'application/json' } });
let refreshInFlight: Promise<string> | null = null;

export function clearSession() {
  localStorage.removeItem('sahaye_token');
  localStorage.removeItem('sahaye_refresh_token');
  localStorage.removeItem('sahaye-auth');
  window.dispatchEvent(new Event('sahaye:session-ended'));
}
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sahaye_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use((res) => {
  const body = res.data;
  if (!(body && typeof body === 'object' && 'success' in body && 'data' in body)) res.data = { success: true, data: body };
  return res;
});
api.interceptors.response.use((res) => res, async (error) => {
  const original = error.config;
  const publicAuth = /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(original?.url || '');
  if (error.response?.status !== 401 || !original || publicAuth) return Promise.reject(error);
  if (original._retry) { clearSession(); return Promise.reject(error); }
  original._retry = true;
  const refreshToken = localStorage.getItem('sahaye_refresh_token');
  if (!refreshToken) { clearSession(); return Promise.reject(error); }
  try {
    if (!refreshInFlight) {
      refreshInFlight = axios.post(`${BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 15000 }).then(({ data }) => {
        const tokens = data.data ?? data;
        if (localStorage.getItem('sahaye_refresh_token') !== refreshToken) throw new Error('Session changed');
        localStorage.setItem('sahaye_token', tokens.accessToken);
        localStorage.setItem('sahaye_refresh_token', tokens.refreshToken);
        window.dispatchEvent(new CustomEvent('sahaye:tokens', { detail: tokens }));
        return tokens.accessToken;
      }).finally(() => { refreshInFlight = null; });
    }
    const accessToken = await refreshInFlight;
    original.headers.Authorization = `Bearer ${accessToken}`;
    return api(original);
  } catch (refreshError) {
    if (axios.isAxiosError(refreshError) && [400, 401, 403].includes(refreshError.response?.status ?? 0)
      && localStorage.getItem('sahaye_refresh_token') === refreshToken) clearSession();
    return Promise.reject(refreshError);
  }
});
export function errorMessage(error: unknown, fallback = 'Request failed. Please retry.'): string {
  if (!axios.isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  return Array.isArray(message) ? message.join('. ') : typeof message === 'string' ? message : fallback;
}
export default api;
