import { Router } from 'express';
import { prisma } from '../database/prisma';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', async (_req, res, next) => {
  try {
    const [
      totalExecutions,
      successfulExecutions,
      failedExecutions,
      totalActionsPerformed,
      executions,
      recentExecutions,
    ] = await Promise.all([
      prisma.workflowExecution.count(),
      prisma.workflowExecution.count({ where: { status: 'completed' } }),
      prisma.workflowExecution.count({ where: { status: 'failed' } }),
      prisma.executionStepLog.count({ where: { status: 'completed' } }),
      prisma.workflowExecution.findMany({
        select: {
          status: true,
          durationMs: true,
          interpretedIntent: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.workflowExecution.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          workflow: { select: { id: true, name: true, intent: true } },
        },
      }),
    ]);

    const durations = executions.filter((e) => e.durationMs !== null).map((e) => e.durationMs as number);
    const avgDurationMs = durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

    // Estimate 4.5 minutes saved per automated workflow execution
    const timeSavedMinutes = Math.round(successfulExecutions * 4.5);

    // Group executions by day for chart
    const byDayMap: Record<string, { date: string; completed: number; failed: number; total: number }> = {};
    for (const ex of executions) {
      const day = ex.createdAt.toISOString().slice(0, 10);
      if (!byDayMap[day]) byDayMap[day] = { date: day, completed: 0, failed: 0, total: 0 };
      byDayMap[day].total++;
      if (ex.status === 'completed') byDayMap[day].completed++;
      if (ex.status === 'failed') byDayMap[day].failed++;
    }

    // Most frequently used workflows
    const intentCounts: Record<string, number> = {};
    for (const ex of executions) {
      intentCounts[ex.interpretedIntent] = (intentCounts[ex.interpretedIntent] || 0) + 1;
    }
    const topWorkflows = Object.entries(intentCounts)
      .map(([intent, count]) => ({
        name: intent.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        intent,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    res.json({
      kpis: {
        totalExecutions,
        successfulExecutions,
        failedExecutions,
        timeSavedMinutes,
        totalActionsPerformed,
        avgDurationMs,
        successRate: totalExecutions > 0 ? Math.round((successfulExecutions / totalExecutions) * 100) : 100,
      },
      charts: {
        executionsOverTime: Object.values(byDayMap),
        statusBreakdown: [
          { name: 'Completed', value: successfulExecutions },
          { name: 'Failed', value: failedExecutions },
          { name: 'Other', value: Math.max(0, totalExecutions - successfulExecutions - failedExecutions) },
        ],
        topWorkflows,
      },
      recentExecutions: recentExecutions.map((ex) => ({
        id: ex.id,
        workflowName: ex.workflow.name,
        intent: ex.interpretedIntent,
        initiatedBy: ex.user.name,
        status: ex.status,
        durationMs: ex.durationMs,
        createdAt: ex.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
