import { SetMetadata } from '@nestjs/common';
import type { AuditAction } from '@studio/db';

export const AUDIT_KEY = 'audit';

export type AuditEntity =
  | 'booking'
  | 'client'
  | 'service'
  | 'service_category'
  | 'staff'
  | 'finance_report'
  | 'balance_sheet'
  | 'pocket_movement'
  | 'export'
  | 'session';

export interface AuditMeta {
  action: AuditAction;
  entity: AuditEntity;
}

/** Records the request in `audit_events` when it succeeds. */
export const Audit = (action: AuditAction, entity: AuditEntity) =>
  SetMetadata(AUDIT_KEY, { action, entity } satisfies AuditMeta);
