import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'neutral' | 'teal' | 'amber' | 'rose' | 'emerald' | 'violet' | 'blue';

const badgeClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-white/8 text-slate-300 border-white/10',
  teal:    'bg-teal-500/15 text-teal-300 border-teal-500/25',
  amber:   'bg-amber-500/15 text-amber-300 border-amber-500/25',
  rose:    'bg-rose-500/15 text-rose-300 border-rose-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  violet:  'bg-violet-500/15 text-violet-300 border-violet-500/25',
  blue:    'bg-blue-500/15 text-blue-300 border-blue-500/25',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        badgeClasses[variant],
        className
      )}
      {...props}
    />
  );
}
