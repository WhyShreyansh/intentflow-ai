import { prisma } from '../database/prisma';

export interface AuditEntryInput {
  userId: string;
  executionId?: string | null;
  originalPrompt?: string | null;
  interpretedIntent?: string | null;
  workflowSnapshot?: unknown;
  action: string;
  permissionDecision: 'allowed' | 'denied' | 'approval_required' | 'approved';
  status: 'success' | 'failed' | 'blocked' | 'cancelled';
  details?: unknown;
  errorMessage?: string | null;
  ipAddress?: string | null;
}

export async function recordAuditLog(entry: AuditEntryInput) {
  return prisma.auditLog.create({
    data: {
      userId: entry.userId,
      executionId: entry.executionId ?? null,
      originalPrompt: entry.originalPrompt ?? null,
      interpretedIntent: entry.interpretedIntent ?? null,
      workflowSnapshot: entry.workflowSnapshot ? (entry.workflowSnapshot as any) : undefined,
      action: entry.action,
      permissionDecision: entry.permissionDecision,
      status: entry.status,
      details: entry.details ? (entry.details as any) : undefined,
      errorMessage: entry.errorMessage ?? null,
      ipAddress: entry.ipAddress ?? null,
    },
  });
}
