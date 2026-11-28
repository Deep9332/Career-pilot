import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';
import { authClient } from '@/lib/auth-client';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const { error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (error) {
        if (error.status && error.status >= 500) {
          setServerError('Unable to reach the backend server. Make sure the server is running on port 3000.');
          return;
        }
        setServerError(error.message || 'Invalid email or password.');
        return;
      }

      const me = await refreshUser();
      if (!me) {
        setServerError('Signed in, but your account could not be loaded or may be deactivated.');
        return;
      }

      const target = from || (me.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(target, { replace: true });
    } catch {
      setServerError('Network error while signing in. Please verify the backend server is running.');
    }
  }

  function fillSeedAccount(email: string, password: string) {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  }

  return (
    <AuthLayout
      title="Sign in to CareerPilot"
      subtitle="Enter your credentials to access your AI career workspace."
    >
      <div
        className="rounded-2xl p-6 space-y-5"
        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(12px)' }}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && <Alert variant="error">{serverError}</Alert>}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="pl-10"
                {...register('email')}
              />
            </div>
            {errors.email && <p className="text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="mb-0">Password</Label>
              <Link to="/forgot-password" className="text-xs font-medium text-violet-400 hover:text-violet-300 transition-colors">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="pl-10"
                {...register('password')}
              />
            </div>
            {errors.password && <p className="text-xs text-rose-400">{errors.password.message}</p>}
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign in →'
            )}
          </Button>
        </form>

        {import.meta.env.DEV && (
          <div className="pt-4 border-t border-white/8">
            <p className="text-xs text-slate-600 mb-2">Development quick fill:</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fillSeedAccount('demo@careerpilot.local', 'User@1234')}
              >
                Demo User
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fillSeedAccount('admin@careerpilot.local', 'Admin@1234')}
              >
                Demo Admin
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-sm text-slate-500">
          New to CareerPilot?{' '}
          <Link to="/register" className="font-semibold text-violet-400 hover:text-violet-300 transition-colors">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
