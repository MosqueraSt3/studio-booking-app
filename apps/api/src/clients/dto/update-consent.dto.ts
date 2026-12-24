import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsIn, IsOptional } from 'class-validator';
import { ConsentSource } from '@studio/types';

export const CONSENT_FORM_VERSIONS = ['v01', 'v02'] as const;

/**
 * Promotions authorisation (Ley 1581) and the signed paper consent version. Only the version and date
 * are kept: health answers stay on the signed paper form and never enter the app.
 */
export class UpdateConsentDto {
  @ApiPropertyOptional({ description: 'true grants, false revokes (keeps the revocation date)' })
  @IsBoolean()
  @IsOptional()
  promotions?: boolean;

  @ApiPropertyOptional({ enum: ConsentSource, description: 'Required when granting' })
  @IsEnum(ConsentSource)
  @IsOptional()
  source?: ConsentSource;

  @ApiPropertyOptional({ enum: CONSENT_FORM_VERSIONS, nullable: true })
  @IsIn([...CONSENT_FORM_VERSIONS, null])
  @IsOptional()
  consentFormVersion?: (typeof CONSENT_FORM_VERSIONS)[number] | null;

  @ApiPropertyOptional({ example: '2026-12-12', nullable: true })
  @IsDateString({ strict: true })
  @IsOptional()
  consentFormSignedAt?: string | null;
}
