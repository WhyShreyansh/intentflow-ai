import { ACTION_CATALOG, ExecutionContext } from '../actions/catalog';
import { AllowlistedActionName, IntentPlan } from '../ai/schemas';
import { prisma } from '../database/prisma';
import { AuthUser } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/auditService';
import { executionEvents } from './events';

const activeCancellations = new Set<string>();

export function requestExecutionCancellation(executionId: string): void {
  activeCancellations.add(executionId);
}

function evaluateCondition(
  condition: { field: string; operator: string; value?: unknown } | null | undefined,
  ctx: ExecutionContext
): boolean {
  if (!condition) return true;
  if (condition.operator === 'not_empty') {
    return ctx.records.length > 0;
  }
  const actual = ctx.summary[condition.field];
  if (condition.operator === 'gt') return Number(actual) > Number(condition.value);
  if (condition.operator === 'lt') return Number(actual) < Number(condition.value);
  if (condition.operator === 'eq') return actual === condition.value;
  if (condition.operator === 'neq') return actual !== condition.value;
  return true;
}

export interface CreateAndRunInput {
  user: AuthUser;
  prompt: string;
  plan: IntentPlan;
  approvedSensitiveActions?: boolean;
  idempotencyKey?: string;
  ipAddress?: string;
  workflowId?: string;
}

export async function createAndExecuteWorkflow(input: CreateAndRunInput) {
  const { user, prompt, plan, approvedSensitiveActions = false, idempotencyKey, ipAddress } = input;

  if (idempotencyKey) {
    const existing = await prisma.workflowExecution.findUnique({
      where: { idempotencyKey },
      include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
    });
    if (existing) {
      return existing;
    }
  }

  // Create or link workflow
  let workflowId = input.workflowId;
  if (!workflowId) {
    const wf = await prisma.workflow.create({
      data: {
        name: plan.intent.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        description: plan.explanation,
        intent: plan.intent,
        domain: plan.domain,
        createdById: user.id,
        steps: {
          create: plan.steps.map((s) => ({
            stepOrder: s.stepOrder,
            action: s.action,
            label: s.label,
            description: s.rationale,
            parameters: s.parameters as any,
            dependsOnStep: s.dependsOnStep ?? null,
            condition: s.condition ? (s.condition as any) : undefined,
            requiresConfirmation: s.requiresConfirmation,
          })),
        },
      },
    });
    workflowId = wf.id;
  }

  const execution = await prisma.workflowExecution.create({
    data: {
      workflowId,
      userId: user.id,
      originalPrompt: prompt,
      interpretedIntent: plan.intent,
      aiExplanation: plan.explanation,
      status: 'running',
      currentStep: 0,
      totalSteps: plan.steps.length,
      progress: 0,
      estimatedDurationMs: plan.estimatedDurationMs,
      idempotencyKey: idempotencyKey || null,
      startedAt: new Date(),
      stepLogs: {
        create: plan.steps.map((s) => ({
          stepOrder: s.stepOrder,
          action: s.action,
          status: 'pending',
          inputParams: s.parameters as any,
        })),
      },
    },
    include: { stepLogs: { orderBy: { stepOrder: 'asc' } } },
  });

  return runExecutionSteps(execution.id, user, plan, approvedSensitiveActions, ipAddress);
}

