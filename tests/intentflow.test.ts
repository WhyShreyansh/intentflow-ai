import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import { createApp } from '../server/src/app';
import { prisma } from '../server/src/database/prisma';
import { analyzeUserIntent } from '../server/src/ai/intentEngine';
import { ACTION_CATALOG } from '../server/src/actions/catalog';

const app = createApp();

let adminToken = '';
let viewerToken = '';

describe('IntentFlow AI — End-to-End & Security Test Suite', () => {
  beforeAll(async () => {
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@intentflow.ai', password: 'Admin@123' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    const viewerRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'viewer@intentflow.ai', password: 'Viewer@123' });
    expect(viewerRes.status).toBe(200);
    viewerToken = viewerRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects invalid credentials and unauthenticated requests', async () => {
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@intentflow.ai', password: 'WrongPassword' });
    expect(badLogin.status).toBe(401);

    const noAuth = await request(app).get('/api/dashboard');
    expect(noAuth.status).toBe(401);
  });

  it('enforces backend RBAC: Viewer cannot execute workflows or manage users', async () => {
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(usersRes.status).toBe(403);

    const planRes = await request(app)
      .post('/api/intent/plan')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ prompt: 'Find the five worst-performing products this month and generate a PDF report.' });
    expect(planRes.status).toBe(200);
    expect(planRes.body.allPermitted).toBe(false);

    const execRes = await request(app)
      .post('/api/intent/execute')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        prompt: 'Find the five worst-performing products this month and generate a PDF report.',
        plan: planRes.body.plan,
      });
    expect(execRes.status).toBe(403);
  });

  it('returns clarification for ambiguous natural language instructions', async () => {
    const result = await analyzeUserIntent('hi');
    expect(result.plan.status).toBe('needs_clarification');
    expect(result.plan.clarificationQuestion).toBeTruthy();
    expect(result.plan.steps).toHaveLength(0);
  });

  it('validates action input parameters via Zod', () => {
    expect(() =>
      ACTION_CATALOG.create_order.inputSchema.parse({ customerEmail: 'not-an-email', sku: '', quantity: -5 })
    ).toThrow();
  });

  it('completes full sample user journey: 5 worst-performing products + PDF report + audit log', async () => {
    const prompt = 'Find the five worst-performing products this month and generate a PDF report.';

    // 1. Plan
    const planRes = await request(app)
      .post('/api/intent/plan')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ prompt });

    expect(planRes.status).toBe(200);
    expect(planRes.body.plan.intent).toBe('product_performance_analysis');
    expect(planRes.body.plan.steps.length).toBeGreaterThanOrEqual(5);
    expect(planRes.body.diagram.nodes.length).toBe(planRes.body.plan.steps.length);
    expect(planRes.body.allPermitted).toBe(true);

    // 2. Execute
    const execRes = await request(app)
      .post('/api/intent/execute')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        prompt,
        plan: planRes.body.plan,
        idempotencyKey: `test-journey-${Date.now()}`,
      });

    expect(execRes.status).toBe(201);
    const execution = execRes.body.execution;
    expect(execution.status).toBe('completed');
    expect(execution.progress).toBe(100);
    expect(execution.resultData.records).toHaveLength(5);
    expect(execution.reports).toHaveLength(1);

    const report = execution.reports[0];
    expect(report.format).toBe('pdf');
    expect(fs.existsSync(report.filePath)).toBe(true);

    // 3. Download PDF report
    const downloadRes = await request(app)
      .get(`/api/reports/${report.id}/download`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('application/pdf');

    // 4. Verify Audit Log recorded
    const auditRes = await request(app)
      .get('/api/audit?action=workflow_execution')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.logs.some((l: any) => l.executionId === execution.id)).toBe(true);
  });

  it('executes failed payments, pending orders, revenue, and inactive customer intents', async () => {
    const prompts = [
      'Show all failed payments from today and identify their failure reasons.',
      'Find orders that have been pending for more than three days.',
      'Calculate total revenue for the previous month.',
      'Find customers who have not placed an order in the last 60 days.',
    ];

    for (const p of prompts) {
      const planRes = await request(app)
        .post('/api/intent/plan')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ prompt: p });
      expect(planRes.status).toBe(200);
      expect(planRes.body.plan.status).toBe('ready');

      const execRes = await request(app)
        .post('/api/intent/execute')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ prompt: p, plan: planRes.body.plan });
      expect(execRes.status).toBe(201);
      expect(execRes.body.execution.status).toBe('completed');
    }
  });

  it('gates sensitive order mutation behind approval and completes upon approval', async () => {
    const prompt = 'Update order ORD-2026050 status to processing';
    const planRes = await request(app)
      .post('/api/intent/plan')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ prompt });
    expect(planRes.body.requiresApproval).toBe(true);

    const stagedRes = await request(app)
      .post('/api/intent/execute')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ prompt, plan: planRes.body.plan, approvedSensitiveActions: false });
    expect(stagedRes.status).toBe(201);
    expect(stagedRes.body.execution.status).toBe('awaiting_approval');

    const approvedRes = await request(app)
      .post(`/api/executions/${stagedRes.body.execution.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approvedRes.status).toBe(200);
    expect(approvedRes.body.execution.status).toBe('completed');
  });
});
