import React, { useState } from 'react';
import { Plus, Sparkles, Lock, Mic, Loader2, ArrowUp } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface WinterCommandBarProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: (customPrompt?: string) => void;
  onVoiceInput?: () => void;
  listening?: boolean;
  loading?: boolean;
  suggestions?: string[];
  placeholder?: string;
}

const SLASH_ACTIONS = [
  { cmd: '/worst-products', label: 'Worst 5 Products + PDF', prompt: 'Find the five worst-performing products this month and generate a PDF report.' },
  { cmd: '/failed-payments', label: 'Today Failed Payments', prompt: 'Show all failed payments from today and identify their failure reasons.' },
  { cmd: '/pending-orders', label: 'Pending Orders > 3 Days', prompt: 'Find orders that have been pending for more than three days.' },
  { cmd: '/revenue', label: 'Previous Month Revenue', prompt: 'Calculate total revenue for the previous month.' },
  { cmd: '/inactive-customers', label: 'Inactive Customers (60d)', prompt: 'Find customers who have not placed an order in the last 60 days.' },
  { cmd: '/sales-report', label: 'Monthly Sales Report', prompt: 'Generate a monthly sales performance report.' },
];

export function WinterCommandBar({
  value,
  onChange,
  onSubmit,
  onVoiceInput,
  listening = false,
  loading = false,
  placeholder = 'Ask anything, or / for quick operational actions...',
}: WinterCommandBarProps) {
  const { user } = useAuth();
  const [showMenu, setShowMenu] = useState(false);

  const showSlashMenu = showMenu || value.startsWith('/');
  const filteredActions = value.startsWith('/')
    ? SLASH_ACTIONS.filter(
        (a) =>
          a.cmd.toLowerCase().includes(value.toLowerCase()) ||
          a.label.toLowerCase().includes(value.toLowerCase())
      )
    : SLASH_ACTIONS;

  const handleSelectAction = (promptText: string) => {
    setShowMenu(false);
    onChange(promptText);
    onSubmit(promptText);
  };

  return (
    <div className="relative w-full">
      {/* Slash / Quick Action Popover */}
      {showSlashMenu && filteredActions.length > 0 && (
        <div className="absolute left-0 right-0 bottom-full mb-2.5 z-40 rounded-2xl border border-white/[0.12] bg-[#0b0e15]/95 backdrop-blur-2xl p-2 shadow-2xl">
          <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-widest text-slate-400">
            Quick Operational Intents
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {filteredActions.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => handleSelectAction(item.prompt)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                <span className="text-xs font-medium text-slate-100">{item.label}</span>
                <span className="text-[11px] font-mono text-sky-300/80">{item.cmd}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Winter Antigravity Frosted Command Pill */}
      <div className="winter-command-shell overflow-hidden">
        {/* Frosted Ice-Crystal Corner Overlay (Bottom-Left) */}
        <svg
          className="winter-frost-corner absolute -bottom-2 -left-2 w-40 h-28 opacity-60"
          viewBox="0 0 160 110"
          fill="none"
        >
          <radialGradient id="frostL" cx="0%" cy="100%" r="90%">
            <stop offset="0%" stopColor="rgba(224,242,254,0.28)" />
            <stop offset="55%" stopColor="rgba(186,230,253,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
          <rect width="160" height="110" fill="url(#frostL)" />
          <path d="M0 105 L45 72 M10 110 L62 88 M0 82 L28 60 M22 108 L40 64" stroke="rgba(224,242,254,0.22)" strokeWidth="0.7" />
        </svg>

        {/* Frosted Ice-Crystal Corner Overlay (Top-Right & Bottom-Right) */}
        <svg
          className="winter-frost-corner absolute -top-2 -right-2 w-48 h-36 opacity-70"
          viewBox="0 0 190 140"
          fill="none"
        >
          <radialGradient id="frostR" cx="100%" cy="40%" r="85%">
            <stop offset="0%" stopColor="rgba(224,242,254,0.32)" />
            <stop offset="50%" stopColor="rgba(186,230,253,0.1)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
          <rect width="190" height="140" fill="url(#frostR)" />
          <path d="M190 15 L140 52 M185 45 L128 68 M160 0 L132 46 M190 95 L146 72 M172 135 L144 88" stroke="rgba(224,242,254,0.26)" strokeWidth="0.7" />
          <circle cx="155" cy="34" r="1" fill="rgba(255,255,255,0.6)" />
          <circle cx="168" cy="74" r="0.8" fill="rgba(255,255,255,0.5)" />
          <circle cx="138" cy="54" r="0.7" fill="rgba(224,242,254,0.45)" />
        </svg>

        {/* Input Area */}
        <div className="relative z-10 px-5 pt-4 pb-2">
          <textarea
            rows={2}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                setShowMenu(false);
                onSubmit();
              }
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-[15px] leading-relaxed text-slate-100 placeholder-slate-400/80 focus:outline-none resize-none"
          />
        </div>

        {/* Bottom Control Strip */}
        <div className="relative z-10 flex items-center justify-between px-4 pb-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMenu((s) => !s)}
              title="Quick operational intents"
              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-xs text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span className="font-medium">IntentFlow Engine</span>
              <span className="text-slate-400 text-[11px]">Auto</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>{user?.role || 'Authorized'}</span>
            </div>

            {onVoiceInput && (
              <button
                type="button"
                onClick={onVoiceInput}
                title="Voice Command"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Mic className={`w-4 h-4 ${listening ? 'text-rose-400 animate-pulse' : ''}`} />
              </button>
            )}

            {/* Signature Crisp White Circular Action Button */}
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onSubmit();
              }}
              disabled={loading || !value.trim()}
              title="Plan & Run Intent"
              className="w-9 h-9 rounded-full bg-white hover:bg-sky-50 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.28)] transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-900" />
              ) : (
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
