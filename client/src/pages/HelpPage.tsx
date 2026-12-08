import React from 'react';
import { HelpCircle, Shield, Cpu, GitBranch, CheckCircle2 } from 'lucide-react';
import { Card } from '../components/ui/Primitives';

export function HelpPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-indigo-400" />
          Documentation & Architecture
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          How IntentFlow AI turns natural-language goals into verified, permission-checked backend workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-indigo-400" />
            1. Intent Extraction & Planning
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Your natural-language instruction is parsed into a strict JSON workflow plan validated by Zod schemas. When no external LLM key is configured, the deterministic local engine handles supported e-commerce intents transparently.
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="w-4 h-4 text-emerald-400" />
            2. Allowlisted Action Security
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            The AI never executes arbitrary SQL or shell code. Every step must map to an allowlisted backend action with Zod-validated parameters and backend-enforced RBAC permissions.
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <GitBranch className="w-4 h-4 text-violet-400" />
            3. Approval Gates & Retry Policy
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sensitive or non-idempotent actions (like updating order status) pause at an approval gate. Idempotent read steps use bounded retry policies, while state-mutating steps are never blindly retried.
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            4. Verified Results & Reports
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            All charts, tables, PDFs, and CSV exports are generated directly from verified PostgreSQL query results and logged to the immutable audit trail.
          </p>
        </Card>
      </div>
    </div>
  );
}
