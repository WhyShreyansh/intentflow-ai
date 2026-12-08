import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/roles', async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        userCount: r._count.users,
        permissions: r.permissions.map((rp) => rp.permission.code),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', requirePermission('users:manage'), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      include: { role: true },
      orderBy: { createdAt: 'asc' },
    });
    res.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        isActive: u.isActive,
        roleId: u.roleId,
        roleName: u.role.name,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', requirePermission('users:manage'), async (req, res, next) => {
  try {
    const schema = z.object({
      roleId: z.string().optional(),
      isActive: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: String(req.params.id) },
      data,
      include: { role: true },
    });
    res.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        isActive: updated.isActive,
        roleId: updated.roleId,
        roleName: updated.role.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
