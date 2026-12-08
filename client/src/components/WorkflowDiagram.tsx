import React from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CheckCircle2, Clock, Lock, AlertTriangle, PlayCircle, XCircle } from 'lucide-react';
import { DiagramEdge, DiagramNode } from '../types';

function WorkflowNodeCard({ data }: { data: any }) {
  const stepStatus = data.executionStatus as string | undefined;

  let borderClass = 'border-[#28354d]';
  let statusIcon = <Clock className="w-3.5 h-3.5 text-slate-400" />;

  if (!data.permitted) {
    borderClass = 'border-rose-500/60 bg-rose-950/20';
    statusIcon = <Lock className="w-3.5 h-3.5 text-rose-400" />;
  } else if (stepStatus === 'completed') {
    borderClass = 'border-emerald-500/60';
    statusIcon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
  } else if (stepStatus === 'running') {
    borderClass = 'border-blue-500/80 ring-2 ring-blue-500/20';
    statusIcon = <PlayCircle className="w-3.5 h-3.5 text-blue-400 animate-pulse" />;
  } else if (stepStatus === 'awaiting_approval' || data.requiresConfirmation) {
    borderClass = 'border-amber-500/60';
    statusIcon = <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />;
  } else if (stepStatus === 'failed') {
    borderClass = 'border-rose-500/70';
    statusIcon = <XCircle className="w-3.5 h-3.5 text-rose-400" />;
  }

  return (
    <div className={`w-56 rounded-xl border ${borderClass} bg-[#111623] p-3 shadow-xl`}>
      <Handle type="target" position={Position.Left} className="!bg-indigo-500 !w-2 !h-2" />
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded">
          Step {data.stepOrder}
        </span>
        {statusIcon}
      </div>
      <div className="text-xs font-semibold text-slate-100 leading-snug mb-1">{data.label}</div>
      <div className="text-[11px] font-mono text-slate-400 truncate">{data.action}</div>
      {data.requiresConfirmation && (
        <div className="mt-2 text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5">
          Approval Gate
        </div>
      )}
      {!data.permitted && (
        <div className="mt-2 text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded px-1.5 py-0.5">
          Missing: {data.missingPermissions?.join(', ')}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-indigo-500 !w-2 !h-2" />
    </div>
  );
}

const nodeTypes = { workflowNode: WorkflowNodeCard };

interface WorkflowDiagramProps {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  stepStatuses?: Record<number, string>;
}

export function WorkflowDiagram({ nodes, edges, stepStatuses }: WorkflowDiagramProps) {
  const enrichedNodes = nodes.map((n) => ({
    ...n,
    data: {
      ...n.data,
      executionStatus: stepStatuses?.[n.data.stepOrder],
    },
  }));

  return (
    <div className="h-[290px] w-full rounded-xl border border-[#1f293d] bg-[#0a0d14] overflow-hidden">
      <ReactFlow
        nodes={enrichedNodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
      >
        <Background color="#1e293b" gap={20} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
