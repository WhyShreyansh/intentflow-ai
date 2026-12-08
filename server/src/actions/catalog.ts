import { z } from 'zod';
import { prisma } from '../database/prisma';
import { generateAndSaveReport } from '../services/reportService';
import { AppError } from '../middleware/errorHandler';
import { AllowlistedActionName } from '../ai/schemas';

export interface ExecutionContext {
  userId: string;
  executionId: string;
  dateRange?: { start: Date; end: Date; label: string };
  records: Record<string, unknown>[];
  summary: Record<string, unknown>;
  report?: {
    id: string;
    title: string;
    format: string;
    fileName: string;
    recordCount: number;
  };
}

export interface ActionDefinition<TInput = Record<string, unknown>> {
  id: AllowlistedActionName;
  name: string;
  description: string;
  requiredPermissions: string[];
  isIdempotent: boolean;
  isSensitive: boolean;
  inputSchema: z.ZodType<TInput>;
  handler: (input: TInput, ctx: ExecutionContext) => Promise<{
    records?: Record<string, unknown>[];
    summary?: Record<string, unknown>;
    meta?: Record<string, unknown>;
  }>;
}

function resolveDateRange(period: string): { start: Date; end: Date; label: string } {
  const now = new Date();
  if (period === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { start, end, label: 'Today' };
  }
  if (period === 'previous_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { start, end, label: 'Previous Month' };
  }
  if (period === 'last_7_days') {
    const start = new Date(now.getTime() - 7 * 86400000);
    return { start, end: now, label: 'Last 7 Days' };
  }
  if (period === 'last_30_days') {
    const start = new Date(now.getTime() - 30 * 86400000);
    return { start, end: now, label: 'Last 30 Days' };
  }
  // default: current_month
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  return { start, end: now, label: 'Current Month' };
}

