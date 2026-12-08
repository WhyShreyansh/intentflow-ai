export interface User {
  id: string;
  email: string;
  name: string;
  role: 'Admin' | 'Manager' | 'Analyst' | 'Viewer' | string;
  permissions: string[];
}

export interface PlannedStep {
  stepOrder: number;
  action: string;
  label: string;
  description?: string;
  rationale?: string;
  parameters: Record<string, unknown>;
  dependsOnStep?: number | null;
  requiresConfirmation: boolean;
}

export interface IntentPlan {
  status: 'ready' | 'needs_clarification';
  intent: string;
  domain: string;
  confidence: number;
  explanation: string;
  clarificationQuestion?: string | null;
  entities: Record<string, unknown>;
  steps: PlannedStep[];
  estimatedDurationMs: number;
}

export interface DiagramNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    stepOrder: number;
    action: string;
    label: string;
    rationale: string;
    parameters: Record<string, unknown>;
    requiresConfirmation: boolean;
    permitted: boolean;
    missingPermissions: string[];
  };
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  animated: boolean;
}

export interface WorkflowPreviewResponse {
  mode: 'llm' | 'demo';
  provider: string;
  notice?: string;
  plan: IntentPlan;
  allPermitted: boolean;
  requiresApproval: boolean;
  blockedSteps: Array<{ stepOrder: number; action: string; missingPermissions: string[] }>;
  diagram: {
    nodes: DiagramNode[];
    edges: DiagramEdge[];
  };
}

export interface ExecutionStepLog {
  id: string;
  stepOrder: number;
  action: string;
  status: string;
  attempt: number;
  inputParams: Record<string, unknown>;
  outputResult?: {
    summary?: Record<string, unknown>;
    recordCount?: number;
    records?: Record<string, unknown>[];
  } | null;
  errorMessage?: string | null;
  durationMs?: number | null;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface GeneratedReport {
  id: string;
  title: string;
  reportType: string;
  format: 'pdf' | 'csv';
  fileName: string;
  fileSize: number;
  recordCount: number;
  createdAt: string;
  createdBy?: { id: string; name: string; email: string };
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  originalPrompt: string;
  interpretedIntent: string;
  aiExplanation?: string | null;
  status: 'pending' | 'awaiting_approval' | 'running' | 'completed' | 'failed' | 'cancelled';
  currentStep: number;
  totalSteps: number;
  progress: number;
  estimatedDurationMs?: number | null;
  durationMs?: number | null;
  resultSummary?: string | null;
  resultData?: {
    summary?: Record<string, unknown>;
    records?: Record<string, unknown>[];
    report?: GeneratedReport | null;
    verified?: boolean;
  } | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  user?: { id: string; name: string; email: string };
  workflow?: { id: string; name: string; intent: string };
  stepLogs: ExecutionStepLog[];
  reports?: GeneratedReport[];
}
