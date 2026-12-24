import { BadRequestException, Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { ExportsService, EXPORT_DATASETS, type ExportDataset } from './exports.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';
import { AuditAction } from '@studio/db';
import { Audit } from '../audit/audit.decorator';
import { DAY_KEY_RE } from '../common/utils/studio-time';

@ApiTags('exports')
@Controller('admin/exports')
@UseGuards(JwtAuthGuard, RolesGuard)
// CSV exports carry client phones and emails: owner only (issue #33).
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Audit(AuditAction.EXPORT, 'export')
  @Get(':dataset')
  async export(
    @Param('dataset') dataset: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!(EXPORT_DATASETS as readonly string[]).includes(dataset)) {
      throw new BadRequestException(`Unknown dataset. Use one of: ${EXPORT_DATASETS.join(', ')}`);
    }
    if (!DAY_KEY_RE.test(from ?? '') || !DAY_KEY_RE.test(to ?? '') || from > to) {
      throw new BadRequestException('from/to must be YYYY-MM-DD and from <= to');
    }

    const csv = await this.exportsService.build(dataset as ExportDataset, from, to);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${dataset}_${from}_${to}.csv"`);
    return csv;
  }
}
