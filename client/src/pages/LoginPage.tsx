import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Lock, Mail, User as UserIcon, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { Button, Card } from '../components/ui/Primitives';
import { WinterSnowCanvas } from '../components/WinterSnowCanvas';

const demoAccounts = [
  { label: 'Admin', email: 'admin@intentflow.ai', pass: 'Admin@123' },
  { label: 'Manager', email: 'manager@intentflow.ai', pass: 'Manager@123' },
  { label: 'Analyst', email: 'analyst@intentflow.ai', pass: 'Analyst@123' },
  { label: 'Viewer', email: 'viewer@intentflow.ai', pass: 'Viewer@123' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('admin@intentflow.ai');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative bg-[#050608] flex items-center justify-center p-4 overflow-hidden">
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 15%, rgba(186, 230, 253, 0.1), transparent 70%)',
        }}
      />
      <WinterSnowCanvas />

      <div className="w-full max-w-md space-y-6 relative z-10">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.15] shadow-2xl mb-2">
            <Sparkles className="w-5 h-5 text-sky-200" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">IntentFlow AI</h1>
          <p className="text-sm text-slate-400">Tell us what you want. We'll handle how.</p>
        </div>

        <Card className="p-6 space-y-5 border-white/[0.1]">
          <div className="flex rounded-xl bg-white/[0.03] p-1 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setIsRegister(false)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                !isRegister ? 'bg-white text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setIsRegister(true)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                isRegister ? 'bg-white text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="text-xs text-rose-200 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-white/[0.03] border border-white/[0.09] text-slate-100 focus:outline-none focus:border-sky-300/50"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-white/[0.03] border border-white/[0.09] text-slate-100 focus:outline-none focus:border-sky-300/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-white/[0.03] border border-white/[0.09] text-slate-100 focus:outline-none focus:border-sky-300/50"
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              <span>{loading ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In to Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {!isRegister && (
            <div className="pt-3 border-t border-white/[0.07]">
              <div className="text-[11px] uppercase tracking-wider text-slate-500 mb-2">
                Demo Role Quick-Fill
              </div>
              <div className="grid grid-cols-4 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className="py-1.5 px-2 text-xs rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 transition-colors cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
