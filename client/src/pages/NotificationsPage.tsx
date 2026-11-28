import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api, getErrorMessage } from '@/lib/api';
import type { DeliveryStatus, NotificationItem, NotificationType } from '@/types';

const NOTIFICATION_TYPES: (NotificationType | 'ALL')[] = [
  'ALL',
  'WELCOME',
  'NEW_JOB_ALERT',
  'INTERVIEW_REMINDER',
  'FOLLOW_UP_REMINDER',
  'STATUS_UPDATE',
  'PASSWORD_RESET',
];

const deliveryBadge: Record<DeliveryStatus, 'emerald' | 'amber' | 'rose'> = {
  SENT: 'emerald',
  QUEUED: 'amber',
  FAILED: 'rose',
};

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>('ALL');

  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications', typeFilter],
    queryFn: async () => {
      const res = await api.get<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/api/notifications',
        {
          params: typeFilter === 'ALL' ? undefined : { type: typeFilter },
        }
      );
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/api/notifications/read-all');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Notifications &amp; Reminders</h1>
          <p className="text-sm text-slate-600">
            History of job alerts, interview reminders, follow-up notices, and account emails.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || markAllMutation.isPending}
          onClick={() => markAllMutation.mutate()}
        >
          <CheckCheck className="h-4 w-4" />
          Mark all read ({unreadCount})
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {NOTIFICATION_TYPES.map((t) => (
          <Button
            key={t}
            size="sm"
            variant={typeFilter === t ? 'primary' : 'outline'}
            onClick={() => setTypeFilter(t)}
          >
            {t === 'ALL' ? 'All' : t.replace(/_/g, ' ')}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
          <span>Loading notifications...</span>
        </div>
      ) : error ? (
        <Alert variant="error">{getErrorMessage(error, 'Failed to load notifications.')}</Alert>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No notifications found for this filter.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-[#0F766E]" />
              Notification Feed ({notifications.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-200">
            {notifications.map((item) => (
              <div
                key={item.id}
                className={`py-4 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3 ${
                  !item.readAt ? 'bg-[#E6F4F1]/25 -mx-2 px-2 rounded-lg' : ''
                }`}
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.readAt && (
                      <span className="h-2 w-2 rounded-full bg-[#0F766E]" aria-label="Unread" />
                    )}
                    <span className="font-medium text-sm text-slate-900">{item.subject}</span>
                    <Badge variant="neutral">{item.type.replace(/_/g, ' ')}</Badge>
                    <Badge variant={deliveryBadge[item.deliveryStatus]}>
                      {item.deliveryStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{item.bodyPreview}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                    {item.errorMessage ? ` · Error: ${item.errorMessage}` : ''}
                  </p>
                </div>

                {!item.readAt && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={markReadMutation.isPending}
                    onClick={() => markReadMutation.mutate(item.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
