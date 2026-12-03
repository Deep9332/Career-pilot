import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { TagInput } from '@/components/TagInput';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import type { EducationEntry, ProfileResponse } from '@/types';

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get<ProfileResponse>('/api/profile');
      return res.data;
    },
  });

  const [name, setName] = useState('');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [experienceSummary, setExperienceSummary] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [preferredRoles, setPreferredRoles] = useState<string[]>([]);
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setName(data.user.name);
    setHeadline(data.profile.headline ?? '');
    setLocation(data.profile.location ?? '');
    setExperienceYears(data.profile.experienceYears ?? 0);
    setExperienceSummary(data.profile.experienceSummary ?? '');
    setSkills(data.profile.skills ?? []);
    setPreferredRoles(data.profile.preferredRoles ?? []);
    setPreferredLocations(data.profile.preferredLocations ?? []);
    setEducation(Array.isArray(data.profile.education) ? data.profile.education : []);
  }, [data]);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.put<ProfileResponse>('/api/profile', {
        name,
        headline: headline.trim() || null,
        location: location.trim() || null,
        experienceYears: Number(experienceYears) || 0,
        experienceSummary: experienceSummary.trim() || null,
        skills,
        preferredRoles,
        preferredLocations,
        education: education.filter(
          (e) => e.degree.trim() && e.institution.trim() && e.year.trim()
        ),
      });
      return res.data;
    },
    onSuccess: async (updated) => {
      queryClient.setQueryData(['profile'], updated);
      await refreshUser();
      setSavedMessage('Profile changes saved.');
    },
  });

  function addEducationRow() {
    setEducation([...education, { degree: '', institution: '', year: '' }]);
  }

  function updateEducationRow(index: number, field: keyof EducationEntry, value: string) {
    setEducation(
      education.map((entry, idx) => (idx === index ? { ...entry, [field]: value } : entry))
    );
  }

  function removeEducationRow(index: number) {
    setEducation(education.filter((_, idx) => idx !== index));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSavedMessage(null);
    mutation.mutate();
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
        <span>Loading profile...</span>
      </div>
    );
  }

  if (error) {
    return <Alert variant="error">{getErrorMessage(error, 'Failed to load profile.')}</Alert>;
  }

  const isGoogleConnected = data?.connectedProviders?.includes('google') ?? false;
  const userInitials = (data?.user.name || 'CP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const completionChecks = [
    Boolean(name.trim()),
    Boolean(headline.trim()),
    Boolean(location.trim()),
    skills.length > 0,
    preferredRoles.length > 0,
    Boolean(data?.activeResume),
  ];
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">My Profile</h1>
          <p className="text-sm text-slate-400">
            Synced with your account and active resume for instant AI job matching.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/resume-analyzer">
            <Button type="button" variant="outline" size="sm">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Auto-fill via Resume
            </Button>
          </Link>
          <Button type="submit" size="sm" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save profile'
            )}
          </Button>
        </div>
      </div>

      {/* Identity & Completeness Banner */}
      <Card className="border-violet-500/20 bg-gradient-to-br from-[#131C2E] to-[#0F172A]">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {data?.user.image ? (
                <img
                  src={data.user.image}
                  alt={data.user.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-2xl object-cover border border-white/15 shadow-lg"
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-lg"
                  style={{ background: 'linear-gradient(135deg,#6C63FF,#A78BFA)' }}
                >
                  {userInitials}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-white">{data?.user.name}</h2>
                  {data?.user.emailVerified && (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  )}
                  {isGoogleConnected && <Badge variant="violet">Google Connected</Badge>}
                </div>
                <p className="text-xs text-slate-400">{data?.user.email}</p>
                {data?.activeResume && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-violet-300 pt-0.5">
                    <FileText className="h-3.5 w-3.5" />
                    Active resume: {data.activeResume.fileName} ({data.activeResume.extractedSkills.length} skills extracted)
                  </p>
                )}
              </div>
            </div>

            <div className="w-full md:w-64 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Profile Completeness</span>
                <span className="font-semibold text-violet-300">{completionPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${completionPct}%`,
                    background: 'linear-gradient(90deg, #6C63FF, #34D399)',
                  }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {completionPct === 100
                  ? 'All set! Your profile is optimized for job matching.'
                  : 'Upload your resume or add missing details to boost match accuracy.'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {savedMessage && <Alert variant="success">{savedMessage}</Alert>}
      {mutation.isError && (
        <Alert variant="error">{getErrorMessage(mutation.error, 'Could not update profile.')}</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Your identity, headline, and current location.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={data?.user.email ?? ''} disabled />
            </div>

            <div>
              <Label htmlFor="headline">Professional headline</Label>
              <Input
                id="headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g., Full Stack Developer (React, Node.js)"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="location">Current location</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Bengaluru, India"
                />
              </div>
              <div>
                <Label htmlFor="experienceYears">Experience (years)</Label>
                <Input
                  id="experienceYears"
                  type="number"
                  min={0}
                  max={50}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="experienceSummary">Experience summary</Label>
              <textarea
                id="experienceSummary"
                rows={4}
                value={experienceSummary}
                onChange={(e) => setExperienceSummary(e.target.value)}
                placeholder="Summarize your core projects, roles, and achievements..."
                className="w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills &amp; Job Preferences</CardTitle>
            <CardDescription>
              Used to filter discovered jobs and compute AI compatibility scores.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label>Skills</Label>
              <TagInput
                values={skills}
                onChange={setSkills}
                placeholder="Type a skill (e.g., TypeScript) and press Enter"
              />
            </div>

            <div>
              <Label>Preferred job roles</Label>
              <TagInput
                values={preferredRoles}
                onChange={setPreferredRoles}
                placeholder="e.g., Frontend Engineer"
              />
            </div>

            <div>
              <Label>Preferred locations</Label>
              <TagInput
                values={preferredLocations}
                onChange={setPreferredLocations}
                placeholder="e.g., Remote, Pune"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Education</CardTitle>
            <CardDescription>Degrees, certifications, or academic background.</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addEducationRow}>
            <Plus className="h-4 w-4" />
            Add education
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {education.length === 0 ? (
            <p className="text-sm text-slate-500">
              No education entries added yet. Click &quot;Add education&quot; to include one.
            </p>
          ) : (
            education.map((entry, index) => (
              <div key={index} className="grid gap-3 sm:grid-cols-12 items-end">
                <div className="sm:col-span-5">
                  <Label>Degree / Program</Label>
                  <Input
                    value={entry.degree}
                    onChange={(e) => updateEducationRow(index, 'degree', e.target.value)}
                    placeholder="B.Tech in Computer Science"
                  />
                </div>
                <div className="sm:col-span-4">
                  <Label>Institution</Label>
                  <Input
                    value={entry.institution}
                    onChange={(e) => updateEducationRow(index, 'institution', e.target.value)}
                    placeholder="University name"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Year</Label>
                  <Input
                    value={entry.year}
                    onChange={(e) => updateEducationRow(index, 'year', e.target.value)}
                    placeholder="2026"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeEducationRow(index)}
                    aria-label="Remove education row"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </form>
  );
}
