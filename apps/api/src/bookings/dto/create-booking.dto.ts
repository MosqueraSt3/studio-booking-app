import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsISO8601, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { BookingSource } from '@studio/types';

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID()
  clientId!: string;

  @ApiProperty()
  @IsUUID()
  staffId!: string;

  @ApiProperty()
  @IsUUID()
  serviceId!: string;

  @ApiProperty({ example: '2024-01-15T09:00:00.000Z' })
  @IsISO8601()
  startsAt!: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isRetouch?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(2000)
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ enum: BookingSource, description: 'How the client heard of the studio' })
  @IsEnum(BookingSource)
  @IsOptional()
  source?: BookingSource;

  @ApiPropertyOptional({ example: 'V-2026-12-14-1', description: 'Video or campaign code the client mentioned' })
  @IsString()
  @MaxLength(40)
  @IsOptional()
  sourceCode?: string;

  @ApiPropertyOptional()
  @IsNumber()
  @Min(0)
  @IsOptional()
  priceCharged?: number;

  @ApiPropertyOptional()
  @IsNumber()
  @Min(0)
  @IsOptional()
  depositAmount?: number;

  @ApiPropertyOptional()
  @IsNumber()
  @Min(0)
  @IsOptional()
  fineAmount?: number;
}
