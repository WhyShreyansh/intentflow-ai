import { Router } from 'express';
import { prisma } from '../database/prisma';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { userId, action, status, from, to, search } = req.query as Record<string, string | undefined>;
    const canViewAll = req.user!.permissions.includes('audit:read');

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(!canViewAll ? { userId: req.user!.id } : userId && userId !== 'all' ? { userId } : {}),
        ...(action && action !== 'all' ? { action } : {}),
        ...(status && status !== 'all' ? { status } : {}),
        ...(from || to
          ? {
              createdAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
        ...(search
          ? {
              OR: [
                { originalPrompt: { contains: search, mode: 'insensitive' } },
                { interpretedIntent: { contains: search, mode: 'insensitive' } },
                { action: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
