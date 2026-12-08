import { z } from 'zod';

export const ALLOWLISTED_ACTIONS = [
  'get_date_range',
  'fetch_orders',
  'fetch_products',
  'fetch_sales',
  'fetch_failed_payments',
  'find_pending_orders',
  'find_inactive_customers',
  'identify_low_performing_products',
  'filter_records',
  'sort_records',
  'get_top_records',
  'calculate_revenue',
  'generate_report',
  'export_csv',
  'create_order',
  'update_order_status',
] as const;

export type AllowlistedActionName = (typeof ALLOWLISTED_ACTIONS)[number];

export const plannedStepSchema = z.object({
  stepOrder: z.number().int().positive(),
  action: z.enum(ALLOWLISTED_ACTIONS),
  label: z.string().min(1),
  description: z.string().optional(),
  rationale: z.string().optional(),
  parameters: z.record(z.unknown()).default({}),
  dependsOnStep: z.number().int().positive().nullable().optional(),
  condition: z
    .object({
      field: z.string(),
      operator: z.enum(['gt', 'lt', 'eq', 'neq', 'not_empty']),
      value: z.unknown().optional(),
    })
    .nullable()
    .optional(),
  requiresConfirmation: z.boolean().default(false),
});

export const intentPlanSchema = z.object({
  status: z.enum(['ready', 'needs_clarification']),
  intent: z.string().min(1),
  domain: z.string().default('ecommerce'),
  confidence: z.number().min(0).max(1),
  explanation: z.string().min(1),
  clarificationQuestion: z.string().nullable().optional(),
  entities: z.record(z.unknown()).default({}),
  steps: z.array(plannedStepSchema).default([]),
  estimatedDurationMs: z.number().int().nonnegative().default(800),
});

export type PlannedStep = z.infer<typeof plannedStepSchema>;
export type IntentPlan = z.infer<typeof intentPlanSchema>;
