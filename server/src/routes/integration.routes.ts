import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res, next) => {
  try {
    const integrations = await prisma.integration.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ integrations });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requirePermission('integrations:manage'), async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['connected', 'disconnected']),
    });
    const { status } = schema.parse(req.body);
    const updated = await prisma.integration.update({
      where: { id: String(req.params.id) },
      data: {
        status,
        lastSyncAt: status === 'connected' ? new Date() : undefined,
      },
    });
    res.json({ integration: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
