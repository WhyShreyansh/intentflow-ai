import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Activity, RefreshCw, XCircle, CheckCircle2, Play } from 'lucide-react';
import { api, API_BASE_URL } from '../services/api';
import { WorkflowExecution } from '../types';
import { Button, Card, StatusBadge } from '../components/ui/Primitives';
import { ResultViewer } from '../components/ResultViewer';

export function ExecutionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: listData, refetch: refetchList } = useQuery({
    queryKey: ['executions', statusFilter],
    queryFn: async () => (await api.get(`/executions?status=${statusFilter}`)).data,
    refetchInterval: 4000,
  });

  const executions: WorkflowExecution[] = listData?.executions || [];
  const activeId = selectedId || executions[0]?.id;

  const { data: detailData, refetch: refetchDetail } = useQuery({
    queryKey: ['execution-detail', activeId],
    enabled: Boolean(activeId),
    queryFn: async () => (await api.get(`/executions/${activeId}`)).data,
    refetchInterval: 3000,
  });

  const activeExec: WorkflowExecution | undefined = detailData?.execution;

  // Subscribe to SSE stream when an execution is running
  useEffect(() => {
    if (!activeId || !activeExec || !['running', 'pending'].includes(activeExec.status)) return;
    const token = localStorage.getItem('intentflow_token');
    const es = new EventSource(`${API_BASE_URL}/executions/${activeId}/stream?token=${token || ''}`);
    es.onmessage = () => {
      refetchDetail();
      refetchList();
    };
    return () => es.close();
  }, [activeId, activeExec?.status]);

  const handleAction = async (action: 'approve' | 'retry' | 'cancel') => {
    if (!activeExec) return;
    await api.post(`/executions/${activeExec.id}/${action}`);
    refetchDetail();
    refetchList();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Activity className="w-6 h-6 text-indigo-400" />
            Workflow Execution Monitor
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live step-by-step execution status, approval gates, retry recovery, and verified outputs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['all', 'completed', 'running', 'awaiting_approval', 'failed'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-300'
                  : 'bg-[#0f131c] border-[#1f293d] text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Executions List */}
        <Card className="p-3 space-y-2 max-h-[680px] overflow-y-auto">
          {executions.map((ex) => (
            <div
              key={ex.id}
              onClick={() => setSearchParams({ id: ex.id })}
              className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                ex.id === activeId
                  ? 'bg-indigo-600/15 border-indigo-500/40'
                  : 'bg-[#090b10] border-[#1f293d] hover:bg-[#151b28]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {ex.workflow?.name || ex.interpretedIntent}
                </span>
                <StatusBadge status={ex.status} />
              </div>
              <div className="text-[11px] text-slate-400 line-clamp-1">{ex.originalPrompt}</div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2">
                <span>{ex.user?.name}</span>
                <span>{ex.durationMs ? `${ex.durationMs}ms` : `${ex.progress}%`}</span>
              </div>
            </div>
          ))}
        </Card>

        {/* Execution Detail */}
        <div className="lg:col-span-2 space-y-4">
          {activeExec ? (
            <>
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-white">
                        {activeExec.workflow?.name || activeExec.interpretedIntent}
                      </h2>
                      <StatusBadge status={activeExec.status} />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">"{activeExec.originalPrompt}"</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeExec.status === 'awaiting_approval' && (
                      <Button size="sm" onClick={() => handleAction('approve')}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </Button>
                    )}
                    {activeExec.status === 'failed' && (
                      <Button size="sm" variant="secondary" onClick={() => handleAction('retry')}>
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry Failed Step
                      </Button>
                    )}
                    {['running', 'awaiting_approval', 'pending'].includes(activeExec.status) && (
                      <Button size="sm" variant="danger" onClick={() => handleAction('cancel')}>
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Progress ({activeExec.progress}%)</span>
                    <span>Duration: {activeExec.durationMs ? `${activeExec.durationMs}ms` : 'In progress'}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#090b10] overflow-hidden border border-[#1f293d]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        activeExec.status === 'failed'
                          ? 'bg-rose-500'
                          : activeExec.status === 'awaiting_approval'
                          ? 'bg-amber-500'
                          : 'bg-indigo-500'
                      }`}
                      style={{ width: `${activeExec.progress}%` }}
                    />
                  </div>
                </div>

                {activeExec.errorMessage && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                    {activeExec.errorMessage}
                  </div>
                )}

                {/* Step Logs */}
                <div className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Execution Step Logs
                  </div>
                  {activeExec.stepLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#090b10] border border-[#1f293d] text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-indigo-400">#{log.stepOrder}</span>
                        <span className="font-mono text-slate-200">{log.action}</span>
                        {log.attempt > 1 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            Attempt {log.attempt}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        {log.durationMs !== null && log.durationMs !== undefined && (
                          <span className="text-slate-400 font-mono">{log.durationMs}ms</span>
                        )}
                        <StatusBadge status={log.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {activeExec.status === 'completed' && activeExec.resultData && (
                <ResultViewer
                  summary={activeExec.resultData.summary}
                  records={activeExec.resultData.records}
                  report={activeExec.reports?.[0] || activeExec.resultData.report}
                  resultSummary={activeExec.resultSummary}
                />
              )}
            </>
          ) : (
            <Card className="p-8 text-center text-sm text-slate-400">
              Select an execution from the left panel to inspect details.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
