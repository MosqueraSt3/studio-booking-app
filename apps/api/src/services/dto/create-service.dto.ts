import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateServiceDto {
  @ApiProperty()
  @IsUUID()
  categoryId!: string;

  @ApiProperty()
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty()
  @IsNumber()
  @Min(15)
  @Max(480)
  durationMinutes!: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiPropertyOptional()
  @IsNumber()
  @Min(0)
  @IsOptional()
  retouchPrice?: number;

  @ApiPropertyOptional({ nullable: true, description: 'Days until the client is due for a retouch; null to stop tracking.' })
  @IsInt()
  @Min(1)
  @Max(730)
  @IsOptional()
  retouchIntervalDays?: number | null;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  requiresPatchTest?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Listed on the landing page when it is also active.' })
  @IsBoolean()
  @IsOptional()
  showOnWeb?: boolean;
}
