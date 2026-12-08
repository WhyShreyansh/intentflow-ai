import fs from 'fs';
import { Router } from 'express';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const isAdminOrManager = ['Admin', 'Manager'].includes(req.user!.role);
    const reports = await prisma.generatedReport.findMany({
      where: isAdminOrManager ? undefined : { createdById: req.user!.id },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', requirePermission('analytics:read'), async (req, res, next) => {
  try {
    const report = await prisma.generatedReport.findUnique({ where: { id: String(req.params.id) } });
    if (!report) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    if (!fs.existsSync(report.filePath)) {
      res.status(404).json({ error: 'Report file not found on disk' });
      return;
    }

    res.setHeader(
      'Content-Type',
      report.format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${report.fileName}"`);
    fs.createReadStream(report.filePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;
