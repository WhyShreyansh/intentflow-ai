import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  Play,
  Loader2,
  HelpCircle,
  Cpu,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import { WorkflowExecution, WorkflowPreviewResponse } from '../types';
import { Button, Card, StatusBadge } from '../components/ui/Primitives';
import { WorkflowDiagram } from '../components/WorkflowDiagram';
import { ResultViewer } from '../components/ResultViewer';
import { WinterCommandBar } from '../components/WinterCommandBar';

export function IntentCenterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [prompt, setPrompt] = useState('');
  const [planning, setPlanning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [preview, setPreview] = useState<WorkflowPreviewResponse | null>(null);
  const [execution, setExecution] = useState<WorkflowExecution | null>(null);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);

  const { data: suggestionsData } = useQuery({
    queryKey: ['intent-suggestions'],
    queryFn: async () => (await api.get('/intent/suggestions')).data,
  });

  const { data: historyData, refetch: refetchHistory } = useQuery({
    queryKey: ['intent-history'],
    queryFn: async () => (await api.get('/intent/history')).data,
  });

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) {
      setPrompt(q);
      setSearchParams({}, { replace: true });
      handlePlan(q);
    }
  }, [searchParams]);

  const handlePlan = async (customPrompt?: string) => {
    const text = (customPrompt ?? prompt).trim();
    if (!text) return;
    if (customPrompt) setPrompt(customPrompt);
    setError('');
    setExecution(null);
    setPlanning(true);
    try {
      const res = await api.post('/intent/plan', { prompt: text });
      setPreview(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to analyze intent');
    } finally {
      setPlanning(false);
    }
  };

  const handleExecute = async (approvedSensitiveActions = false) => {
    if (!preview) return;
    setError('');
    setExecuting(true);
    try {
      const res = await api.post('/intent/execute', {
        prompt,
        plan: preview.plan,
        approvedSensitiveActions,
        idempotencyKey: `exec-${Date.now()}`,
      });
      setExecution(res.data.execution);
      refetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Workflow execution failed');
    } finally {
      setExecuting(false);
    }
  };

  const handleApproveExecution = async () => {
    if (!execution) return;
    setExecuting(true);
    try {
      const res = await api.post(`/executions/${execution.id}/approve`);
      setExecution(res.data.execution);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Approval failed');
    } finally {
      setExecuting(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    setListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setPrompt(transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const stepStatuses: Record<number, string> = {};
  if (execution?.stepLogs) {
    for (const log of execution.stepLogs) {
      stepStatuses[log.stepOrder] = log.status;
    }
  }

  return (
    <div className="space-y-8">
      {/* Calm Centered Hero Command Area */}
      <div className={`mx-auto max-w-4xl space-y-6 transition-all duration-300 ${!preview ? 'pt-6 pb-2' : ''}`}>
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-sky-200/90">
            <Sparkles className="w-3 h-3 text-sky-300" />
            Tell us what you want. We'll handle how.
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Intent Command Center
          </h1>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Describe your operational goal in plain English. IntentFlow plans, permission-checks, executes, and verifies every step.
          </p>
        </div>

        {/* Winter Antigravity Frosted Command Bar */}
        <WinterCommandBar
          value={prompt}
          onChange={setPrompt}
          onSubmit={handlePlan}
          onVoiceInput={startVoiceInput}
          listening={listening}
          loading={planning}
          suggestions={suggestionsData?.suggestions}
        />

        {/* Comfortable Suggestion Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {(suggestionsData?.suggestions || []).map((s: string) => (
            <button
              key={s}
              type="button"
              onClick={() => handlePlan(s)}
              className="text-xs px-3.5 py-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="max-w-4xl mx-auto rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* AI Plan Preview */}
      {preview && (
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono uppercase px-2.5 py-0.5 rounded-full bg-sky-400/10 text-sky-200 border border-sky-300/25">
                  {preview.plan.intent}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" />
                  {preview.provider}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Est. {preview.plan.estimatedDurationMs}ms
                </span>
              </div>
              <p className="text-sm text-slate-100 pt-1">{preview.plan.explanation}</p>
              {preview.notice && (
                <p className="text-xs text-amber-300/90">{preview.notice}</p>
              )}
            </div>

            {preview.plan.status === 'ready' && (
              <div className="flex items-center gap-2">
                {preview.requiresApproval ? (
                  <Button
                    onClick={() => handleExecute(false)}
                    disabled={executing || !preview.allPermitted}
                    variant="secondary"
                  >
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    Stage for Approval
                  </Button>
                ) : (
                  <Button onClick={() => handleExecute(false)} disabled={executing || !preview.allPermitted} size="lg">
                    {executing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                    {executing ? 'Executing...' : 'Execute Workflow'}
                  </Button>
                )}
              </div>
            )}
          </div>

          {preview.plan.status === 'needs_clarification' && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-4 flex items-start gap-3">
              <HelpCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-amber-200">Clarification Required</div>
                <p className="text-xs text-amber-100/80 mt-1">{preview.plan.clarificationQuestion}</p>
              </div>
            </div>
          )}

          {!preview.allPermitted && (
            <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 p-4 text-xs text-rose-200">
              <strong>Permission Check Failed:</strong> Your current role lacks permissions for{' '}
              {preview.blockedSteps.map((b) => `${b.action} (${b.missingPermissions.join(', ')})`).join('; ')}.
            </div>
          )}

          {preview.diagram.nodes.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-widest text-slate-400">
                Execution Blueprint
              </div>
              <WorkflowDiagram
                nodes={preview.diagram.nodes}
                edges={preview.diagram.edges}
                stepStatuses={stepStatuses}
              />
            </div>
          )}

          {preview.plan.steps.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {preview.plan.steps.map((step) => (
                <div key={step.stepOrder} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono text-sky-300">
                      {step.stepOrder}. {step.action}
                    </span>
                    {stepStatuses[step.stepOrder] && <StatusBadge status={stepStatuses[step.stepOrder]} />}
                  </div>
                  <div className="text-xs font-medium text-slate-100">{step.label}</div>
                  <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{step.rationale}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Approval Gate Banner */}
      {execution?.status === 'awaiting_approval' && (
        <Card className="p-5 border-amber-400/35 bg-amber-400/[0.06] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-300 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-200">Approval Required for Sensitive Action</h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Step {execution.currentStep} modifies operational state. Confirm to proceed safely.
              </p>
            </div>
          </div>
          <Button onClick={handleApproveExecution} disabled={executing}>
            <CheckCircle2 className="w-4 h-4" />
            Approve & Execute
          </Button>
        </Card>
      )}

      {/* Execution Results */}
      {execution && execution.status === 'completed' && (
        <ResultViewer
          summary={execution.resultData?.summary}
          records={execution.resultData?.records}
          report={execution.reports?.[0] || execution.resultData?.report}
          resultSummary={execution.resultSummary}
        />
      )}

      {/* Recent Commands */}
      {(historyData?.history || []).length > 0 && (
        <Card className="p-5">
          <div className="text-[11px] font-medium uppercase tracking-widest text-slate-400 mb-3">
            Recent Commands
          </div>
          <div className="space-y-2">
            {historyData.history.slice(0, 5).map((h: any) => (
              <div
                key={h.id}
                onClick={() => handlePlan(h.originalPrompt)}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] cursor-pointer transition-colors group"
              >
                <span className="text-xs text-slate-200 truncate flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-300 transition-colors" />
                  {h.originalPrompt}
                </span>
                <StatusBadge status={h.status} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
