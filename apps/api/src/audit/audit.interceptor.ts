import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditAction } from '@studio/db';
import type { User } from '@studio/types';
import type { Request } from 'express';
import { concatMap, Observable } from 'rxjs';
import { changeDetail, type AuditDetail } from './audit-detail';
import { AUDIT_KEY, type AuditMeta } from './audit.decorator';
import { AuditService } from './audit.service';

const idOf = (result: unknown): string | undefined => {
  if (typeof result !== 'object' || result === null || !('id' in result)) return undefined;
  return typeof result.id === 'string' ? result.id : undefined;
};

/** Records the routes marked with @Audit, once they succeed. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMeta | undefined>(AUDIT_KEY, context.getHandler());
    if (!meta) return next.handle();

    const req = context.switchToHttp().getRequest<Request<Record<string, string>> & { user?: User }>();
    const isExport = meta.action === AuditAction.EXPORT;

    return next.handle().pipe(
      concatMap(async (result: unknown) => {
        const detail: AuditDetail | undefined = isExport
          ? req.query['from']
            ? { from: String(req.query['from']), to: String(req.query['to']) }
            : undefined
          : changeDetail(req.body);
        await this.audit.record({
          ...meta,
          entityId: req.params['dataset'] ?? req.params['id'] ?? (isExport ? undefined : idOf(result)),
          userId: req.user?.id,
          ip: req.ip,
          detail,
        });
        return result;
      }),
    );
  }
}
