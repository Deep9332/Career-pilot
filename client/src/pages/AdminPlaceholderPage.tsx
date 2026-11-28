import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';

export function AdminPlaceholderPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'ping'],
    queryFn: async () => {
      const res = await api.get<{ ok: boolean; role: string; adminEmail: string }>(
        '/api/admin/ping'
      );
      return res.data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Platform Admin Panel</h1>
        <p className="text-sm text-slate-600">
          Role-based admin guard verified. Full user, job, and log controls arrive in Step 13.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
            Admin Access Verified
          </CardTitle>
          <CardDescription>Protected by requireAuth + requireAdmin middleware.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-700">
          {isLoading && <p>Checking admin API...</p>}
          {error && <p className="text-rose-600">Admin check failed.</p>}
          {data && (
            <p>
              Active admin session for <span className="font-medium">{data.adminEmail}</span>{' '}
              (role: {data.role}).
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
