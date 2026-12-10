import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class BlockSlotDto {
  @ApiProperty()
  @IsBoolean()
  isBlocked!: boolean;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(500)
  @IsOptional()
  blockReason?: string;
}
