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
          'focus:border-blue-500/60 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white/[0.07]',
          'disabled:cursor-not-allowed disabled:opacity-40',
          className
        )}
        {...props}
      />
    );
  }
);
