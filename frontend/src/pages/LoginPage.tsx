import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Heart, Eye, EyeOff, Loader2 } from 'lucide-react';
import { roleHome, useAuthStore } from '@/store/authStore';
import { errorMessage } from '@/lib/api';
import { toast } from '@/components/Toast';

const schema = z.object({
  email: z.string().trim().min(3, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '';
  const { login } = useAuthStore();
  const [showPass, setShowPass] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      await login(data.email, data.password);
      const freshUser = useAuthStore.getState().user;
      const dest = redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.includes('\\') ? redirect : roleHome(freshUser?.role);
      navigate(dest, { replace: true });
      toast('success', `Welcome back, ${freshUser?.name ?? 'there'}!`);
    } catch (err: any) {
      toast('error', errorMessage(err, 'Login failed. Check credentials.'));
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: '#063C32' }}>
            <Heart className="w-5 h-5 text-white" />
          </div>
          <span className="font-heading font-bold text-xl" style={{ color: '#063C32' }}>SAHAYE</span>
        </Link>
        <div className="card shadow-lg">
          <h2 className="font-heading font-bold text-2xl text-text mb-1">Sign in</h2>
          <p className="text-text-muted text-sm mb-6">Emergency healthcare coordination platform</p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label" htmlFor="login-identifier">Email or mobile number</label>
              <input
                id="login-identifier" type="text"
                className={`input-field ${errors.email ? 'border-emergency' : ''}`}
                placeholder="you@example.com"
                {...register('email')}
                autoComplete="username"
              />
              {errors.email && <p className="text-emergency text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  className={`input-field pr-10 ${errors.password ? 'border-emergency' : ''}`}
                  placeholder="••••••••"
                  {...register('password')}
                  autoComplete="current-password"
                />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-emergency text-xs mt-1">{errors.password.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign in'}
            </button>
          </form>
          <p className="text-center text-sm text-text-muted mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold" style={{ color: '#063C32' }}>Register</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
