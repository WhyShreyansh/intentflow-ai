import { Router } from 'express';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { executionEvents } from '../workflow/events';
import {
  approveAndResumeExecution,
  requestExecutionCancellation,
  retryFailedExecution,
} from '../workflow/executor';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const isAdminOrManager = ['Admin', 'Manager'].includes(req.user!.role);

    const executions = await prisma.workflowExecution.findMany({
      where: {
        ...(status && status !== 'all' ? { status } : {}),
        ...(!isAdminOrManager ? { userId: req.user!.id } : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        workflow: { select: { id: true, name: true, intent: true } },
        stepLogs: { orderBy: { stepOrder: 'asc' } },
        reports: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({ executions });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const execution = await prisma.workflowExecution.findUnique({
      where: { id: String(req.params.id) },
      include: {
        user: { select: { id: true, name: true, email: true } },
        workflow: { include: { steps: { orderBy: { stepOrder: 'asc' } } } },
        stepLogs: { orderBy: { stepOrder: 'asc' } },
        reports: true,
      },
    });
    if (!execution) {
      res.status(404).json({ error: 'Execution not found' });
      return;
    }
    res.json({ execution });
  } catch (err) {
    next(err);
  }
});

// Server-Sent Events (SSE) for real-time execution updates
router.get('/:id/stream', (req, res) => {
  const { id } = req.params;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const onUpdate = (event: unknown) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  executionEvents.on(`execution:${id}`, onUpdate);

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    executionEvents.off(`execution:${id}`, onUpdate);
  });
});

router.post('/:id/approve', requirePermission('workflows:execute'), async (req, res, next) => {
  try {
    const execution = await approveAndResumeExecution(String(req.params.id), req.user!, req.ip);
    res.json({ execution });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/retry', requirePermission('workflows:execute'), async (req, res, next) => {
  try {
    const execution = await retryFailedExecution(String(req.params.id), req.user!, req.ip);
    res.json({ execution });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requirePermission('workflows:execute'), async (req, res, next) => {
  try {
    const execId = String(req.params.id);
    requestExecutionCancellation(execId);
    const updated = await prisma.workflowExecution.update({
      where: { id: execId },
      data: { status: 'cancelled', completedAt: new Date() },
    });
    res.json({ execution: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
