import { IsEnum, IsISO8601, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { BookingSource } from '@studio/types';

export class UpdateBookingDto {
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @IsOptional()
  @IsISO8601()
  startsAt?: string;

  /** Fixes a booking logged with the wrong service; the end time follows the new duration. */
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  /** null clears it. */
  @IsOptional()
  @IsEnum(BookingSource)
  source?: BookingSource | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  sourceCode?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceCharged?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  depositAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fineAmount?: number;
}