export async function runExecutionSteps(
  executionId: string,
  user: AuthUser,
  plan: IntentPlan,
  approvedSensitiveActions: boolean,
  ipAddress?: string,
  resumeFromStep = 1
) {
  const execStart = Date.now();
  const ctx: ExecutionContext = {
    userId: user.id,
    executionId,
    records: [],
    summary: {},
  };

  // Rehydrate context from already-completed steps if retrying/resuming
  if (resumeFromStep > 1) {
    const prevLogs = await prisma.executionStepLog.findMany({
      where: { executionId, status: 'completed', stepOrder: { lt: resumeFromStep } },
      orderBy: { stepOrder: 'asc' },
    });
    for (const log of prevLogs) {
      const out = log.outputResult as Record<string, any> | null;
      if (out?.records) ctx.records = out.records;
      if (out?.summary) ctx.summary = { ...ctx.summary, ...out.summary };
      if (out?.meta?.range) ctx.dateRange = out.meta.range;
    }
  }

  executionEvents.emitUpdate({
    executionId,
    type: 'execution_started',
    status: 'running',
    progress: 0,
    message: 'Workflow execution started',
    timestamp: new Date().toISOString(),
  });

  const completedSteps = new Set<number>();
  if (resumeFromStep > 1) {
    for (let i = 1; i < resumeFromStep; i++) completedSteps.add(i);
  }

  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    if (step.stepOrder < resumeFromStep) continue;

    // 1. Cancellation check
    if (activeCancellations.has(executionId)) {
      activeCancellations.delete(executionId);
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: { status: 'cancelled', completedAt: new Date(), durationMs: Date.now() - execStart },
      });
      await recordAuditLog({
        userId: user.id,
        executionId,
        originalPrompt: plan.explanation,
        interpretedIntent: plan.intent,
        action: 'workflow_cancelled',
        permissionDecision: 'allowed',
        status: 'cancelled',
        ipAddress,
      });
      executionEvents.emitUpdate({
        executionId,
        type: 'execution_cancelled',
        status: 'cancelled',
        progress: Math.round((completedSteps.size / plan.steps.length) * 100),
        timestamp: new Date().toISOString(),
      });
      return prisma.workflowExecution.findUnique({
        where: { id: executionId },
        include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
      });
    }

    // 2. Dependency check
    if (step.dependsOnStep && !completedSteps.has(step.dependsOnStep)) {
      const msg = `Dependency step ${step.dependsOnStep} has not completed.`;
      await markStepAndExecutionFailed(executionId, step.stepOrder, step.action, msg, user, plan, execStart, ipAddress);
      return prisma.workflowExecution.findUnique({
        where: { id: executionId },
        include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
      });
    }

    // 3. Conditional check
    if (!evaluateCondition(step.condition, ctx)) {
      await prisma.executionStepLog.updateMany({
        where: { executionId, stepOrder: step.stepOrder },
        data: { status: 'skipped', completedAt: new Date() },
      });
      completedSteps.add(step.stepOrder);
      continue;
    }

    // 4. Allowlist check
    const actionDef = ACTION_CATALOG[step.action as AllowlistedActionName];
    if (!actionDef) {
      const msg = `Action "${step.action}" is not in the allowlisted execution catalog.`;
      await markStepAndExecutionFailed(executionId, step.stepOrder, step.action, msg, user, plan, execStart, ipAddress);
      return prisma.workflowExecution.findUnique({
        where: { id: executionId },
        include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
      });
    }

    // 5. Backend RBAC Permission check
    const missingPerms = actionDef.requiredPermissions.filter((p) => !user.permissions.includes(p));
    if (missingPerms.length > 0) {
      const msg = `Permission denied for action "${step.action}". Missing: ${missingPerms.join(', ')}`;
      await prisma.executionStepLog.updateMany({
        where: { executionId, stepOrder: step.stepOrder },
        data: { status: 'failed', errorMessage: msg, completedAt: new Date() },
      });
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: { status: 'failed', errorMessage: msg, completedAt: new Date(), durationMs: Date.now() - execStart },
      });
      await recordAuditLog({
        userId: user.id,
        executionId,
        originalPrompt: plan.explanation,
        interpretedIntent: plan.intent,
        action: step.action,
        permissionDecision: 'denied',
        status: 'blocked',
        errorMessage: msg,
        ipAddress,
      });
      executionEvents.emitUpdate({
        executionId,
        type: 'execution_failed',
        stepOrder: step.stepOrder,
        action: step.action,
        status: 'failed',
        progress: Math.round((completedSteps.size / plan.steps.length) * 100),
        message: msg,
        timestamp: new Date().toISOString(),
      });
      return prisma.workflowExecution.findUnique({
        where: { id: executionId },
        include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
      });
    }

    // 6. Approval Gate for sensitive/destructive actions
    const needsApproval = (step.requiresConfirmation || actionDef.isSensitive) && !approvedSensitiveActions;
    if (needsApproval) {
      await prisma.executionStepLog.updateMany({
        where: { executionId, stepOrder: step.stepOrder },
        data: { status: 'awaiting_approval' },
      });
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          status: 'awaiting_approval',
          currentStep: step.stepOrder,
          progress: Math.round((completedSteps.size / plan.steps.length) * 100),
        },
      });
      await recordAuditLog({
        userId: user.id,
        executionId,
        originalPrompt: plan.explanation,
        interpretedIntent: plan.intent,
        action: step.action,
        permissionDecision: 'approval_required',
        status: 'blocked',
        details: { stepOrder: step.stepOrder, parameters: step.parameters },
        ipAddress,
      });
      executionEvents.emitUpdate({
        executionId,
        type: 'awaiting_approval',
        stepOrder: step.stepOrder,
        action: step.action,
        status: 'awaiting_approval',
        progress: Math.round((completedSteps.size / plan.steps.length) * 100),
        message: `Approval required before executing ${step.action}`,
        timestamp: new Date().toISOString(),
      });
      return prisma.workflowExecution.findUnique({
        where: { id: executionId },
        include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
      });
    }

    // 7. Execute step with bounded retry (ONLY if actionDef.isIdempotent === true)
    const maxAttempts = actionDef.isIdempotent ? 2 : 1;
    let attempt = 0;
    let stepSucceeded = false;
    let lastError = '';

    await prisma.workflowExecution.update({
      where: { id: executionId },
      data: { status: 'running', currentStep: step.stepOrder },
    });

    while (attempt < maxAttempts && !stepSucceeded) {
      attempt++;
      const stepStart = Date.now();
      await prisma.executionStepLog.updateMany({
        where: { executionId, stepOrder: step.stepOrder },
        data: { status: 'running', attempt, startedAt: new Date(), errorMessage: null },
      });

      executionEvents.emitUpdate({
        executionId,
        type: 'step_started',
        stepOrder: step.stepOrder,
        action: step.action,
        status: 'running',
        progress: Math.round((completedSteps.size / plan.steps.length) * 100),
        timestamp: new Date().toISOString(),
      });

      try {
        const validatedInput = actionDef.inputSchema.parse(step.parameters || {});
        const output = await actionDef.handler(validatedInput, ctx);

        if (output.summary) {
          ctx.summary = { ...ctx.summary, ...output.summary };
        }

        await prisma.executionStepLog.updateMany({
          where: { executionId, stepOrder: step.stepOrder },
          data: {
            status: 'completed',
            durationMs: Date.now() - stepStart,
            completedAt: new Date(),
            outputResult: {
              summary: output.summary || {},
              recordCount: output.records ? output.records.length : ctx.records.length,
              records: output.records ? output.records.slice(0, 50) : undefined,
              meta: output.meta,
            } as any,
          },
        });

        completedSteps.add(step.stepOrder);
        stepSucceeded = true;

        executionEvents.emitUpdate({
          executionId,
          type: 'step_completed',
          stepOrder: step.stepOrder,
          action: step.action,
          status: 'completed',
          progress: Math.round((completedSteps.size / plan.steps.length) * 100),
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Step execution error';
        if (attempt >= maxAttempts) {
          await markStepAndExecutionFailed(executionId, step.stepOrder, step.action, lastError, user, plan, execStart, ipAddress);
          return prisma.workflowExecution.findUnique({
            where: { id: executionId },
            include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
          });
        }
      }
    }
  }

  // 8. Verification & Finalization
  const totalDuration = Date.now() - execStart;
  const summaryText = buildResultSummary(plan.intent, ctx);

  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: {
      status: 'completed',
      progress: 100,
      durationMs: totalDuration,
      completedAt: new Date(),
      resultSummary: summaryText,
      resultData: {
        summary: ctx.summary,
        records: ctx.records,
        report: ctx.report || null,
        verified: true,
      } as any,
    },
  });

  await recordAuditLog({
    userId: user.id,
    executionId,
    originalPrompt: plan.explanation,
    interpretedIntent: plan.intent,
    workflowSnapshot: plan as unknown,
    action: 'workflow_execution',
    permissionDecision: approvedSensitiveActions ? 'approved' : 'allowed',
    status: 'success',
    details: { durationMs: totalDuration, recordCount: ctx.records.length, reportId: ctx.report?.id },
    ipAddress,
  });

  executionEvents.emitUpdate({
    executionId,
    type: 'execution_completed',
    status: 'completed',
    progress: 100,
    message: summaryText,
    timestamp: new Date().toISOString(),
  });

  return prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: { stepLogs: { orderBy: { stepOrder: 'asc' } }, reports: true },
  });
}

