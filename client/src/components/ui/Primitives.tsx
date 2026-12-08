import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/[0.08] bg-[#0b0e15]/80 backdrop-blur-xl shadow-[0_12px_40px_-15px_rgba(0,0,0,0.75)] transition-colors',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-gradient-to-b from-slate-100 to-slate-200 hover:from-white hover:to-slate-100 text-slate-950 font-semibold shadow-md shadow-black/40 disabled:opacity-45',
    secondary:
      'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/[0.1] disabled:opacity-45',
    ghost: 'hover:bg-white/[0.06] text-slate-300 hover:text-white disabled:opacity-45',
    danger: 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/30 disabled:opacity-45',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-xl',
    md: 'h-9 px-4 text-sm rounded-xl',
    lg: 'h-11 px-5 text-sm rounded-xl',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-sky-300/40 cursor-pointer disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    completed: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    success: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    connected: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    allowed: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    approved: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25',
    running: 'bg-sky-400/10 text-sky-300 border-sky-400/25',
    processing: 'bg-sky-400/10 text-sky-300 border-sky-400/25',
    awaiting_approval: 'bg-amber-400/10 text-amber-300 border-amber-400/25',
    approval_required: 'bg-amber-400/10 text-amber-300 border-amber-400/25',
    pending: 'bg-slate-400/10 text-slate-300 border-slate-400/25',
    failed: 'bg-rose-400/10 text-rose-300 border-rose-400/25',
    denied: 'bg-rose-400/10 text-rose-300 border-rose-400/25',
    blocked: 'bg-rose-400/10 text-rose-300 border-rose-400/25',
    cancelled: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
    disconnected: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
    skipped: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
  };
  const cls = map[status] || 'bg-slate-400/10 text-slate-300 border-slate-400/25';
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border', cls)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status.replace(/_/g, ' ')}
    </span>
  );
}
