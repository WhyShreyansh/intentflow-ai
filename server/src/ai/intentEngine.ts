import axios from 'axios';
import { env } from '../config/env';
import { ALLOWLISTED_ACTIONS, IntentPlan, intentPlanSchema } from './schemas';

export interface IntentAnalysisResult {
  plan: IntentPlan;
  mode: 'llm' | 'demo';
  provider: string;
  notice?: string;
}

const SYSTEM_PROMPT = `You are IntentFlow AI, an operational workflow planner for an e-commerce platform.
Convert the user's natural-language request into a STRICT JSON workflow plan.
Available allowlisted actions ONLY:
${ALLOWLISTED_ACTIONS.join(', ')}

Action parameters guide:
- get_date_range: { period: "today" | "current_month" | "previous_month" | "last_7_days" | "last_30_days" }
- fetch_sales: { groupBy?: "product" | "category" | "day" }
- fetch_products: { status?: "active" | "low_stock" | "all", limit?: number }
- fetch_orders: { status?: "pending" | "completed" | "cancelled" | "processing" | "all" }
- fetch_failed_payments: { includeReasons?: boolean }
- find_pending_orders: { minDaysPending?: number }
- find_inactive_customers: { inactiveDays?: number }
- identify_low_performing_products: { limit?: number }
- filter_records: { field: string, operator: "eq" | "gt" | "lt" | "contains", value: any }
- sort_records: { field: string, order: "asc" | "desc" }
- get_top_records: { limit: number }
- calculate_revenue: { period?: "current_month" | "previous_month" | "all" }
- generate_report: { format: "pdf" | "csv", title?: string, reportType?: string }
- export_csv: { title?: string }
- create_order: { customerEmail: string, sku: string, quantity: number } (requiresConfirmation: true)
- update_order_status: { orderNumber: string, status: "completed" | "cancelled" | "processing" } (requiresConfirmation: true)

If the request is too vague or cannot be mapped to e-commerce operations, set status="needs_clarification" and provide clarificationQuestion.
Respond ONLY with valid JSON matching the schema: { status, intent, domain, confidence, explanation, clarificationQuestion, entities, steps, estimatedDurationMs }.`;

