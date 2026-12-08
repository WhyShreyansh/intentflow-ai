import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { api } from '../services/api';
import { Card } from '../components/ui/Primitives';

export function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data,
  });

  if (isLoading) return <div className="text-sm text-slate-400">Loading e-commerce analytics...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-indigo-400" />
          E-Commerce Analytics
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Live revenue, product performance, and payment failure telemetry from PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">30-Day Revenue Timeline</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.revenueTimeline || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f131c', borderColor: '#1f293d', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="revenue" stroke="#6366f1" fill="#6366f1" fillOpacity={0.22} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Payment Failure Reasons</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.paymentFailures || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" />
                <XAxis dataKey="reason" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f131c', borderColor: '#1f293d', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Top Revenue Products (This Month)</h2>
          <div className="space-y-2">
            {(data?.topProducts || []).map((p: any) => (
              <div key={p.sku} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#090b10] border border-[#1f293d] text-xs">
                <div>
                  <div className="font-medium text-slate-200">{p.name}</div>
                  <div className="text-slate-500">{p.category} · {p.unitsSold} units</div>
                </div>
                <div className="font-mono font-semibold text-emerald-400">${p.revenue.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">5 Worst-Performing Products (This Month)</h2>
          <div className="space-y-2">
            {(data?.worstProducts || []).map((p: any) => (
              <div key={p.sku} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#090b10] border border-[#1f293d] text-xs">
                <div>
                  <div className="font-medium text-slate-200">{p.name}</div>
                  <div className="text-slate-500">{p.sku} · {p.category}</div>
                </div>
                <div className="font-mono text-amber-400">{p.unitsSold} units · ${p.revenue.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
