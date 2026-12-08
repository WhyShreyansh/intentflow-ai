import { Router } from 'express';
import { z } from 'zod';
import { ACTION_CATALOG } from '../actions/catalog';
import { analyzeUserIntent } from '../ai/intentEngine';
import { intentPlanSchema } from '../ai/schemas';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { createAndExecuteWorkflow } from '../workflow/executor';
import { buildWorkflowPreview } from '../workflow/planner';

const router = Router();

router.use(authenticate);

const planRequestSchema = z.object({
  prompt: z.string().min(2).max(1000),
});

const executeRequestSchema = z.object({
  prompt: z.string().min(2).max(1000),
  plan: intentPlanSchema,
  approvedSensitiveActions: z.boolean().optional().default(false),
  idempotencyKey: z.string().optional(),
});

router.get('/suggestions', async (_req, res) => {
  res.json({
    suggestions: [
      'Find the five worst-performing products this month and generate a PDF report.',
      'Show all failed payments from today and identify their failure reasons.',
      'Find orders that have been pending for more than three days.',
      'Calculate total revenue for the previous month.',
      'Find customers who have not placed an order in the last 60 days.',
      'Generate a monthly sales performance report.',
    ],
  });
});

router.get('/actions', (_req, res) => {
  const actions = Object.values(ACTION_CATALOG).map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
    requiredPermissions: a.requiredPermissions,
    isIdempotent: a.isIdempotent,
    isSensitive: a.isSensitive,
  }));
  res.json({ actions });
});

router.get('/history', async (req, res, next) => {
  try {
    const recent = await prisma.workflowExecution.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        originalPrompt: true,
        interpretedIntent: true,
        status: true,
        createdAt: true,
      },
    });
    res.json({ history: recent });
  } catch (err) {
    next(err);
  }
});

router.post('/plan', async (req, res, next) => {
  try {
    const { prompt } = planRequestSchema.parse(req.body);
    const analysis = await analyzeUserIntent(prompt);
    const preview = buildWorkflowPreview(analysis.plan, req.user!.permissions);

    res.json({
      mode: analysis.mode,
      provider: analysis.provider,
      notice: analysis.notice,
      ...preview,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/execute', requirePermission('workflows:execute'), async (req, res, next) => {
  try {
    const body = executeRequestSchema.parse(req.body);
    if (body.plan.status !== 'ready' || body.plan.steps.length === 0) {
      res.status(400).json({ error: 'Cannot execute an incomplete or clarification-pending plan' });
      return;
    }

    const execution = await createAndExecuteWorkflow({
      user: req.user!,
      prompt: body.prompt,
      plan: body.plan,
      approvedSensitiveActions: body.approvedSensitiveActions,
      idempotencyKey: body.idempotencyKey,
      ipAddress: req.ip,
    });

    res.status(201).json({ execution });
  } catch (err) {
    next(err);
  }
});

export default router;