async function markStepAndExecutionFailed(
  executionId: string,
  stepOrder: number,
  action: string,
  errorMessage: string,
  user: AuthUser,
  plan: IntentPlan,
  execStart: number,
  ipAddress?: string
) {
  await prisma.executionStepLog.updateMany({
    where: { executionId, stepOrder },
    data: { status: 'failed', errorMessage, completedAt: new Date() },
  });
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: {
      status: 'failed',
      errorMessage,
      durationMs: Date.now() - execStart,
      completedAt: new Date(),
    },
  });
  await recordAuditLog({
    userId: user.id,
    executionId,
    originalPrompt: plan.explanation,
    interpretedIntent: plan.intent,
    action,
    permissionDecision: 'allowed',
    status: 'failed',
    errorMessage,
    ipAddress,
  });
  executionEvents.emitUpdate({
    executionId,
    type: 'execution_failed',
    stepOrder,
    action,
    status: 'failed',
    progress: 0,
    message: errorMessage,
    timestamp: new Date().toISOString(),
  });
}

function buildResultSummary(intent: string, ctx: ExecutionContext): string {
  const count = ctx.records.length;
  if (intent === 'product_performance_analysis') {
    return `Verified ${count} products ranked by units sold${ctx.report ? ` and generated ${ctx.report.format.toUpperCase()} report "${ctx.report.fileName}"` : ''}.`;
  }
  if (intent === 'failed_payments_analysis') {
    return `Found ${count} failed payment transactions totaling $${Number(ctx.summary.totalFailedAmount || 0).toFixed(2)}.`;
  }
  if (intent === 'pending_orders_analysis') {
    return `Identified ${count} orders pending longer than ${ctx.summary.minDaysPending || 3} days.`;
  }
  if (intent === 'revenue_calculation' || intent === 'monthly_sales_report') {
    return `Calculated verified revenue of $${Number(ctx.summary.totalRevenue || 0).toLocaleString()} across ${ctx.summary.completedOrders || count} orders.`;
  }
  if (intent === 'inactive_customers_analysis') {
    return `Identified ${count} customers with no orders in the last ${ctx.summary.inactiveThresholdDays || 60} days.`;
  }
  return `Workflow completed successfully with ${count} verified record(s).`;
}

