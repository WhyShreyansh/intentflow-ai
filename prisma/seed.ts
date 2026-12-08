import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function daysAgo(days: number, hoursOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hoursOffset);
  return d;
}

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && process.env.FORCE_SEED !== 'true') {
    console.log('Database already seeded. Skipping (set FORCE_SEED=true to re-seed).');
    return;
  }

  console.log('Seeding IntentFlow AI database...');

  // Clean existing data in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.generatedReport.deleteMany();
  await prisma.executionStepLog.deleteMany();
  await prisma.workflowExecution.deleteMany();
  await prisma.workflowStep.deleteMany();
  await prisma.workflow.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.integration.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.user.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.role.deleteMany();

  // 1. Permissions
  const permissionDefs = [
    { code: 'orders:read', name: 'Read Orders', description: 'View order records and statuses' },
    { code: 'orders:write', name: 'Manage Orders', description: 'Create or update order statuses' },
    { code: 'products:read', name: 'Read Products', description: 'View product catalog and inventory' },
    { code: 'products:write', name: 'Manage Products', description: 'Create or update products' },
    { code: 'payments:read', name: 'Read Payments', description: 'View payment transactions and failure reasons' },
    { code: 'customers:read', name: 'Read Customers', description: 'View customer profiles and segments' },
    { code: 'analytics:read', name: 'Read Analytics', description: 'View revenue and performance analytics' },
    { code: 'reports:generate', name: 'Generate Reports', description: 'Generate PDF and structured reports' },
    { code: 'reports:export', name: 'Export Datasets', description: 'Export records to CSV' },
    { code: 'workflows:execute', name: 'Execute Workflows', description: 'Run operational workflows' },
    { code: 'workflows:manage', name: 'Manage Workflows', description: 'Create, edit, and delete workflows' },
    { code: 'audit:read', name: 'Read Audit Logs', description: 'View system-wide audit history' },
    { code: 'integrations:manage', name: 'Manage Integrations', description: 'Configure external integrations' },
    { code: 'users:manage', name: 'Manage Users', description: 'Manage user accounts and roles' },
  ];

  const permissions: Record<string, string> = {};
  for (const p of permissionDefs) {
    const created = await prisma.permission.create({ data: p });
    permissions[p.code] = created.id;
  }

  // 2. Roles
  const roleDefs: Record<string, { description: string; perms: string[] }> = {
    Admin: {
      description: 'Full administrative access to all operations, users, and integrations',
      perms: permissionDefs.map((p) => p.code),
    },
    Manager: {
      description: 'Operational manager: view data, execute workflows, manage orders, generate reports',
      perms: [
        'orders:read', 'orders:write', 'products:read', 'payments:read',
        'customers:read', 'analytics:read', 'reports:generate', 'reports:export',
        'workflows:execute', 'workflows:manage', 'audit:read',
      ],
    },
    Analyst: {
      description: 'Data analyst: read analytics, generate reports, and export permitted datasets',
      perms: [
        'orders:read', 'products:read', 'payments:read', 'customers:read',
        'analytics:read', 'reports:generate', 'reports:export', 'workflows:execute',
      ],
    },
    Viewer: {
      description: 'Read-only access to dashboards and permitted analytics',
      perms: ['orders:read', 'products:read', 'analytics:read', 'customers:read'],
    },
  };

  const roles: Record<string, string> = {};
  for (const [name, cfg] of Object.entries(roleDefs)) {
    const role = await prisma.role.create({
      data: { name, description: cfg.description },
    });
    roles[name] = role.id;

    for (const permCode of cfg.perms) {
      await prisma.rolePermission.create({
        data: { roleId: role.id, permissionId: permissions[permCode] },
      });
    }
  }

  // 3. Users
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const managerHash = await bcrypt.hash('Manager@123', 10);
  const analystHash = await bcrypt.hash('Analyst@123', 10);
  const viewerHash = await bcrypt.hash('Viewer@123', 10);

  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@intentflow.ai',
      name: 'Elena Vance',
      passwordHash: adminHash,
      roleId: roles['Admin'],
    },
  });

  const managerUser = await prisma.user.create({
    data: {
      email: 'manager@intentflow.ai',
      name: 'Marcus Chen',
      passwordHash: managerHash,
      roleId: roles['Manager'],
    },
  });

  const analystUser = await prisma.user.create({
    data: {
      email: 'analyst@intentflow.ai',
      name: 'Aria Patel',
      passwordHash: analystHash,
      roleId: roles['Analyst'],
    },
  });

  await prisma.user.create({
    data: {
      email: 'viewer@intentflow.ai',
      name: 'Liam Brooks',
      passwordHash: viewerHash,
      roleId: roles['Viewer'],
    },
  });

  // 4. Categories (8)
  const categoryList = [
    { name: 'Electronics', slug: 'electronics', description: 'Consumer electronics & smart devices' },
    { name: 'Home & Living', slug: 'home-living', description: 'Modern home decor and essentials' },
    { name: 'Apparel', slug: 'apparel', description: 'Everyday technical and casual wear' },
    { name: 'Fitness & Outdoors', slug: 'fitness-outdoors', description: 'Training gear and outdoor equipment' },
    { name: 'Office & Desk', slug: 'office-desk', description: 'Ergonomic workspace accessories' },
    { name: 'Beauty & Care', slug: 'beauty-care', description: 'Skincare and personal wellness' },
    { name: 'Kitchen & Dining', slug: 'kitchen-dining', description: 'Culinary tools and appliances' },
    { name: 'Accessories', slug: 'accessories', description: 'Travel bags, cases, and carry goods' },
  ];

  const categories = [];
  for (const c of categoryList) {
    categories.push(await prisma.category.create({ data: c }));
  }

  // 5. Products (112 products)
  const adjectives = ['Pro', 'Ultra', 'Minimal', 'Aero', 'Smart', 'Classic', 'Studio', 'Apex', 'Nova', 'Eco', 'Prime', 'Core', 'Flex', 'Pure'];
  const nounsByCat: Record<string, string[]> = {
    'electronics': ['Wireless Earbuds', 'USB-C Hub', '4K Webcam', 'Noise-Canceling Headphones', 'Smart Plug', 'Portable SSD', 'GaN Charger', 'Bluetooth Speaker'],
    'home-living': ['Linen Throw', 'Ceramic Diffuser', 'Smart LED Strip', 'Weighted Blanket', 'Bamboo Organizer', 'Minimalist Lamp', 'Acoustic Panel'],
    'apparel': ['Merino Hoodie', 'Tech Chino', 'Waterproof Shell', 'Performance Tee', 'Travel Jacket', 'Compression Socks', 'Fleece Pullover'],
    'fitness-outdoors': ['Adjustable Dumbbell', 'Yoga Mat', 'Insulated Bottle', 'Resistance Bands', 'Trail Backpack', 'Foam Roller', 'Jump Rope'],
    'office-desk': ['Mechanical Keyboard', 'Ergonomic Mouse', 'Monitor Arm', 'Desk Mat', 'Laptop Stand', 'Task Light', 'Cable Tray'],
    'beauty-care': ['Vitamin C Serum', 'Hydrating Cleanser', 'Mineral Sunscreen', 'Recovery Balm', 'Silk Sleep Mask', 'Botanical Mist'],
    'kitchen-dining': ['Pour-Over Kettle', 'Cast Iron Skillet', 'Espresso Grinder', 'Glass Carafe', 'Chef Knife', 'Vacuum Sealer'],
    'accessories': ['Leather Cardholder', 'Tech Pouch', 'Weekender Duffel', 'Watch Strap', 'Passport Sleeve', 'Magnetic Stand'],
  };

  const products = [];
  let skuCounter = 1001;
  for (const cat of categories) {
    const nouns = nounsByCat[cat.slug] || ['Item'];
    for (let i = 0; i < 14; i++) {
      const adj = adjectives[(skuCounter + i) % adjectives.length];
      const noun = nouns[i % nouns.length];
      const price = Number((randomInt(18, 290) + 0.99).toFixed(2));
      const cost = Number((price * 0.45).toFixed(2));
      const stock = randomInt(4, 180);
      const product = await prisma.product.create({
        data: {
          sku: `IF-${skuCounter++}`,
          name: `${adj} ${noun} ${i >= nouns.length ? 'v2' : ''}`.trim(),
          description: `High-quality ${noun.toLowerCase()} in ${cat.name}`,
          price,
          cost,
          stock,
          status: stock < 12 ? 'low_stock' : 'active',
          categoryId: cat.id,
        },
      });
      products.push(product);
    }
  }

  // 6. Customers (160 customers)
  const firstNames = ['Ava', 'Noah', 'Sophia', 'Ethan', 'Maya', 'Lucas', 'Isabella', 'Mason', 'Olivia', 'Logan', 'Chloe', 'James', 'Zoe', 'Benjamin', 'Nora', 'Elijah'];
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas'];
  const cities = ['New York', 'San Francisco', 'Austin', 'Seattle', 'Chicago', 'Boston', 'Denver', 'Miami', 'Portland', 'Atlanta'];

  const customers = [];
  for (let i = 1; i <= 160; i++) {
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 3) % lastNames.length];
    const isInactive = i <= 35; // 35 customers haven't ordered in 60+ days
    const lastOrder = isInactive ? daysAgo(randomInt(65, 140)) : daysAgo(randomInt(0, 45));
    const customer = await prisma.customer.create({
      data: {
        email: `${fn.toLowerCase()}.${ln.toLowerCase()}.${i}@example.com`,
        name: `${fn} ${ln}`,
        phone: `+1-555-${String(1000 + i).slice(-4)}`,
        city: cities[i % cities.length],
        country: 'US',
        segment: i <= 25 ? 'vip' : isInactive ? 'at_risk' : 'standard',
        totalSpent: 0,
        lastOrderAt: lastOrder,
      },
    });
    customers.push(customer);
  }

  // 7. Orders (320 orders), OrderItems & Payments
  // Reserve the last 5 products to have very low sales this month (0-2 units) so "worst-performing products this month" is crisp and clear
  const regularProducts = products.slice(0, products.length - 5);
  const worstProducts = products.slice(products.length - 5);

  const failureReasons = [
    'insufficient_funds',
    'card_declined',
    'expired_card',
    'fraud_suspected',
    'gateway_timeout',
  ];
  const paymentMethods = ['card', 'paypal', 'bank_transfer', 'wallet'];

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysIntoMonth = Math.max(1, now.getDate());

  for (let i = 1; i <= 320; i++) {
    const isInactiveCustomerOrder = i <= 35;
    const customer = isInactiveCustomerOrder
      ? customers[i - 1]
      : customers[randomInt(35, customers.length - 1)];

    let placedAt: Date;
    let status = 'completed';

    if (isInactiveCustomerOrder) {
      placedAt = daysAgo(randomInt(65, 130));
    } else if (i <= 48) {
      // Failed payments / today's activity
      placedAt = i <= 42 ? daysAgo(0, randomInt(0, 8)) : daysAgo(randomInt(1, 5));
      status = 'cancelled';
    } else if (i <= 65) {
      // Pending orders for > 3 days!
      placedAt = daysAgo(randomInt(4, 14));
      status = 'pending';
    } else if (i <= 190) {
      // Current month completed/processing orders
      const dayOffset = randomInt(0, Math.min(daysIntoMonth - 1, 27));
      placedAt = new Date(startOfMonth.getTime() + dayOffset * 86400000 + randomInt(1, 18) * 3600000);
      if (placedAt > now) placedAt = daysAgo(0, 1);
      status = i % 11 === 0 ? 'processing' : 'completed';
    } else {
      // Previous month & older orders
      placedAt = daysAgo(randomInt(daysIntoMonth + 1, 58));
      status = i % 15 === 0 ? 'cancelled' : 'completed';
    }

    const itemCount = randomInt(1, 3);
    const chosenProducts: typeof products = [];
    for (let k = 0; k < itemCount; k++) {
      // Only rarely include worstProducts in current month
      if (i > 185 && i <= 190 && k === 0) {
        chosenProducts.push(worstProducts[(i - 186) % worstProducts.length]);
      } else {
        chosenProducts.push(randomChoice(regularProducts));
      }
    }

    let totalAmount = 0;
    const itemsData = chosenProducts.map((p) => {
      const qty = worstProducts.some((wp) => wp.id === p.id) ? 1 : randomInt(1, 4);
      const subtotal = Number((p.price * qty).toFixed(2));
      totalAmount += subtotal;
      return {
        productId: p.id,
        quantity: qty,
        unitPrice: p.price,
        subtotal,
      };
    });
    totalAmount = Number(totalAmount.toFixed(2));

    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-${2026000 + i}`,
        customerId: customer.id,
        status,
        totalAmount,
        currency: 'USD',
        placedAt,
        items: { create: itemsData },
      },
    });

    if (status === 'completed') {
      await prisma.customer.update({
        where: { id: customer.id },
        data: { totalSpent: { increment: totalAmount } },
      });
    }

    const isFailedPayment = i > 35 && i <= 48;
    const payStatus = isFailedPayment
      ? 'failed'
      : status === 'pending'
      ? 'pending'
      : status === 'cancelled'
      ? 'failed'
      : 'succeeded';

    await prisma.payment.create({
      data: {
        transactionId: `TXN-${900000 + i}`,
        orderId: order.id,
        amount: totalAmount,
        currency: 'USD',
        method: randomChoice(paymentMethods),
        status: payStatus,
        failureReason: payStatus === 'failed' ? randomChoice(failureReasons) : null,
        processedAt: placedAt,
      },
    });
  }

  // 8. Reusable Workflow Templates
  const wf1 = await prisma.workflow.create({
    data: {
      name: 'Monthly Worst-Performing Products Report',
      description: 'Identify the 5 lowest-performing products this month and generate a PDF report.',
      intent: 'product_performance_analysis',
      domain: 'ecommerce',
      isTemplate: true,
      createdById: adminUser.id,
      steps: {
        create: [
          { stepOrder: 1, action: 'get_date_range', label: 'Resolve Current Month', parameters: { period: 'current_month' } },
          { stepOrder: 2, action: 'fetch_sales', label: 'Fetch Product Sales', parameters: { groupBy: 'product' }, dependsOnStep: 1 },
          { stepOrder: 3, action: 'sort_records', label: 'Sort Ascending by Units Sold', parameters: { field: 'unitsSold', order: 'asc' }, dependsOnStep: 2 },
          { stepOrder: 4, action: 'get_top_records', label: 'Select Bottom 5 Products', parameters: { limit: 5 }, dependsOnStep: 3 },
          { stepOrder: 5, action: 'generate_report', label: 'Generate PDF Report', parameters: { format: 'pdf', title: 'Monthly Worst-Performing Products' }, dependsOnStep: 4 },
        ],
      },
    },
  });

  const wf2 = await prisma.workflow.create({
    data: {
      name: 'Daily Failed Payments Audit',
      description: 'Inspect all failed payments from today and group by failure reason.',
      intent: 'failed_payments_analysis',
      domain: 'ecommerce',
      isTemplate: true,
      createdById: managerUser.id,
      steps: {
        create: [
          { stepOrder: 1, action: 'get_date_range', label: 'Resolve Today Date Range', parameters: { period: 'today' } },
          { stepOrder: 2, action: 'fetch_failed_payments', label: 'Fetch Failed Payments', parameters: {}, dependsOnStep: 1 },
        ],
      },
    },
  });

  const wf3 = await prisma.workflow.create({
    data: {
      name: 'Stale Pending Orders Monitor',
      description: 'Find orders pending for more than 3 days for fulfillment escalation.',
      intent: 'pending_orders_analysis',
      domain: 'ecommerce',
      isTemplate: true,
      createdById: analystUser.id,
      steps: {
        create: [
          { stepOrder: 1, action: 'find_pending_orders', label: 'Find Orders Pending > 3 Days', parameters: { minDaysPending: 3 } },
        ],
      },
    },
  });

  // 9. Historical Workflow Executions & Audit Logs
  const exec1 = await prisma.workflowExecution.create({
    data: {
      workflowId: wf1.id,
      userId: adminUser.id,
      originalPrompt: 'Find the five worst-performing products this month and generate a report.',
      interpretedIntent: 'product_performance_analysis',
      aiExplanation: 'Resolved current month date range, aggregated product sales, sorted ascending by units sold, selected bottom 5, and generated report.',
      status: 'completed',
      currentStep: 5,
      totalSteps: 5,
      progress: 100,
      estimatedDurationMs: 1200,
      durationMs: 842,
      resultSummary: 'Identified 5 lowest-performing products for the current month.',
      startedAt: daysAgo(1, 4),
      completedAt: daysAgo(1, 4),
    },
  });

  await prisma.workflowExecution.create({
    data: {
      workflowId: wf2.id,
      userId: managerUser.id,
      originalPrompt: 'Show all failed payments from today and identify their failure reasons.',
      interpretedIntent: 'failed_payments_analysis',
      aiExplanation: 'Queried today\'s payment transactions filtered by failed status and categorized failure reasons.',
      status: 'completed',
      currentStep: 2,
      totalSteps: 2,
      progress: 100,
      estimatedDurationMs: 600,
      durationMs: 415,
      resultSummary: 'Found failed payment transactions for today across card and wallet methods.',
      startedAt: daysAgo(0, 3),
      completedAt: daysAgo(0, 3),
    },
  });

  await prisma.workflowExecution.create({
    data: {
      workflowId: wf3.id,
      userId: analystUser.id,
      originalPrompt: 'Find orders that have been pending for more than three days.',
      interpretedIntent: 'pending_orders_analysis',
      aiExplanation: 'Filtered orders in pending status placed more than 3 days ago.',
      status: 'completed',
      currentStep: 1,
      totalSteps: 1,
      progress: 100,
      estimatedDurationMs: 500,
      durationMs: 289,
      resultSummary: 'Located 17 orders pending longer than 3 days.',
      startedAt: daysAgo(2, 1),
      completedAt: daysAgo(2, 1),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      executionId: exec1.id,
      originalPrompt: 'Find the five worst-performing products this month and generate a report.',
      interpretedIntent: 'product_performance_analysis',
      action: 'workflow_execution',
      permissionDecision: 'allowed',
      status: 'success',
      details: { durationMs: 842, stepsCompleted: 5 },
    },
  });

  // 10. Integrations
  await prisma.integration.createMany({
    data: [
      {
        name: 'PostgreSQL Operational Store',
        provider: 'postgres_local',
        category: 'database',
        status: 'connected',
        description: 'Primary transactional e-commerce database for orders, products, customers, and payments.',
        lastSyncAt: new Date(),
      },
      {
        name: 'Stripe Payments Gateway',
        provider: 'stripe',
        category: 'payments',
        status: 'connected',
        description: 'Real-time payment failure telemetry and transaction reconciliation.',
        lastSyncAt: daysAgo(0, 1),
      },
      {
        name: 'Shopify Storefront Sync',
        provider: 'shopify',
        category: 'ecommerce',
        status: 'connected',
        description: 'Product catalog, inventory levels, and order webhook ingestion.',
        lastSyncAt: daysAgo(0, 2),
      },
      {
        name: 'Slack Ops Notifications',
        provider: 'slack',
        category: 'notifications',
        status: 'connected',
        description: 'Automated alerts for failed executions and approval-gated actions.',
        lastSyncAt: daysAgo(1),
      },
      {
        name: 'SendGrid Report Delivery',
        provider: 'sendgrid',
        category: 'notifications',
        status: 'disconnected',
        description: 'Scheduled PDF/CSV report distribution to executive stakeholders.',
      },
    ],
  });

  console.log('Seed completed successfully!');
  console.log('Demo Credentials:');
  console.log('  Admin:   admin@intentflow.ai   / Admin@123');
  console.log('  Manager: manager@intentflow.ai / Manager@123');
  console.log('  Analyst: analyst@intentflow.ai / Analyst@123');
  console.log('  Viewer:  viewer@intentflow.ai  / Viewer@123');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
