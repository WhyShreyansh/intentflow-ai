import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  GitBranch,
  Activity,
  BarChart3,
  FileText,
  History,
  Plug,
  Settings,
  HelpCircle,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Command,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { WinterSnowCanvas } from '../components/WinterSnowCanvas';

const navGroups = [
  {
    title: 'Workspace',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/intent', label: 'Intent Center', icon: Sparkles },
      { to: '/workflows', label: 'Workflows', icon: GitBranch },
      { to: '/executions', label: 'Executions', icon: Activity },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/reports', label: 'Reports', icon: FileText },
      { to: '/audit', label: 'Activity History', icon: History },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/integrations', label: 'Integrations', icon: Plug },
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/help', label: 'Help & Docs', icon: HelpCircle },
    ],
  },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigate('/intent');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full rounded-2xl border border-white/[0.08] bg-[#0a0d14]/85 backdrop-blur-2xl shadow-2xl">
      <div className="flex items-center gap-3 px-5 h-16 border-b border-white/[0.07]">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-200/20 to-indigo-400/20 border border-white/15 flex items-center justify-center shadow-inner">
          <Sparkles className="w-4 h-4 text-sky-200" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-white">IntentFlow AI</div>
          <div className="text-[10px] font-medium text-sky-300/80 tracking-widest uppercase">WebIntentOS</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              {group.title}
            </div>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-white/[0.09] text-white border border-white/[0.12] shadow-[0_0_20px_-6px_rgba(186,230,253,0.25)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                  }`
                }
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/[0.07]">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] mb-2">
          <div className="w-8 h-8 rounded-full bg-sky-300/15 border border-sky-200/25 flex items-center justify-center text-xs font-semibold text-sky-100">
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-100 truncate">{user?.name}</div>
            <div className="flex items-center gap-1 text-[11px] text-sky-300/80">
              <ShieldCheck className="w-3 h-3" />
              <span>{user?.role}</span>
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen relative flex bg-[#050608] text-slate-100">
      {/* Subtle Ambient Glacial Glow */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 40% at 55% -10%, rgba(186, 230, 253, 0.08), transparent 70%), radial-gradient(ellipse 50% 35% at 85% 95%, rgba(129, 140, 248, 0.06), transparent 70%)',
        }}
      />
      <WinterSnowCanvas />

      {/* Desktop Floating Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen p-3 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-3">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="h-16 px-4 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              onClick={() => navigate('/intent')}
              className="hidden sm:inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Jump to Intent Command Center</span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-slate-300">
                <Command className="w-2.5 h-2.5" />K
              </span>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full bg-white/[0.04] text-slate-300 border border-white/[0.08]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Engine Ready
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 pb-10 pt-2 lg:px-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
