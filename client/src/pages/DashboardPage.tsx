import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../services/api';
import { Button, Card, StatusBadge } from '../components/ui/Primitives';
import { WinterCommandBar } from '../components/WinterCommandBar';

const PIE_COLORS = ['#34d399', '#fb7185', '#64748b'];

export function DashboardPage() {
  const navigate = useNavigate();
  const [quickPrompt, setQuickPrompt] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data,
  });

  if (isLoading) {
    return <div className="text-sm text-slate-400">Loading operational overview...</div>;
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const recent = data?.recentExecutions || [];

  const kpiCards = [
    { label: 'Workflows Executed', value: kpis.totalExecutions ?? 0, icon: Activity, color: 'text-sky-300' },
    { label: 'Successful Runs', value: kpis.successfulExecutions ?? 0, icon: CheckCircle2, color: 'text-emerald-300' },
    { label: 'Failed Runs', value: kpis.failedExecutions ?? 0, icon: XCircle, color: 'text-rose-300' },
    { label: 'Time Saved', value: `${kpis.timeSavedMinutes ?? 0}m`, icon: Clock, color: 'text-indigo-300' },
    { label: 'Actions Performed', value: kpis.totalActionsPerformed ?? 0, icon: Zap, color: 'text-amber-300' },
  ];

  const handleQuickCommand = (custom?: string) => {
    const text = (custom ?? quickPrompt).trim();
    if (!text) return;
    navigate(`/intent?q=${encodeURIComponent(text)}`);
  };

  return (
    <div className="space-y-8">
      {/* Command-First Hero */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Operational Overview</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Run an instruction below or monitor live workflow telemetry.
          </p>
        </div>

        <WinterCommandBar
          value={quickPrompt}
          onChange={setQuickPrompt}
          onSubmit={handleQuickCommand}
          placeholder='Try: "Find the five worst-performing products this month and generate a PDF report."'
        />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((k) => (
          <Card key={k.label} className="p-4 hover:border-white/[0.15]">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{k.label}</span>
              <k.icon className={`w-4 h-4 ${k.color}`} />
            </div>
            <div className="text-2xl font-semibold text-white mt-2 tracking-tight">{k.value}</div>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-slate-100">Workflow Executions Over Time</h2>
            <span className="text-xs text-slate-400 font-mono">Avg {kpis.avgDurationMs ?? 0}ms</span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.executionsOverTime || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0b0e15', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }} />
                <Area type="monotone" dataKey="completed" stroke="#7dd3fc" fill="#7dd3fc" fillOpacity={0.18} />
                <Area type="monotone" dataKey="failed" stroke="#fb7185" fill="#fb7185" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-medium text-slate-100 mb-4">Success vs Failure Rate</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.statusBreakdown || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={4}
                >
                  {(charts.statusBreakdown || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0b0e15', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="text-center text-xs text-slate-400">
            Success Rate: <span className="text-emerald-300 font-semibold">{kpis.successRate ?? 100}%</span>
          </div>
        </Card>
      </div>

      {/* Top Workflows + Recent Executions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h2 className="text-sm font-medium text-slate-100 mb-4">Most Frequently Used Workflows</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.topWorkflows || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis type="number" stroke="#64748b" fontSize={11} />
                <YAxis type="category" dataKey="name" width={120} stroke="#94a3b8" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: '#0b0e15', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }} />
                <Bar dataKey="count" fill="#a5b4fc" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-slate-100">Recent Executions</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/executions')}>
              View All
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-white/[0.08]">
                <tr>
                  <th className="pb-2.5 font-medium">Workflow</th>
                  <th className="pb-2.5 font-medium">Initiated By</th>
                  <th className="pb-2.5 font-medium">Date</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium">Duration</th>
                  <th className="pb-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {recent.map((ex: any) => (
                  <tr key={ex.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 font-medium text-slate-200">{ex.workflowName}</td>
                    <td className="py-3 text-slate-400">{ex.initiatedBy}</td>
                    <td className="py-3 text-slate-400">{new Date(ex.createdAt).toLocaleString()}</td>
                    <td className="py-3"><StatusBadge status={ex.status} /></td>
                    <td className="py-3 text-slate-300 font-mono">{ex.durationMs ? `${ex.durationMs}ms` : '-'}</td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => navigate(`/executions?id=${ex.id}`)}>
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