function runDeterministicDemoEngine(prompt: string): IntentPlan {
  const lower = prompt.toLowerCase().trim();

  if (lower.length < 6 || /^(hi|hello|hey|help|test|\?+)$/i.test(lower)) {
    return {
      status: 'needs_clarification',
      intent: 'clarification_needed',
      domain: 'ecommerce',
      confidence: 0.35,
      explanation: 'The instruction is too brief to determine an operational workflow.',
      clarificationQuestion:
        'What e-commerce operation would you like to perform? For example: "Find the five worst-performing products this month and generate a PDF report" or "Show all failed payments from today".',
      entities: {},
      steps: [],
      estimatedDurationMs: 0,
    };
  }

  const wantsPdf = lower.includes('pdf') || lower.includes('report');
  const wantsCsv = lower.includes('csv') || lower.includes('export');
  const limitMatch = lower.match(/\b(top|bottom|worst|best|first|five|ten|3|5|10|20)\b/);
  const wordToNum: Record<string, number> = { five: 5, ten: 10 };
  let limit = 5;
  if (limitMatch) {
    const token = limitMatch[1];
    if (wordToNum[token]) limit = wordToNum[token];
    else if (!Number.isNaN(Number(token))) limit = Number(token);
  }

  // 1. Worst / Best performing products
  if ((lower.includes('product') || lower.includes('performing')) && (lower.includes('worst') || lower.includes('lowest') || lower.includes('bottom') || lower.includes('best') || lower.includes('top'))) {
    const isBest = lower.includes('best') || lower.includes('top');
    const period = lower.includes('previous month') || lower.includes('last month') ? 'previous_month' : 'current_month';
    const steps: IntentPlan['steps'] = [
      {
        stepOrder: 1,
        action: 'get_date_range',
        label: `Resolve ${period === 'previous_month' ? 'Previous Month' : 'Current Month'} Range`,
        rationale: 'Establishes the exact start and end timestamps for product sales aggregation.',
        parameters: { period },
        requiresConfirmation: false,
      },
      {
        stepOrder: 2,
        action: 'fetch_sales',
        label: 'Fetch Product Sales Metrics',
        rationale: 'Queries PostgreSQL order items and products within the resolved date range.',
        parameters: { groupBy: 'product' },
        dependsOnStep: 1,
        requiresConfirmation: false,
      },
      {
        stepOrder: 3,
        action: 'sort_records',
        label: `Sort Products (${isBest ? 'Descending' : 'Ascending'} by Units Sold)`,
        rationale: `Orders products from ${isBest ? 'highest' : 'lowest'} units sold to isolate ${isBest ? 'top' : 'worst'} performers.`,
        parameters: { field: 'unitsSold', order: isBest ? 'desc' : 'asc' },
        dependsOnStep: 2,
        requiresConfirmation: false,
      },
      {
        stepOrder: 4,
        action: 'get_top_records',
        label: `Select ${isBest ? 'Top' : 'Bottom'} ${limit} Products`,
        rationale: `Limits the sorted dataset to ${limit} records.`,
        parameters: { limit },
        dependsOnStep: 3,
        requiresConfirmation: false,
      },
    ];

    if (wantsPdf || wantsCsv) {
      steps.push({
        stepOrder: 5,
        action: wantsCsv && !wantsPdf ? 'export_csv' : 'generate_report',
        label: `Generate ${wantsCsv && !wantsPdf ? 'CSV' : 'PDF'} Report`,
        rationale: 'Packages the verified query results into a downloadable report artifact.',
        parameters: {
          format: wantsCsv && !wantsPdf ? 'csv' : 'pdf',
          title: `${isBest ? 'Top' : 'Worst'} ${limit} Performing Products (${period === 'previous_month' ? 'Previous Month' : 'Current Month'})`,
          reportType: 'product_performance',
        },
        dependsOnStep: 4,
        requiresConfirmation: false,
      });
    }

    return {
      status: 'ready',
      intent: 'product_performance_analysis',
      domain: 'ecommerce',
      confidence: 0.96,
      explanation: `Understood: Analyze product sales for ${period.replace('_', ' ')}, rank by units sold (${isBest ? 'highest first' : 'lowest first'}), extract ${limit} products${wantsPdf || wantsCsv ? ', and generate a downloadable report' : ''}.`,
      entities: { period, limit, metric: 'unitsSold', order: isBest ? 'desc' : 'asc' },
      steps,
      estimatedDurationMs: steps.length * 220,
    };
  }

  // 2. Failed payments
  if (lower.includes('failed') && lower.includes('payment')) {
    const period = lower.includes('today') ? 'today' : lower.includes('month') ? 'current_month' : 'today';
    const steps: IntentPlan['steps'] = [
      {
        stepOrder: 1,
        action: 'get_date_range',
        label: `Resolve ${period === 'today' ? 'Today' : 'Current Month'} Range`,
        rationale: 'Scopes payment lookup to the requested time window.',
        parameters: { period },
        requiresConfirmation: false,
      },
      {
        stepOrder: 2,
        action: 'fetch_failed_payments',
        label: 'Fetch Failed Payments & Reasons',
        rationale: 'Retrieves failed payment transactions and groups failure reasons.',
        parameters: { includeReasons: true },
        dependsOnStep: 1,
        requiresConfirmation: false,
      },
    ];
    if (wantsPdf || wantsCsv) {
      steps.push({
        stepOrder: 3,
        action: 'generate_report',
        label: `Generate ${wantsCsv ? 'CSV' : 'PDF'} Payment Report`,
        rationale: 'Creates a verified report of failed payment transactions.',
        parameters: { format: wantsCsv ? 'csv' : 'pdf', title: 'Failed Payments Analysis', reportType: 'failed_payments' },
        dependsOnStep: 2,
        requiresConfirmation: false,
      });
    }
    return {
      status: 'ready',
      intent: 'failed_payments_analysis',
      domain: 'ecommerce',
      confidence: 0.95,
      explanation: `Understood: Retrieve all failed payment transactions for ${period}, inspect failure reasons, and summarize affected revenue.`,
      entities: { period, status: 'failed' },
      steps,
      estimatedDurationMs: steps.length * 240,
    };
  }

  // 3. Pending orders > N days
  if (lower.includes('pending') && lower.includes('order')) {
    const daysMatch = lower.match(/(\d+|three|five|seven)\s+day/);
    const mapNum: Record<string, number> = { three: 3, five: 5, seven: 7 };
    let minDaysPending = 3;
    if (daysMatch) {
      minDaysPending = mapNum[daysMatch[1]] || Number(daysMatch[1]) || 3;
    }
    const steps: IntentPlan['steps'] = [
      {
        stepOrder: 1,
        action: 'find_pending_orders',
        label: `Find Orders Pending > ${minDaysPending} Days`,
        rationale: `Queries orders in pending state placed more than ${minDaysPending} days ago.`,
        parameters: { minDaysPending },
        requiresConfirmation: false,
      },
    ];
    if (wantsPdf || wantsCsv) {
      steps.push({
        stepOrder: 2,
        action: 'generate_report',
        label: 'Generate Pending Orders Report',
        rationale: 'Exports stale pending orders for fulfillment follow-up.',
        parameters: { format: wantsCsv ? 'csv' : 'pdf', title: `Orders Pending Over ${minDaysPending} Days`, reportType: 'pending_orders' },
        dependsOnStep: 1,
        requiresConfirmation: false,
      });
    }
    return {
      status: 'ready',
      intent: 'pending_orders_analysis',
      domain: 'ecommerce',
      confidence: 0.94,
      explanation: `Understood: Identify all orders stuck in pending status for more than ${minDaysPending} days.`,
      entities: { minDaysPending, status: 'pending' },
      steps,
      estimatedDurationMs: 420,
    };
  }

  // 4. Total revenue calculation
  if (lower.includes('revenue') || (lower.includes('sales') && lower.includes('report'))) {
    const period = lower.includes('previous month') || lower.includes('last month') ? 'previous_month' : 'current_month';
    const isMonthlyReport = lower.includes('sales') && lower.includes('report');
    const steps: IntentPlan['steps'] = [
      {
        stepOrder: 1,
        action: 'get_date_range',
        label: `Resolve ${period === 'previous_month' ? 'Previous Month' : 'Current Month'}`,
        rationale: 'Determines exact calendar boundaries for revenue calculation.',
        parameters: { period },
        requiresConfirmation: false,
      },
      {
        stepOrder: 2,
        action: 'calculate_revenue',
        label: 'Calculate Total Revenue & Order Metrics',
        rationale: 'Aggregates completed order totals, order counts, and average order value.',
        parameters: { period },
        dependsOnStep: 1,
        requiresConfirmation: false,
      },
    ];
    if (isMonthlyReport || wantsPdf || wantsCsv) {
      steps.push({
        stepOrder: 3,
        action: 'fetch_sales',
        label: 'Fetch Product Breakdown',
        rationale: 'Gathers top-selling products to include in the sales performance report.',
        parameters: { groupBy: 'product' },
        dependsOnStep: 1,
        requiresConfirmation: false,
      });
      steps.push({
        stepOrder: 4,
        action: 'generate_report',
        label: `Generate ${wantsCsv ? 'CSV' : 'PDF'} Sales Report`,
        rationale: 'Compiles revenue summary and product sales into a report.',
        parameters: { format: wantsCsv ? 'csv' : 'pdf', title: `Monthly Sales Performance Report (${period.replace('_', ' ')})`, reportType: 'sales_summary' },
        dependsOnStep: 3,
        requiresConfirmation: false,
      });
    }
    return {
      status: 'ready',
      intent: isMonthlyReport ? 'monthly_sales_report' : 'revenue_calculation',
      domain: 'ecommerce',
      confidence: 0.95,
      explanation: `Understood: Calculate verified revenue metrics for the ${period.replace('_', ' ')}${isMonthlyReport || wantsPdf ? ' and generate a sales performance report' : ''}.`,
      entities: { period },
      steps,
      estimatedDurationMs: steps.length * 220,
    };
  }

  // 5. Inactive customers (no order in last N days)
  if (lower.includes('customer') && (lower.includes('not placed') || lower.includes('inactive') || lower.includes('60 days') || lower.includes('no order'))) {
    const daysMatch = lower.match(/(\d+)\s+day/);
    const inactiveDays = daysMatch ? Number(daysMatch[1]) : 60;
    const steps: IntentPlan['steps'] = [
      {
        stepOrder: 1,
        action: 'find_inactive_customers',
        label: `Find Customers Inactive > ${inactiveDays} Days`,
        rationale: `Finds customers whose last order date is older than ${inactiveDays} days.`,
        parameters: { inactiveDays },
        requiresConfirmation: false,
      },
    ];
    if (wantsPdf || wantsCsv) {
      steps.push({
        stepOrder: 2,
        action: 'generate_report',
        label: 'Export Inactive Customers',
        rationale: 'Generates a customer re-engagement list.',
        parameters: { format: wantsCsv ? 'csv' : 'pdf', title: `Inactive Customers (${inactiveDays}+ Days)`, reportType: 'inactive_customers' },
        dependsOnStep: 1,
        requiresConfirmation: false,
      });
    }
    return {
      status: 'ready',
      intent: 'inactive_customers_analysis',
      domain: 'ecommerce',
      confidence: 0.94,
      explanation: `Understood: Identify customers who have not placed an order in the last ${inactiveDays} days.`,
      entities: { inactiveDays },
      steps,
      estimatedDurationMs: 450,
    };
  }

  // 6. Sensitive / Destructive action: update order status
  const orderMatch = prompt.match(/ORD-\d+/i);
  if (lower.includes('cancel') || lower.includes('update order') || lower.includes('mark order')) {
    const targetOrder = orderMatch ? orderMatch[0].toUpperCase() : 'ORD-2026050';
    const nextStatus = lower.includes('cancel') ? 'cancelled' : lower.includes('complete') ? 'completed' : 'processing';
    return {
      status: 'ready',
      intent: 'order_status_mutation',
      domain: 'ecommerce',
      confidence: 0.91,
      explanation: `Understood: Update order ${targetOrder} status to "${nextStatus}". Because this modifies operational order state, explicit approval is required before execution.`,
      entities: { orderNumber: targetOrder, status: nextStatus },
      steps: [
        {
          stepOrder: 1,
          action: 'update_order_status',
          label: `Update Order ${targetOrder} → ${nextStatus}`,
          rationale: 'Modifies order status in PostgreSQL; gated behind approval.',
          parameters: { orderNumber: targetOrder, status: nextStatus },
          requiresConfirmation: true,
        },
      ],
      estimatedDurationMs: 350,
    };
  }

  // 7. Generic fallback clarification
  return {
    status: 'needs_clarification',
    intent: 'clarification_needed',
    domain: 'ecommerce',
    confidence: 0.45,
    explanation: 'Could not confidently map your request to a verified operational workflow.',
    clarificationQuestion:
      'Could you clarify your goal? Supported operations include: worst/top performing products, failed payments, pending orders, revenue calculation, inactive customers, monthly sales reports, or updating an order status.',
    entities: {},
    steps: [],
    estimatedDurationMs: 0,
  };
}

