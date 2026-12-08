import { Router } from 'express';
import { prisma } from '../database/prisma';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/overview', requirePermission('analytics:read'), async (_req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

    const [orders, payments, products] = await Promise.all([
      prisma.order.findMany({
        where: { placedAt: { gte: thirtyDaysAgo } },
        select: { status: true, totalAmount: true, placedAt: true },
        orderBy: { placedAt: 'asc' },
      }),
      prisma.payment.findMany({
        select: { status: true, failureReason: true, amount: true },
      }),
      prisma.product.findMany({
        include: {
          category: true,
          orderItems: {
            where: {
              order: {
                status: { in: ['completed', 'processing'] },
                placedAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) },
              },
            },
          },
        },
      }),
    ]);

    // Revenue by day
    const revenueByDay: Record<string, { date: string; revenue: number; orders: number }> = {};
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const day = o.placedAt.toISOString().slice(0, 10);
      if (!revenueByDay[day]) revenueByDay[day] = { date: day, revenue: 0, orders: 0 };
      revenueByDay[day].revenue = Number((revenueByDay[day].revenue + o.totalAmount).toFixed(2));
      revenueByDay[day].orders += 1;
    }

    // Order status distribution
    const orderStatuses: Record<string, number> = {};
    for (const o of orders) {
      orderStatuses[o.status] = (orderStatuses[o.status] || 0) + 1;
    }

    // Payment failure breakdown
    const failureReasons: Record<string, number> = {};
    for (const p of payments) {
      if (p.status === 'failed' && p.failureReason) {
        failureReasons[p.failureReason] = (failureReasons[p.failureReason] || 0) + 1;
      }
    }

    // Product performance this month
    const productPerf = products.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category.name,
      unitsSold: p.orderItems.reduce((s, item) => s + item.quantity, 0),
      revenue: Number(p.orderItems.reduce((s, item) => s + item.subtotal, 0).toFixed(2)),
      stock: p.stock,
    }));

    const topProducts = [...productPerf].sort((a, b) => b.revenue - a.revenue).slice(0, 8);
    const worstProducts = [...productPerf].sort((a, b) => a.unitsSold - b.unitsSold).slice(0, 5);

    res.json({
      revenueTimeline: Object.values(revenueByDay),
      orderStatusDistribution: Object.entries(orderStatuses).map(([name, value]) => ({ name, value })),
      paymentFailures: Object.entries(failureReasons).map(([reason, count]) => ({ reason, count })),
      topProducts,
      worstProducts,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
