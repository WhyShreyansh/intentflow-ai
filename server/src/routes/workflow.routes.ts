import { Router } from 'express';
import { z } from 'zod';
import { AllowlistedActionName, IntentPlan, plannedStepSchema } from '../ai/schemas';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { createAndExecuteWorkflow } from '../workflow/executor';

const router = Router();
router.use(authenticate);

const createWorkflowSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().optional(),
  intent: z.string().min(2),
  isTemplate: z.boolean().default(true),
  schedule: z.string().nullable().optional(),
  steps: z.array(plannedStepSchema).min(1),
});

router.get('/', async (_req, res, next) => {
  try {
    const workflows = await prisma.workflow.findMany({
      include: {
        steps: { orderBy: { stepOrder: 'asc' } },
        createdBy: { select: { id: true, name: true, email: true } },
        _count: { select: { executions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ workflows });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('workflows:manage'), async (req, res, next) => {
  try {
    const data = createWorkflowSchema.parse(req.body);
    const workflow = await prisma.workflow.create({
      data: {
        name: data.name,
        description: data.description,
        intent: data.intent,
        isTemplate: data.isTemplate,
        schedule: data.schedule ?? null,
        createdById: req.user!.id,
        steps: {
          create: data.steps.map((s) => ({
            stepOrder: s.stepOrder,
            action: s.action,
            label: s.label,
            description: s.rationale,
            parameters: s.parameters as any,
            dependsOnStep: s.dependsOnStep ?? null,
            requiresConfirmation: s.requiresConfirmation,
          })),
        },
      },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    res.status(201).json({ workflow });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/run', requirePermission('workflows:execute'), async (req, res, next) => {
  try {
    const workflow = await prisma.workflow.findUnique({
      where: { id: String(req.params.id) },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
    if (!workflow) {
      res.status(404).json({ error: 'Workflow not found' });
      return;
    }

    const plan: IntentPlan = {
      status: 'ready',
      intent: workflow.intent,
      domain: workflow.domain,
      confidence: 1,
      explanation: workflow.description || workflow.name,
      entities: {},
      estimatedDurationMs: workflow.steps.length * 220,
      steps: workflow.steps.map((s) => ({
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

    const execution = await createAndExecuteWorkflow({
      user: req.user!,
      prompt: `Run workflow template: ${workflow.name}`,
      plan,
      approvedSensitiveActions: Boolean(req.body?.approvedSensitiveActions),
      ipAddress: req.ip,
      workflowId: workflow.id,
    });

    res.status(201).json({ execution });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('workflows:manage'), async (req, res, next) => {
  try {
    await prisma.workflow.delete({ where: { id: String(req.params.id) } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
