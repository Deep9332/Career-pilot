import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  IndianRupee,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type { SalaryBreakdownData } from '@/types';

const PRESET_CTCS = [6, 10, 15, 24];

export function SalaryNegotiatorPage() {
  const [annualCtcLpa, setAnnualCtcLpa] = useState(12);
  const [variablePercent, setVariablePercent] = useState(10);
  const [pfMode, setPfMode] = useState<'capped_1800' | 'basic_12'>('capped_1800');
  const [noticePeriodDays, setNoticePeriodDays] = useState(60);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [targetCtcLpa, setTargetCtcLpa] = useState('');
  const [offerText, setOfferText] = useState('');
  const [result, setResult] = useState<SalaryBreakdownData | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const calcMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ result: SalaryBreakdownData }>('/api/ai/salary-negotiation', {
        annualCtcLpa,
        variablePercent,
        pfMode,
        noticePeriodDays,
        company: company.trim() || undefined,
        roleTitle: roleTitle.trim() || undefined,
        targetCtcLpa: targetCtcLpa ? Number(targetCtcLpa) : undefined,
        offerText: offerText.trim() || undefined,
      });
      return res.data.result;
    },
    onSuccess: (data) => {
      setErrorMsg(null);
      setResult(data);
    },
    onError: (err) => {
      setErrorMsg(getErrorMessage(err, 'Could not analyze salary breakup.'));
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    calcMutation.mutate();
  }

  function copyText(key: string, val: string) {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
          <IndianRupee className="h-6 w-6 text-emerald-400" />
          Salary Reality &amp; Offer Red-Flag Lab
        </h1>
        <p className="text-sm text-slate-400">
          Calculate real monthly in-hand take-home pay from CTC, scan offer letters for hidden traps, and copy HR negotiation scripts.
        </p>
      </div>

      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-4 w-4 text-blue-400" />
              Offer Parameters
            </CardTitle>
            <CardDescription>Enter offered CTC details or paste clauses below.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ctc-input">Offered Annual CTC (in LPA ₹)</Label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_CTCS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={annualCtcLpa === preset ? 'primary' : 'outline'}
                      onClick={() => setAnnualCtcLpa(preset)}
                    >
                      ₹{preset} LPA
                    </Button>
                  ))}
                </div>
                <Input
                  id="ctc-input"
                  type="number"
                  step="0.5"
                  min={1}
                  max={200}
                  value={annualCtcLpa}
                  onChange={(e) => setAnnualCtcLpa(Number(e.target.value))}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="var-pct">Variable / Bonus (%)</Label>
                  <Input
                    id="var-pct"
                    type="number"
                    min={0}
                    max={60}
                    value={variablePercent}
                    onChange={(e) => setVariablePercent(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label htmlFor="notice-days">Notice Period (days)</Label>
                  <Input
                    id="notice-days"
                    type="number"
                    min={0}
                    max={180}
                    value={noticePeriodDays}
                    onChange={(e) => setNoticePeriodDays(Number(e.target.value))}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="pf-mode">EPF Deduction Rule</Label>
                <select
                  id="pf-mode"
                  value={pfMode}
                  onChange={(e) => setPfMode(e.target.value as 'capped_1800' | 'basic_12')}
                  className="flex h-10 w-full rounded-xl border border-white/[0.12] bg-[#181D2A] px-3 text-sm text-white"
                >
                  <option value="capped_1800">Standard ₹1,800 / month PF Cap</option>
                  <option value="basic_12">Full 12% of Basic Salary PF</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="offer-company">Company (optional)</Label>
                  <Input
                    id="offer-company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g., Razorpay"
                  />
                </div>
                <div>
                  <Label htmlFor="offer-target">Target Hike (LPA)</Label>
                  <Input
                    id="offer-target"
                    type="number"
                    step="0.5"
                    value={targetCtcLpa}
                    onChange={(e) => setTargetCtcLpa(e.target.value)}
                    placeholder={`e.g., ${(annualCtcLpa * 1.15).toFixed(1)}`}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="offer-role">Role Title (optional)</Label>
                <Input
                  id="offer-role"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g., Software Engineer"
                />
              </div>

              <div>
                <Label htmlFor="offer-text">Paste Offer Clauses / Terms (Red-Flag Check)</Label>
                <textarea
                  id="offer-text"
                  rows={3}
                  value={offerText}
                  onChange={(e) => setOfferText(e.target.value)}
                  placeholder="Paste clauses about bond, notice period, variable bonus, or non-compete..."
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <Button type="submit" className="w-full" disabled={calcMutation.isPending}>
                {calcMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Calculating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Calculate In-Hand &amp; Scan Offer
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <Card>
              <CardContent className="py-16 text-center space-y-3">
                <IndianRupee className="mx-auto h-8 w-8 text-emerald-400" />
                <p className="text-base font-semibold text-white">
                  Know Your True Monthly In-Hand Pay Before Signing
                </p>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Select your CTC on the left and click &quot;Calculate In-Hand &amp; Scan Offer&quot; to reveal monthly deductions, hidden clauses, and a polite salary hike email.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card className="border-emerald-500/30 bg-gradient-to-br from-[#131722] to-emerald-950/20">
                <CardContent className="pt-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        Estimated Monthly In-Hand Salary
                      </p>
                      <p className="text-3xl font-bold text-white mt-1">
                        ₹{result.estimatedMonthlyInHandInr.toLocaleString('en-IN')}{' '}
                        <span className="text-sm font-normal text-slate-400">/ month</span>
                      </p>
                    </div>
                    <Badge variant="emerald">{result.takeHomePercent}% of CTC Take-Home</Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.08] text-xs">
                    <div className="rounded-xl bg-[#0E1117] p-3">
                      <span className="text-slate-400 block">Monthly Gross</span>
                      <span className="font-semibold text-white">
                        ₹{result.monthlyGrossInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#0E1117] p-3">
                      <span className="text-slate-400 block">Employee + Employer PF</span>
                      <span className="font-semibold text-amber-300">
                        -₹{(result.monthlyEmployeePfInr + result.monthlyEmployerPfInr).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#0E1117] p-3">
                      <span className="text-slate-400 block">Est. Tax + Prof. Tax</span>
                      <span className="font-semibold text-rose-300">
                        -₹{(result.estimatedMonthlyTaxInr + result.monthlyProfessionalTaxInr).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                    Offer Clause &amp; Structure Check
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {result.redFlags.map((flag) => (
                    <div
                      key={flag.title}
                      className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                        flag.severity === 'HIGH'
                          ? 'border-rose-500/30 bg-rose-950/20 text-rose-200'
                          : flag.severity === 'MEDIUM'
                            ? 'border-amber-500/30 bg-amber-950/20 text-amber-200'
                            : 'border-emerald-500/25 bg-emerald-950/20 text-emerald-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {flag.severity === 'LOW' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-400" />
                        )}
                        <span>{flag.title}</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed pl-6">{flag.detail}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Polite HR Salary Negotiation Email</CardTitle>
                    <CardDescription>Subject: {result.negotiationScript.subject}</CardDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      copyText(
                        'neg',
                        `Subject: ${result.negotiationScript.subject}\n\n${result.negotiationScript.emailBody}`
                      )
                    }
                  >
                    {copiedKey === 'neg' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Script
                      </>
                    )}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0E1117] p-4 whitespace-pre-line text-sm text-slate-200 leading-relaxed">
                    {result.negotiationScript.emailBody}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-blue-400">Call Talking Points:</p>
                    <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1">
                      {result.negotiationScript.callPoints.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
