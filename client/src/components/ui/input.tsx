import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2',
          'text-sm text-slate-100 placeholder:text-slate-500',
          'transition-all duration-150',
          'focus:border-[#6C63FF]/60 focus:outline-none focus:ring-2 focus:ring-[#6C63FF]/20 focus:bg-white/8',
          'disabled:cursor-not-allowed disabled:opacity-40',
          className
        )}
        {...props}
      />
    );
  }
);
