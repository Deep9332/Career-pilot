import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'amber';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6C63FF] text-white hover:bg-[#5A52E0] shadow-[0_2px_12px_rgba(108,99,255,0.35)] hover:shadow-[0_4px_20px_rgba(108,99,255,0.45)] active:bg-[#4F47CC]',
  secondary:
    'bg-white/8 text-slate-200 hover:bg-white/14 border border-white/10 hover:border-white/20',
  outline:
    'border border-white/12 bg-transparent text-slate-300 hover:bg-white/8 hover:text-white hover:border-white/20',
  ghost:
    'text-slate-400 hover:bg-white/8 hover:text-slate-200',
  destructive:
    'bg-rose-500/90 text-white hover:bg-rose-500 shadow-[0_2px_8px_rgba(239,68,68,0.3)]',
  amber:
    'bg-amber-500 text-white hover:bg-amber-400 shadow-[0_2px_10px_rgba(245,158,11,0.35)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-5 text-sm rounded-xl gap-2',
  lg: 'h-11 px-6 text-sm rounded-xl gap-2',
};

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150',
        'active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C63FF]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0F1E]',
        'disabled:pointer-events-none disabled:opacity-40 cursor-pointer select-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
