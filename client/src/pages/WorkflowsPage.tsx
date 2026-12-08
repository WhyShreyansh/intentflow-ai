import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { GitBranch, Play, Plus, Trash2, Clock } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { Button, Card } from '../components/ui/Primitives';

export function WorkflowsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [showBuilder, setShowBuilder] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [action, setAction] = useState('find_pending_orders');
  const [schedule, setSchedule] = useState('');

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['workflows'],
    queryFn: async () => (await api.get('/workflows')).data,
  });

  const { data: actionsData } = useQuery({
    queryKey: ['allowlisted-actions'],
    queryFn: async () => (await api.get('/intent/actions')).data,
  });

  const handleRun = async (id: string) => {
    const res = await api.post(`/workflows/${id}/run`);
    navigate(`/executions?id=${res.data.execution.id}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/workflows', {
      name,
      description,
      intent: name.toLowerCase().replace(/\s+/g, '_'),
      isTemplate: true,
      schedule: schedule || null,
      steps: [
        {
          stepOrder: 1,
          action,
          label: `Execute ${action.replace(/_/g, ' ')}`,
          rationale: description || 'Custom workflow step',
          parameters: {},
          requiresConfirmation: ['create_order', 'update_order_status'].includes(action),
        },
      ],
    });
    setName('');
    setDescription('');
    setSchedule('');
    setShowBuilder(false);
    refetch();
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/workflows/${id}`);
    refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <GitBranch className="w-6 h-6 text-indigo-400" />
            Workflow Builder & Templates
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Reusable structured workflows powered by allowlisted backend actions.
          </p>
        </div>
        {hasPermission('workflows:manage') && (
          <Button onClick={() => setShowBuilder(!showBuilder)}>
            <Plus className="w-4 h-4" />
            New Workflow
          </Button>
        )}
      </div>

      {showBuilder && (
        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Workflow Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Weekly Stale Orders Check"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primary Allowlisted Action</label>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-100"
              >
                {(actionsData?.actions || []).map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what this workflow automates"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Schedule (Optional Cron)</label>
              <input
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="0 9 * * 1"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#090b10] border border-[#1f293d] text-slate-100 font-mono"
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowBuilder(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Workflow</Button>
            </div>
          </form>
        </Card>
      )}

      {isLoading ? (
        <div className="text-sm text-slate-400">Loading workflows...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.workflows || []).map((wf: any) => (
            <Card key={wf.id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                    {wf.intent}
                  </span>
                  {wf.schedule && (
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" /> {wf.schedule}
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-white">{wf.name}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{wf.description}</p>
                <div className="pt-2 space-y-1">
                  {(wf.steps || []).map((s: any) => (
                    <div key={s.id} className="text-[11px] font-mono text-slate-300 bg-[#090b10] px-2.5 py-1 rounded border border-[#1f293d]">
                      {s.stepOrder}. {s.action}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#1f293d]">
                <span className="text-xs text-slate-500">{wf._count?.executions || 0} runs</span>
                <div className="flex items-center gap-2">
                  {hasPermission('workflows:manage') && (
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(wf.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    </Button>
                  )}
                  {hasPermission('workflows:execute') && (
                    <Button size="sm" onClick={() => handleRun(wf.id)}>
                      <Play className="w-3.5 h-3.5" />
                      Run
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
