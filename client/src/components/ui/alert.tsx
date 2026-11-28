import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const alertConfig: Record<AlertVariant, { classes: string; Icon: React.FC<{ className?: string }> }> = {
  error:   { classes: 'bg-rose-500/10 border-rose-500/25 text-rose-300',    Icon: XCircle },
  success: { classes: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300', Icon: CheckCircle2 },
  warning: { classes: 'bg-amber-500/10 border-amber-500/25 text-amber-300',  Icon: AlertTriangle },
  info:    { classes: 'bg-blue-500/10 border-blue-500/25 text-blue-300',     Icon: Info },
};

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export function Alert({ className, variant = 'info', children, ...props }: AlertProps) {
  const { classes, Icon } = alertConfig[variant];
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3.5 text-sm',
        classes,
        className
      )}
      role="alert"
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
