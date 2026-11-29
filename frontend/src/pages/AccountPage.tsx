import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { clearSession, errorMessage } from '@/lib/api';
import { roleHome, useAuthStore } from '@/store/authStore';
import { toast } from '@/components/Toast';

export default function AccountPage() {
  const { user, loadMe, logout } = useAuthStore();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const profile = useForm<{ name: string; phone: string }>({ values: { name: user?.name || '', phone: user?.phone || '' } });
  const password = useForm<{ currentPassword: string; newPassword: string; confirmPassword: string }>();
  const save = profile.handleSubmit(async (values) => {
    setError('');
    try { await api.patch('/auth/me', values); await loadMe(); toast('success', 'Account saved.'); }
    catch (err) { setError(errorMessage(err)); }
  });
  const change = password.handleSubmit(async ({ confirmPassword, ...values }) => {
    setError('');
    if (values.newPassword !== confirmPassword) { setError('Passwords do not match.'); return; }
    try {
      await api.post('/auth/change-password', values);
      clearSession();
      toast('success', 'Password changed. Sign in with your new password.');
      navigate('/login');
    } catch (err) { setError(errorMessage(err)); }
  });
  return <main className="min-h-screen bg-bg p-5 md:p-10"><div className="max-w-2xl mx-auto space-y-6">
    <div className="flex justify-between"><Link to={user?.role === 'DOCTOR' ? '/' : roleHome(user?.role)} className="text-primary underline">Back to SAHAYE</Link>
      <button onClick={() => { void logout().catch(() => toast('warning', 'Signed out on this device. Server logout could not be confirmed.')); }}>Sign out</button></div>
    <h1 className="font-heading text-3xl text-primary">Account settings</h1>
    <p>{user?.email} · {user?.role} · {user?.status.replaceAll('_', ' ')}</p>
    {user?.status === 'PENDING_VERIFICATION' && <p className="card">Your provider account is awaiting administrator verification. Registration does not confirm access to patient records.</p>}
    {user?.role === 'DOCTOR' && <p className="card">Your account is saved. The doctor operations portal is still under development.</p>}
    {error && <p role="alert" className="text-emergency">{error}</p>}
    <form onSubmit={save} className="card space-y-4">
      <h2 className="text-xl font-semibold">Contact details</h2>
      <label className="label">Full name<input className="input-field" required minLength={2} maxLength={120} autoComplete="name" {...profile.register('name')} /></label>
      <label className="label">Mobile number<input className="input-field" required type="tel" autoComplete="tel" {...profile.register('phone')} /></label>
      <button className="btn-primary" disabled={profile.formState.isSubmitting}>Save account</button>
    </form>
    <form onSubmit={change} className="card space-y-4">
      <h2 className="text-xl font-semibold">Change password</h2>
      <p className="text-text-muted">Use 10–72 characters with uppercase, lowercase, a number and a symbol. Changing your password ends all sessions.</p>
      <label className="label">Current password<input className="input-field" required type="password" autoComplete="current-password" {...password.register('currentPassword')} /></label>
      <label className="label">New password<input className="input-field" required type="password" minLength={10} maxLength={72} autoComplete="new-password" {...password.register('newPassword')} /></label>
      <label className="label">Confirm new password<input className="input-field" required type="password" autoComplete="new-password" {...password.register('confirmPassword')} /></label>
      <button className="btn-primary" disabled={password.formState.isSubmitting}>Change password</button>
    </form>
  </div></main>;
}
