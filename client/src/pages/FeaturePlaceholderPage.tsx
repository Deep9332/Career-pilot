import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface FeaturePlaceholderPageProps {
  title: string;
  description: string;
  stepLabel: string;
}

export function FeaturePlaceholderPage({
  title,
  description,
  stepLabel,
}: FeaturePlaceholderPageProps) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{description}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Scheduled in {stepLabel}</CardTitle>
          <CardDescription>
            This workspace route is wired inside the AppShell and will be implemented in {stepLabel}.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Use My Profile and Settings right now to manage your skills, job preferences, and alert
          rules.
        </CardContent>
      </Card>
    </div>
  );
}
