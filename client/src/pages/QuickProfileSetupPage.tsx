import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { TagInput } from '@/components/TagInput';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';
import { AuthLayout } from '@/layouts/AuthLayout';
import { api, getErrorMessage } from '@/lib/api';
import type { ProfileResponse } from '@/types';

export function QuickProfileSetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get<ProfileResponse>('/api/profile');
      return res.data;
    },
  });

  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [skills, setSkills] = useState<string[]>([]);
  const [preferredRole, setPreferredRole] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.profile) {
      setHeadline(data.profile.headline ?? '');
      setLocation(data.profile.location ?? '');
      setExperienceYears(data.profile.experienceYears ?? 0);
      setSkills(data.profile.skills ?? []);
      if (data.profile.preferredRoles?.length) {
        setPreferredRole(data.profile.preferredRoles[0]);
      }
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.put<ProfileResponse>('/api/profile', {
        headline: headline.trim() || null,
        location: location.trim() || null,
        experienceYears: Number(experienceYears) || 0,
        skills,
        preferredRoles: preferredRole.trim() ? [preferredRole.trim()] : undefined,
      });
      return res.data;
    },
    onSuccess: async (updated) => {
      queryClient.setQueryData(['profile'], updated);
      await refreshUser();
      navigate('/dashboard', { replace: true });
    },
    onError: (err) => {
      setFormError(getErrorMessage(err, 'Could not save profile details.'));
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    mutation.mutate();
  }

  function handleSkip() {
    navigate('/dashboard', { replace: true });
  }

  return (
    <AuthLayout
      title={`Welcome, ${user?.name?.split(' ')[0] || 'there'}!`}
      subtitle="Complete your quick profile for AI job matches, or skip and fill it later."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}

        <div className="space-y-1.5">
          <Label htmlFor="quick-headline">Professional Headline</Label>
          <Input
            id="quick-headline"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g., Full Stack Developer, Data Analyst"
            disabled={isLoading}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="quick-location">Current Location</Label>
            <Input
              id="quick-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Bengaluru, Remote"
              disabled={isLoading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quick-exp">Experience (Years)</Label>
            <Input
              id="quick-exp"
              type="number"
              min={0}
              max={50}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              disabled={isLoading}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="quick-role">Target / Preferred Role</Label>
          <Input
            id="quick-role"
            value={preferredRole}
            onChange={(e) => setPreferredRole(e.target.value)}
            placeholder="e.g., React Engineer, Product Manager"
            disabled={isLoading}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Top Skills</Label>
          <TagInput
            values={skills}
            onChange={setSkills}
            placeholder="Type skill & press Enter (e.g. React, Node.js)"
          />
        </div>

        <div className="pt-2 flex flex-col gap-2.5">
          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={mutation.isPending || isLoading}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Profile...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Save &amp; Go to Dashboard
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full text-slate-400 hover:text-white"
            onClick={handleSkip}
            disabled={mutation.isPending}
          >
            Skip for now <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </form>

      <div className="mt-4 pt-3 border-t border-white/[0.08] text-center">
        <p className="text-[11px] text-slate-500">
          💡 You can edit education, upload your PDF resume, or update skills anytime from{' '}
          <span className="text-violet-400 font-medium">My Profile</span> in the sidebar.
        </p>
      </div>
    </AuthLayout>
  );
}
