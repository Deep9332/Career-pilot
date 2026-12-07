import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Moon, Sun } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTheme } from '@/context/ThemeContext';
import { api, getErrorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import type { ProfileResponse } from '@/types';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();

  const { data, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get<ProfileResponse>('/api/profile');
      return res.data;
    },
  });

  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [statusEmailEnabled, setStatusEmailEnabled] = useState(true);
  const [minMatchScore, setMinMatchScore] = useState(60);
  const [prefsSaved, setPrefsSaved] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!data) return;
    setEmailAlertsEnabled(data.profile.emailAlertsEnabled);
    setStatusEmailEnabled(data.profile.statusEmailEnabled);
    setMinMatchScore(data.profile.minMatchScore);
  }, [data]);

  const prefsMutation = useMutation({
    mutationFn: async () => {
      const res = await api.put<ProfileResponse>('/api/profile', {
        emailAlertsEnabled,
        statusEmailEnabled,
        minMatchScore,
      });
      return res.data;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['profile'], updated);
      setPrefsSaved('Notification preferences updated.');
    },
  });

  function handlePrefsSubmit(e: FormEvent) {
    e.preventDefault();
    setPrefsSaved(null);
    prefsMutation.mutate();
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);

    if (newPassword.length < 8) {
      setPasswordStatus({ type: 'error', message: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setChangingPassword(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: false,
    });
    setChangingPassword(false);

    if (error) {
      setPasswordStatus({
        type: 'error',
        message: error.message || 'Unable to update password.',
      });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStatus({ type: 'success', message: 'Password updated successfully.' });
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        <span>Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Settings</h1>
        <p className="text-sm text-slate-400">
          Control theme appearance, automated email alerts, match thresholds, and account security.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle>Appearance (Day / Night Theme)</CardTitle>
            <CardDescription>
              Switch anytime between clean Day (Light) mode and Obsidian Night (Dark) mode.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0E1117] p-1">
            <Button
              type="button"
              size="sm"
              variant={theme === 'light' ? 'primary' : 'ghost'}
              onClick={() => setTheme('light')}
            >
              <Sun className="h-4 w-4" />
              Day Mode
            </Button>
            <Button
              type="button"
              size="sm"
              variant={theme === 'dark' ? 'primary' : 'ghost'}
              onClick={() => setTheme('dark')}
            >
              <Moon className="h-4 w-4" />
              Night Mode
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Email &amp; Job Alert Preferences</CardTitle>
            <CardDescription>
              Choose which automated alerts CareerPilot sends to your inbox.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePrefsSubmit} className="space-y-5">
              {prefsSaved && <Alert variant="success">{prefsSaved}</Alert>}
              {prefsMutation.isError && (
                <Alert variant="error">
                  {getErrorMessage(prefsMutation.error, 'Could not save preferences.')}
                </Alert>
              )}

              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-white">
                    New matching job alerts
                  </span>
                  <span className="block text-xs text-slate-500">
                    Receive an email when a newly synced job meets your minimum match score.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={emailAlertsEnabled}
                  onChange={(e) => setEmailAlertsEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-blue-500"
                />
              </label>

              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-white">
                    Application status updates
                  </span>
                  <span className="block text-xs text-slate-500">
                    Send an email confirmation whenever you update an application status.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={statusEmailEnabled}
                  onChange={(e) => setStatusEmailEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-blue-500"
                />
              </label>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="minMatchScore" className="mb-0">
                    Minimum match threshold for alerts
                  </Label>
                  <span className="text-sm font-semibold text-blue-400">{minMatchScore}%</span>
                </div>
                <input
                  id="minMatchScore"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minMatchScore}
                  onChange={(e) => setMinMatchScore(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </div>

              <Button type="submit" disabled={prefsMutation.isPending}>
                {prefsMutation.isPending ? 'Saving...' : 'Save preferences'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your account password securely.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {passwordStatus && (
                <Alert variant={passwordStatus.type === 'error' ? 'error' : 'success'}>
                  {passwordStatus.message}
                </Alert>
              )}

              <div>
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirm new password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" disabled={changingPassword}>
                {changingPassword ? 'Updating...' : 'Update password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
