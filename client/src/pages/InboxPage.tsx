import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getErrorMessage } from '@/lib/api';
import type { InboundEmailItem } from '@/types';

export function InboxPage() {
  const queryClient = useQueryClient();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: emails = [], isLoading } = useQuery({
    queryKey: ['emails', 'inbox'],
    queryFn: async () => (await api.get<{ emails: InboundEmailItem[] }>('/api/emails/inbox')).data.emails,
  });

  const receiveMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ email: InboundEmailItem }>('/api/emails/receive', {
        senderName: senderName.trim() || undefined,
        senderEmail: senderEmail.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      return res.data.email;
    },
    onSuccess: (created) => {
      setSenderName('');
      setSenderEmail('');
      setSubject('');
      setBody('');
      if (created.status === 'AUTO_REPLIED') {
        setNotice({
          type: 'success',
          text: 'Email received (Normal) — Automatic AI reply sent via SendGrid!',
        });
      } else {
        setNotice({
          type: 'success',
          text: `Email received (${created.importance}) — Flagged for Admin manual reply.`,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const syncGmailMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ synced: number; skipped: number }>('/api/emails/sync-gmail');
      return res.data;
    },
    onSuccess: (res) => {
      setNotice({
        type: 'success',
        text: `Gmail sync complete: ${res.synced} new email(s) imported, ${res.skipped} skipped.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  const deleteEmailMutation = useMutation({
    mutationFn: async (emailId: string) => {
      await api.delete(`/api/emails/${emailId}`);
    },
    onSuccess: () => {
      setNotice({ type: 'success', text: 'Email deleted from inbox.' });
      void queryClient.invalidateQueries({ queryKey: ['emails', 'inbox'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emails'] });
    },
    onError: (err) => setNotice({ type: 'error', text: getErrorMessage(err) }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    receiveMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Email Inbox</h1>
          <p className="text-sm text-slate-500">
            View incoming emails from Gmail/senders, automatic AI replies, and manual replies from Admin.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => syncGmailMutation.mutate()}
          disabled={syncGmailMutation.isPending}
        >
          <RefreshCw className={`mr-1.5 h-4 w-4 ${syncGmailMutation.isPending ? 'animate-spin' : ''}`} />
          {syncGmailMutation.isPending ? 'Syncing Gmail...' : 'Sync Gmail Inbox'}
        </Button>
      </div>

      {notice && (
        <Alert variant={notice.type === 'error' ? 'error' : 'success'}>
          {notice.text}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1 min-w-0 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-blue-400" />
              Receive / Test Incoming Email
            </CardTitle>
            <CardDescription>
              Test how incoming emails are triaged: normal emails get an automatic reply; important emails (interview, offer, urgent, HR) wait for Admin manual reply.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="senderName">Sender Name</Label>
                <Input
                  id="senderName"
                  placeholder="e.g. Priya Sharma (HR)"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="senderEmail">Sender Email *</Label>
                <Input
                  id="senderEmail"
                  type="email"
                  required
                  placeholder="sender@company.com"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="subject">Subject *</Label>
                <Input
                  id="subject"
                  required
                  placeholder="e.g. Interview Invitation or General Query"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="body">Message *</Label>
                <textarea
                  id="body"
                  required
                  rows={4}
                  placeholder="Write the incoming email message..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E1117] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <Button type="submit" className="w-full" disabled={receiveMutation.isPending}>
                {receiveMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Log Incoming Email
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Inbox className="h-4 w-4 text-blue-400" />
                Received Messages ({emails.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading ? (
                <div className="flex items-center gap-2 text-sm text-slate-500 py-8 justify-center">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading inbox...
                </div>
              ) : emails.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-500">
                  No incoming emails yet. Use the form on the left (or SendGrid Inbound webhook <code className="text-xs bg-white/10 text-sky-300 px-1.5 py-0.5 rounded">/api/emails/inbound</code>) to receive messages.
                </div>
              ) : (
                emails.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#181D2A] p-5 space-y-3 shadow-[0_4px_20px_rgba(0,0,0,0.2)] min-w-0 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-white break-words [overflow-wrap:anywhere]">{item.subject}</p>
                        <p className="text-xs text-slate-400 mt-0.5 break-words [overflow-wrap:anywhere]">
                          From: {item.senderName ? `${item.senderName} <${item.senderEmail}>` : item.senderEmail} ·{' '}
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.importance === 'IMPORTANT' ? (
                          <Badge variant="rose" className="gap-1">
                            <AlertTriangle className="h-3 w-3" /> Important
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Normal</Badge>
                        )}
                        {item.status === 'AUTO_REPLIED' && (
                          <Badge variant="emerald" className="gap-1">
                            <Bot className="h-3 w-3" /> Auto-Replied
                          </Badge>
                        )}
                        {item.status === 'NEEDS_ADMIN_REPLY' && (
                          <Badge variant="amber" className="gap-1">
                            <UserCheck className="h-3 w-3" /> Awaiting Admin Reply
                          </Badge>
                        )}
                        {item.status === 'ADMIN_REPLIED' && (
                          <Badge variant="emerald" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Admin Replied
                          </Badge>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={deleteEmailMutation.isPending}
                          onClick={() => deleteEmailMutation.mutate(item.id)}
                          aria-label={`Delete email ${item.subject}`}
                        >
                          <Trash2 className="h-4 w-4 text-rose-400" />
                        </Button>
                      </div>
                    </div>

                    <p className="text-sm text-slate-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-64 overflow-y-auto rounded-xl bg-[#0E1117] p-3.5 border border-white/[0.08] leading-relaxed">
                      {item.body}
                    </p>

                    {item.importanceReason && (
                      <p className="text-xs text-slate-400">
                        Triage reason: {item.importanceReason}
                      </p>
                    )}

                    {item.replyBody && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-emerald-400">
                          Reply ({item.repliedBy === 'AUTO_AI' ? 'Automatic AI Reply' : `Manual by ${item.repliedBy || 'Admin'}`}) ·{' '}
                          {item.repliedAt ? new Date(item.repliedAt).toLocaleString() : ''}
                        </p>
                        {item.replySubject && (
                          <p className="text-xs font-medium text-emerald-300">
                            Subject: {item.replySubject}
                          </p>
                        )}
                        <p className="text-sm text-slate-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {item.replyBody}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
