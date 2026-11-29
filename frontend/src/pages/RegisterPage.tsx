import type React from 'react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Heart, Eye, EyeOff, Loader2, User, Building2, Ambulance, Stethoscope } from 'lucide-react';
import { roleHome, useAuthStore, type UserRole } from '@/store/authStore';
import { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().email('Invalid email'),
  phone: z.string().regex(/^(?:[6-9]\d{9}|\+[1-9][\d\s-]{7,18})$/, 'Use a 10-digit Indian mobile or international number with country code'),
  password: z.string().regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,72}$/, 'Use 10–72 characters with uppercase, lowercase, a number and a symbol'),
  termsAccepted: z.boolean().refine(value => value, 'Please accept the terms and privacy notice'),
  confirmPassword: z.string(),
  role: z.enum(['PATIENT', 'GUARDIAN', 'HOSPITAL', 'DOCTOR', 'AMBULANCE'] as const),
}).refine(d => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

type FormData = z.infer<typeof schema>;

const ROLES: { value: Exclude<UserRole, 'ADMIN'>; label: string; icon: React.ReactNode; desc: string }[] = [
  { value: 'PATIENT', label: 'Patient', icon: <User className="w-5 h-5" />, desc: 'Access SOS, doctors, blood bank' },
  { value: 'HOSPITAL', label: 'Hospital', icon: <Building2 className="w-5 h-5" />, desc: 'Manage beds & emergencies' },
  { value: 'AMBULANCE', label: 'Ambulance', icon: <Ambulance className="w-5 h-5" />, desc: 'Accept trip assignments' },
  { value: 'DOCTOR', label: 'Doctor', icon: <Stethoscope className="w-5 h-5" />, desc: 'Manage appointments & OPD' },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultRole = (searchParams.get('role') ?? 'PATIENT') as UserRole;
  const { register: authRegister } = useAuthStore();
  const [showPass, setShowPass] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: ['PATIENT', 'GUARDIAN', 'HOSPITAL', 'DOCTOR', 'AMBULANCE'].includes(defaultRole) ? defaultRole as FormData['role'] : 'PATIENT', termsAccepted: false },
  });

  const selectedRole = watch('role');

  const onSubmit = async (data: FormData) => {
    try {
      await authRegister({
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone,
        role: data.role,
        termsAccepted: data.termsAccepted,
      });
      navigate(roleHome(data.role), { replace: true });
      toast('success', 'Account created! Welcome to SAHAYE.');
    } catch (err: any) {
      toast('error', errorMessage(err, 'Registration failed.'));
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: '#063C32' }}>
            <Heart className="w-5 h-5 text-white" />
          </div>
          <span className="font-heading font-bold text-xl" style={{ color: '#063C32' }}>SAHAYE</span>
        </Link>
        <div className="card shadow-lg">
          <h2 className="font-heading font-bold text-2xl text-text mb-1">Create account</h2>
          <p className="text-text-muted text-sm mb-6">Join SAHAYE as a patient, hospital, ambulance or doctor</p>

          {/* Role selector */}
          <div className="mb-5">
            <label className="label mb-2">I am a …</label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map(r => (
                <button key={r.value} type="button"
                  onClick={() => setValue('role', r.value)}
                  className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all ${selectedRole === r.value ? 'border-primary bg-tint' : 'border-border hover:border-primary/40'}`}>
                  <div className={selectedRole === r.value ? 'text-primary' : 'text-text-muted'}>{r.icon}</div>
                  <div>
                    <div className="font-semibold text-sm text-text">{r.label}</div>
                    <div className="text-xs text-text-muted">{r.desc}</div>
                  </div>
                </button>
              ))}
            </div>
            {errors.role && <p className="text-emergency text-xs mt-1">{errors.role.message}</p>}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Full name</label>
              <input className={`input-field ${errors.name ? 'border-emergency' : ''}`} placeholder="Your name" {...register('name')} />
              {errors.name && <p className="text-emergency text-xs mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className={`input-field ${errors.email ? 'border-emergency' : ''}`} placeholder="you@example.com" {...register('email')} />
              {errors.email && <p className="text-emergency text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label" htmlFor="register-phone">Mobile number</label>
              <input id="register-phone" type="tel" autoComplete="tel" className="input-field" placeholder="9876543210" {...register('phone')} />
              {errors.phone && <p className="text-emergency text-sm">{errors.phone.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input type={showPass ? 'text' : 'password'}
                  className={`input-field pr-10 ${errors.password ? 'border-emergency' : ''}`}
                  placeholder="At least 10 characters" autoComplete="new-password" {...register('password')} />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-emergency text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Confirm password</label>
              <input type={showPass ? 'text' : 'password'}
                className={`input-field ${errors.confirmPassword ? 'border-emergency' : ''}`}
                placeholder="Repeat password" {...register('confirmPassword')} />
              {errors.confirmPassword && <p className="text-emergency text-xs mt-1">{errors.confirmPassword.message}</p>}
            </div>
            <label className="flex gap-2 text-sm items-start"><input type="checkbox" {...register('termsAccepted')} />
              <span>I accept the <Link to="/terms" target="_blank" className="underline">terms</Link> and <Link to="/privacy" target="_blank" className="underline">privacy notice</Link>.</span>
            </label>
            {errors.termsAccepted && <p className="text-emergency text-sm">{errors.termsAccepted.message}</p>}
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Create account'}
            </button>
          </form>
          <p className="text-center text-sm text-text-muted mt-6">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold" style={{ color: '#063C32' }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
