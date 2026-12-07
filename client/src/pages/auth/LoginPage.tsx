import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import { GoogleSignInButton, getOAuthErrorMessage } from '@/components/GoogleSignInButton';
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
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(() =>
    getOAuthErrorMessage(searchParams.get('error'), searchParams.get('error_description'))
  );

  useEffect(() => {
    if (searchParams.has('error') || searchParams.has('error_description')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('error');
      nextParams.delete('error_description');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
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

      const target =
        from && from !== '/profile' && from !== '/setup-profile'
          ? from
          : me.role === 'ADMIN'
            ? '/admin'
            : me.role === 'RECRUITER'
              ? '/recruiter'
              : '/setup-profile';
      navigate(target, { replace: true });
    } catch {
      setServerError('Network error while signing in. Please verify the backend server is running.');
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Enter your credentials to access your AI workspace."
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
            <Link to="/forgot-password" className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors">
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

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.08]" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">or</span>
        <div className="h-px flex-1 bg-white/[0.08]" />
      </div>

      <GoogleSignInButton
        errorPath="/login"
        disabled={isSubmitting}
        onError={setServerError}
        onClearError={() => setServerError(null)}
      />

      <p className="mt-6 text-center text-xs text-slate-400">
        New to CareerPilot?{' '}
        <Link to="/register" className="font-semibold text-blue-400 hover:text-blue-300 transition-colors">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