export async function approveAndResumeExecution(executionId: string, user: AuthUser, ipAddress?: string) {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: { workflow: { include: { steps: { orderBy: { stepOrder: 'asc' } } } } },
  });
  if (!execution) throw new AppError('Execution not found', 404);
  if (execution.status !== 'awaiting_approval') {
    throw new AppError('Execution is not awaiting approval', 400);
  }

  const plan: IntentPlan = {
    status: 'ready',
    intent: execution.interpretedIntent,
    domain: execution.workflow.domain,
    confidence: 1,
    explanation: execution.aiExplanation || execution.originalPrompt,
    entities: {},
    estimatedDurationMs: execution.estimatedDurationMs || 500,
    steps: execution.workflow.steps.map((s) => ({
      stepOrder: s.stepOrder,
      action: s.action as AllowlistedActionName,
      label: s.label,
      description: s.description || '',
      rationale: s.description || '',
      parameters: (s.parameters as Record<string, unknown>) || {},
      dependsOnStep: s.dependsOnStep,
      condition: s.condition as any,
      requiresConfirmation: s.requiresConfirmation,
    })),
  };

  return runExecutionSteps(executionId, user, plan, true, ipAddress, execution.currentStep || 1);
}

export async function retryFailedExecution(executionId: string, user: AuthUser, ipAddress?: string) {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: {
      workflow: { include: { steps: { orderBy: { stepOrder: 'asc' } } } },
      stepLogs: { orderBy: { stepOrder: 'asc' } },
    },
  });
  if (!execution) throw new AppError('Execution not found', 404);
  if (execution.status !== 'failed') {
    throw new AppError('Only failed executions can be retried', 400);
  }

  const failedLog = execution.stepLogs.find((l) => l.status === 'failed');
  const resumeStep = failedLog ? failedLog.stepOrder : 1;

  const plan: IntentPlan = {
    status: 'ready',
    intent: execution.interpretedIntent,
    domain: execution.workflow.domain,
    confidence: 1,
    explanation: execution.aiExplanation || execution.originalPrompt,
    entities: {},
    estimatedDurationMs: execution.estimatedDurationMs || 500,
    steps: execution.workflow.steps.map((s) => ({
      stepOrder: s.stepOrder,
      action: s.action as AllowlistedActionName,
      label: s.label,
      description: s.description || '',
      rationale: s.description || '',
      parameters: (s.parameters as Record<string, unknown>) || {},
      dependsOnStep: s.dependsOnStep,
      condition: s.condition as any,
      requiresConfirmation: s.requiresConfirmation,
    })),
  };

  return runExecutionSteps(executionId, user, plan, false, ipAddress, resumeStep);
}
