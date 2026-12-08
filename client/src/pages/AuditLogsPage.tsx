import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, Search } from 'lucide-react';
import { api } from '../services/api';
import { Card, StatusBadge } from '../components/ui/Primitives';

export function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [action, setAction] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', search, status, action],
    queryFn: async () =>
      (await api.get(`/audit?search=${encodeURIComponent(search)}&status=${status}&action=${action}`)).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <History className="w-6 h-6 text-indigo-400" />
          Action History & Audit Logs
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Immutable record of every natural-language instruction, permission decision, and action execution.
        </p>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts, intents, or actions..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="blocked">Blocked</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-200"
        >
          <option value="all">All Actions</option>
          <option value="workflow_execution">Workflow Execution</option>
          <option value="user_login">User Login</option>
          <option value="update_order_status">Update Order Status</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 text-sm text-slate-400">Loading audit logs...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151b28] text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Intent</th>
                  <th className="px-4 py-3 font-medium">Permission</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f293d]">
                {(data?.logs || []).map((log: any) => (
                  <tr key={log.id} className="hover:bg-[#151b28]/60">
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{log.user?.name || '-'}</td>
                    <td className="px-4 py-3 font-mono text-indigo-300">{log.action}</td>
                    <td className="px-4 py-3 text-slate-300">{log.interpretedIntent || '-'}</td>
                    <td className="px-4 py-3"><StatusBadge status={log.permissionDecision} /></td>
                    <td className="px-4 py-3"><StatusBadge status={log.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
