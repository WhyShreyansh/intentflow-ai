import { ACTION_CATALOG } from '../actions/catalog';
import { IntentPlan } from '../ai/schemas';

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

export interface PlannedWorkflowPreview {
  plan: IntentPlan;
  allPermitted: boolean;
  requiresApproval: boolean;
  blockedSteps: Array<{ stepOrder: number; action: string; missingPermissions: string[] }>;
  diagram: {
    nodes: DiagramNode[];
    edges: DiagramEdge[];
  };
}

export function buildWorkflowPreview(plan: IntentPlan, userPermissions: string[]): PlannedWorkflowPreview {
  const blockedSteps: PlannedWorkflowPreview['blockedSteps'] = [];
  let requiresApproval = false;

  const nodes: DiagramNode[] = plan.steps.map((step, idx) => {
    const def = ACTION_CATALOG[step.action];
    const missing = def
      ? def.requiredPermissions.filter((p) => !userPermissions.includes(p))
      : [`unknown_action:${step.action}`];

    const permitted = missing.length === 0;
    if (!permitted) {
      blockedSteps.push({ stepOrder: step.stepOrder, action: step.action, missingPermissions: missing });
    }

    const needsConfirm = step.requiresConfirmation || Boolean(def?.isSensitive);
    if (needsConfirm) {
      requiresApproval = true;
    }

    return {
      id: `step-${step.stepOrder}`,
      type: 'workflowNode',
      position: { x: 80 + idx * 270, y: 120 },
      data: {
        stepOrder: step.stepOrder,
        action: step.action,
        label: step.label,
        rationale: step.rationale || def?.description || '',
        parameters: step.parameters,
        requiresConfirmation: needsConfirm,
        permitted,
        missingPermissions: missing,
      },
    };
  });

  const edges: DiagramEdge[] = [];
  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    const sourceStep = step.dependsOnStep ?? (i > 0 ? plan.steps[i - 1].stepOrder : null);
    if (sourceStep) {
      edges.push({
        id: `edge-${sourceStep}-${step.stepOrder}`,
        source: `step-${sourceStep}`,
        target: `step-${step.stepOrder}`,
        animated: true,
      });
    }
  }

  return {
    plan,
    allPermitted: blockedSteps.length === 0,
    requiresApproval,
    blockedSteps,
    diagram: { nodes, edges },
  };
}
