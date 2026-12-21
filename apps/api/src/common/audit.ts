import { Prisma } from '@prisma/client';

interface AuditEntry {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId: string;
  details?: Prisma.InputJsonValue;
}

export async function writeAudit(
  transaction: Prisma.TransactionClient,
  entry: AuditEntry
): Promise<void> {
  await transaction.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      details: entry.details
    }
  });
}
