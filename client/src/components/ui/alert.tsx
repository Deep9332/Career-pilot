import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type AlertVariant = 'error' | 'success' | 'info';

const alertClasses: Record<AlertVariant, string> = {
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-[#BFE3DC] bg-[#E6F4F1] text-[#0F766E]',
};

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export function Alert({ className, variant = 'info', ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn('rounded-lg border px-3.5 py-2.5 text-sm', alertClasses[variant], className)}
      {...props}
    />
  );
}