export async function analyzeUserIntent(prompt: string): Promise<IntentAnalysisResult> {
  const hasOpenAI = Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 10);
  const hasGemini = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 10);

  if (env.AI_PROVIDER === 'openai' && hasOpenAI) {
    try {
      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: env.OPENAI_MODEL,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
        },
        {
          headers: {
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 12000,
        }
      );
      const rawContent = response.data?.choices?.[0]?.message?.content;
      const parsed = intentPlanSchema.parse(JSON.parse(rawContent));
      return { plan: parsed, mode: 'llm', provider: `openai:${env.OPENAI_MODEL}` };
    } catch (err) {
      console.warn('OpenAI intent call failed, falling back to deterministic engine:', (err as Error).message);
      return {
        plan: runDeterministicDemoEngine(prompt),
        mode: 'demo',
        provider: 'deterministic-demo-engine',
        notice: 'LLM API call failed — executed with deterministic local intent engine.',
      };
    }
  }

  if (env.AI_PROVIDER === 'gemini' && hasGemini) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
      const response = await axios.post(
        url,
        {
          contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nUser instruction: ${prompt}` }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        },
        { timeout: 12000 }
      );
      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = intentPlanSchema.parse(JSON.parse(rawText));
      return { plan: parsed, mode: 'llm', provider: `gemini:${env.GEMINI_MODEL}` };
    } catch (err) {
      console.warn('Gemini intent call failed, falling back to deterministic engine:', (err as Error).message);
      return {
        plan: runDeterministicDemoEngine(prompt),
        mode: 'demo',
        provider: 'deterministic-demo-engine',
        notice: 'LLM API call failed — executed with deterministic local intent engine.',
      };
    }
  }

  return {
    plan: runDeterministicDemoEngine(prompt),
    mode: 'demo',
    provider: 'deterministic-demo-engine',
    notice: 'Demo Mode: No external LLM API key configured. Using deterministic structured intent engine.',
  };
}