export const ACTION_CATALOG: Record<AllowlistedActionName, ActionDefinition<any>> = {
  get_date_range: {
    id: 'get_date_range',
    name: 'Get Date Range',
    description: 'Resolves a human-readable period into exact start and end timestamps.',
    requiredPermissions: ['analytics:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      period: z.enum(['today', 'current_month', 'previous_month', 'last_7_days', 'last_30_days']).default('current_month'),
    }),
    handler: async (input, ctx) => {
      const range = resolveDateRange(input.period);
      ctx.dateRange = range;
      return {
        summary: { period: range.label, startDate: range.start.toISOString(), endDate: range.end.toISOString() },
        meta: { range },
      };
    },
  },

  fetch_products: {
    id: 'fetch_products',
    name: 'Fetch Products',
    description: 'Retrieves products and stock levels from PostgreSQL.',
    requiredPermissions: ['products:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      status: z.enum(['active', 'low_stock', 'discontinued', 'all']).default('all'),
      limit: z.number().int().positive().max(500).default(150),
    }),
    handler: async (input, ctx) => {
      const products = await prisma.product.findMany({
        where: input.status === 'all' ? undefined : { status: input.status },
        include: { category: true },
        take: input.limit,
        orderBy: { name: 'asc' },
      });
      const records = products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category.name,
        price: p.price,
        stock: p.stock,
        status: p.status,
      }));
      ctx.records = records;
      return { records, summary: { totalProducts: records.length } };
    },
  },

  fetch_orders: {
    id: 'fetch_orders',
    name: 'Fetch Orders',
    description: 'Fetches orders with customer details within optional date range.',
    requiredPermissions: ['orders:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      status: z.enum(['pending', 'processing', 'completed', 'cancelled', 'refunded', 'all']).default('all'),
      limit: z.number().int().positive().max(500).default(200),
    }),
    handler: async (input, ctx) => {
      const orders = await prisma.order.findMany({
        where: {
          ...(input.status !== 'all' ? { status: input.status } : {}),
          ...(ctx.dateRange ? { placedAt: { gte: ctx.dateRange.start, lte: ctx.dateRange.end } } : {}),
        },
        include: { customer: true },
        orderBy: { placedAt: 'desc' },
        take: input.limit,
      });
      const records = orders.map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customer.name,
        customerEmail: o.customer.email,
        totalAmount: o.totalAmount,
        status: o.status,
        placedAt: o.placedAt.toISOString(),
      }));
      ctx.records = records;
      return { records, summary: { totalOrders: records.length } };
    },
  },

  fetch_sales: {
    id: 'fetch_sales',
    name: 'Fetch Product Sales',
    description: 'Aggregates units sold and revenue per product from PostgreSQL.',
    requiredPermissions: ['analytics:read', 'products:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      groupBy: z.enum(['product', 'category']).default('product'),
    }),
    handler: async (_input, ctx) => {
      const range = ctx.dateRange || resolveDateRange('current_month');
      const products = await prisma.product.findMany({
        include: {
          category: true,
          orderItems: {
            where: {
              order: {
                status: { in: ['completed', 'processing'] },
                placedAt: { gte: range.start, lte: range.end },
              },
            },
          },
        },
      });

      const records = products.map((p) => {
        const unitsSold = p.orderItems.reduce((acc, item) => acc + item.quantity, 0);
        const revenue = Number(p.orderItems.reduce((acc, item) => acc + item.subtotal, 0).toFixed(2));
        return {
          sku: p.sku,
          productName: p.name,
          category: p.category.name,
          price: p.price,
          unitsSold,
          revenue,
          stock: p.stock,
        };
      });

      ctx.records = records;
      const totalUnits = records.reduce((s, r) => s + r.unitsSold, 0);
      const totalRevenue = Number(records.reduce((s, r) => s + r.revenue, 0).toFixed(2));
      return {
        records,
        summary: {
          period: range.label,
          productsAnalyzed: records.length,
          totalUnitsSold: totalUnits,
          totalRevenue,
        },
      };
    },
  },

  identify_low_performing_products: {
    id: 'identify_low_performing_products',
    name: 'Identify Low-Performing Products',
    description: 'Finds products with the lowest units sold and revenue in the active period.',
    requiredPermissions: ['analytics:read', 'products:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      limit: z.number().int().positive().max(50).default(5),
    }),
    handler: async (input, ctx) => {
      await ACTION_CATALOG.fetch_sales.handler({ groupBy: 'product' }, ctx);
      const sorted = [...ctx.records].sort((a, b) => Number(a.unitsSold) - Number(b.unitsSold));
      const top = sorted.slice(0, input.limit);
      ctx.records = top;
      return {
        records: top,
        summary: { ...ctx.summary, selectedCount: top.length },
      };
    },
  },

  fetch_failed_payments: {
    id: 'fetch_failed_payments',
    name: 'Fetch Failed Payments',
    description: 'Queries failed payment transactions and groups failure reasons.',
    requiredPermissions: ['payments:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      includeReasons: z.boolean().default(true),
    }),
    handler: async (_input, ctx) => {
      const range = ctx.dateRange || resolveDateRange('today');
      const payments = await prisma.payment.findMany({
        where: {
          status: 'failed',
          processedAt: { gte: range.start, lte: range.end },
        },
        include: {
          order: { include: { customer: true } },
        },
        orderBy: { processedAt: 'desc' },
      });

      const reasonBreakdown: Record<string, number> = {};
      const records = payments.map((p) => {
        const reason = p.failureReason || 'unknown_error';
        reasonBreakdown[reason] = (reasonBreakdown[reason] || 0) + 1;
        return {
          transactionId: p.transactionId,
          orderNumber: p.order.orderNumber,
          customer: p.order.customer.name,
          amount: p.amount,
          method: p.method,
          failureReason: reason,
          status: p.status,
          processedAt: p.processedAt.toISOString(),
        };
      });

      const failedAmount = Number(records.reduce((s, r) => s + r.amount, 0).toFixed(2));
      ctx.records = records;
      return {
        records,
        summary: {
          period: range.label,
          failedCount: records.length,
          totalFailedAmount: failedAmount,
          topFailureReason: Object.entries(reasonBreakdown).sort((a, b) => b[1] - a[1])[0]?.[0] || 'none',
          reasonBreakdown,
        },
      };
    },
  },

  find_pending_orders: {
    id: 'find_pending_orders',
    name: 'Find Pending Orders',
    description: 'Finds orders that have remained in pending status longer than a threshold.',
    requiredPermissions: ['orders:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      minDaysPending: z.number().int().nonnegative().default(3),
    }),
    handler: async (input, ctx) => {
      const cutoff = new Date(Date.now() - input.minDaysPending * 86400000);
      const orders = await prisma.order.findMany({
        where: {
          status: 'pending',
          placedAt: { lt: cutoff },
        },
        include: { customer: true },
        orderBy: { placedAt: 'asc' },
      });

      const nowMs = Date.now();
      const records = orders.map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customer.name,
        customerEmail: o.customer.email,
        totalAmount: o.totalAmount,
        status: o.status,
        daysPending: Math.floor((nowMs - o.placedAt.getTime()) / 86400000),
        placedAt: o.placedAt.toISOString(),
      }));

      const atRiskRevenue = Number(records.reduce((s, r) => s + r.totalAmount, 0).toFixed(2));
      ctx.records = records;
      return {
        records,
        summary: {
          minDaysPending: input.minDaysPending,
          pendingOrderCount: records.length,
          atRiskRevenue,
        },
      };
    },
  },

  find_inactive_customers: {
    id: 'find_inactive_customers',
    name: 'Find Inactive Customers',
    description: 'Identifies customers who have not placed an order within N days.',
    requiredPermissions: ['customers:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      inactiveDays: z.number().int().positive().default(60),
    }),
    handler: async (input, ctx) => {
      const cutoff = new Date(Date.now() - input.inactiveDays * 86400000);
      const customers = await prisma.customer.findMany({
        where: {
          OR: [{ lastOrderAt: { lt: cutoff } }, { lastOrderAt: null }],
        },
        orderBy: { lastOrderAt: 'asc' },
      });

      const nowMs = Date.now();
      const records = customers.map((c) => ({
        name: c.name,
        email: c.email,
        city: c.city || 'N/A',
        segment: c.segment,
        totalSpent: Number(c.totalSpent.toFixed(2)),
        daysSinceLastOrder: c.lastOrderAt ? Math.floor((nowMs - c.lastOrderAt.getTime()) / 86400000) : 999,
        lastOrderAt: c.lastOrderAt ? c.lastOrderAt.toISOString().slice(0, 10) : 'Never',
      }));

      ctx.records = records;
      return {
        records,
        summary: {
          inactiveThresholdDays: input.inactiveDays,
          inactiveCustomerCount: records.length,
        },
      };
    },
  },

  filter_records: {
    id: 'filter_records',
    name: 'Filter Records',
    description: 'Filters the current working dataset in memory using a validated predicate.',
    requiredPermissions: ['analytics:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      field: z.string().min(1),
      operator: z.enum(['eq', 'gt', 'lt', 'contains']).default('eq'),
      value: z.unknown(),
    }),
    handler: async (input, ctx) => {
      const filtered = ctx.records.filter((row) => {
        const val = row[input.field];
        if (input.operator === 'eq') return val === input.value;
        if (input.operator === 'gt') return Number(val) > Number(input.value);
        if (input.operator === 'lt') return Number(val) < Number(input.value);
        if (input.operator === 'contains') return String(val ?? '').toLowerCase().includes(String(input.value ?? '').toLowerCase());
        return true;
      });
      ctx.records = filtered;
      return { records: filtered, summary: { filteredCount: filtered.length } };
    },
  },

  sort_records: {
    id: 'sort_records',
    name: 'Sort Records',
    description: 'Sorts the current dataset by a specified field ascending or descending.',
    requiredPermissions: ['analytics:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      field: z.string().min(1).default('unitsSold'),
      order: z.enum(['asc', 'desc']).default('asc'),
    }),
    handler: async (input, ctx) => {
      const sorted = [...ctx.records].sort((a, b) => {
        const av = a[input.field];
        const bv = b[input.field];
        if (typeof av === 'number' && typeof bv === 'number') {
          return input.order === 'asc' ? av - bv : bv - av;
        }
        return input.order === 'asc'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
      ctx.records = sorted;
      return { records: sorted, summary: { sortedBy: input.field, order: input.order } };
    },
  },

  get_top_records: {
    id: 'get_top_records',
    name: 'Select Top/Bottom Records',
    description: 'Slices the first N records from the current dataset.',
    requiredPermissions: ['analytics:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      limit: z.number().int().positive().max(200).default(5),
    }),
    handler: async (input, ctx) => {
      const sliced = ctx.records.slice(0, input.limit);
      ctx.records = sliced;
      return { records: sliced, summary: { selectedRecords: sliced.length } };
    },
  },

  calculate_revenue: {
    id: 'calculate_revenue',
    name: 'Calculate Revenue',
    description: 'Computes total revenue, order count, and average order value for the selected period.',
    requiredPermissions: ['analytics:read'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      period: z.enum(['today', 'current_month', 'previous_month', 'last_7_days', 'last_30_days']).default('previous_month'),
    }),
    handler: async (input, ctx) => {
      const range = ctx.dateRange || resolveDateRange(input.period);
      const orders = await prisma.order.findMany({
        where: {
          status: { in: ['completed', 'processing'] },
          placedAt: { gte: range.start, lte: range.end },
        },
        include: { customer: true },
        orderBy: { placedAt: 'desc' },
      });

      const totalRevenue = Number(orders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2));
      const orderCount = orders.length;
      const averageOrderValue = orderCount > 0 ? Number((totalRevenue / orderCount).toFixed(2)) : 0;

      const records = orders.map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customer.name,
        amount: o.totalAmount,
        status: o.status,
        placedAt: o.placedAt.toISOString().slice(0, 10),
      }));

      ctx.records = records;
      return {
        records,
        summary: {
          period: range.label,
          totalRevenue,
          completedOrders: orderCount,
          averageOrderValue,
        },
      };
    },
  },

  generate_report: {
    id: 'generate_report',
    name: 'Generate Report',
    description: 'Creates a verified PDF or CSV report from actual execution query results.',
    requiredPermissions: ['reports:generate'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      format: z.enum(['pdf', 'csv']).default('pdf'),
      title: z.string().default('IntentFlow Operational Report'),
      reportType: z.string().default('custom'),
    }),
    handler: async (input, ctx) => {
      const report = await generateAndSaveReport({
        title: input.title,
        reportType: input.reportType,
        format: input.format,
        records: ctx.records,
        summary: ctx.summary,
        userId: ctx.userId,
        executionId: ctx.executionId,
      });

      ctx.report = {
        id: report.id,
        title: report.title,
        format: report.format,
        fileName: report.fileName,
        recordCount: report.recordCount,
      };

      return {
        summary: {
          reportId: report.id,
          reportTitle: report.title,
          reportFormat: report.format.toUpperCase(),
          reportFileName: report.fileName,
        },
      };
    },
  },

  export_csv: {
    id: 'export_csv',
    name: 'Export CSV',
    description: 'Exports the current dataset as a downloadable CSV file.',
    requiredPermissions: ['reports:export'],
    isIdempotent: true,
    isSensitive: false,
    inputSchema: z.object({
      title: z.string().default('IntentFlow CSV Export'),
    }),
    handler: async (input, ctx) => {
      return ACTION_CATALOG.generate_report.handler(
        { format: 'csv', title: input.title, reportType: 'csv_export' },
        ctx
      );
    },
  },

  create_order: {
    id: 'create_order',
    name: 'Create Order',
    description: 'Creates a new order for a customer and product SKU (requires approval).',
    requiredPermissions: ['orders:write'],
    isIdempotent: false,
    isSensitive: true,
    inputSchema: z.object({
      customerEmail: z.string().email(),
      sku: z.string().min(1),
      quantity: z.number().int().positive().max(100),
    }),
    handler: async (input, ctx) => {
      const customer = await prisma.customer.findUnique({ where: { email: input.customerEmail } });
      if (!customer) throw new AppError(`Customer ${input.customerEmail} not found`, 404);
      const product = await prisma.product.findUnique({ where: { sku: input.sku } });
      if (!product) throw new AppError(`Product ${input.sku} not found`, 404);

      const totalAmount = Number((product.price * input.quantity).toFixed(2));
      const orderNumber = `ORD-${Date.now().toString().slice(-7)}`;

      const order = await prisma.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          status: 'pending',
          totalAmount,
          items: {
            create: {
              productId: product.id,
              quantity: input.quantity,
              unitPrice: product.price,
              subtotal: totalAmount,
            },
          },
        },
      });

      const record = {
        orderNumber: order.orderNumber,
        customer: customer.name,
        sku: product.sku,
        quantity: input.quantity,
        totalAmount,
        status: order.status,
      };
      ctx.records = [record];
      return { records: [record], summary: { createdOrder: orderNumber, totalAmount } };
    },
  },

  update_order_status: {
    id: 'update_order_status',
    name: 'Update Order Status',
    description: 'Updates the operational status of an existing order (requires approval).',
    requiredPermissions: ['orders:write'],
    isIdempotent: false,
    isSensitive: true,
    inputSchema: z.object({
      orderNumber: z.string().min(1),
      status: z.enum(['pending', 'processing', 'completed', 'cancelled', 'refunded']),
    }),
    handler: async (input, ctx) => {
      const existing = await prisma.order.findUnique({
        where: { orderNumber: input.orderNumber },
        include: { customer: true },
      });
      if (!existing) throw new AppError(`Order ${input.orderNumber} not found`, 404);

      const updated = await prisma.order.update({
        where: { id: existing.id },
        data: { status: input.status },
      });

      const record = {
        orderNumber: updated.orderNumber,
        customer: existing.customer.name,
        previousStatus: existing.status,
        newStatus: updated.status,
        totalAmount: updated.totalAmount,
      };
      ctx.records = [record];
      return {
        records: [record],
        summary: {
          orderNumber: updated.orderNumber,
          previousStatus: existing.status,
          newStatus: updated.status,
        },
      };
    },
  },
};
