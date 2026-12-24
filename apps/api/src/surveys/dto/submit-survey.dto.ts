import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SubmitSurveyDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  comment?: string;

  /** The client must accept the data-use authorisation (Ley 1581 de 2012). */
  @ApiProperty()
  @IsBoolean()
  @Equals(true, { message: 'Debes aceptar la autorización de tratamiento de datos' })
  consent!: boolean;

  /** Separate and optional: authorises promotions. Leaving it out changes nothing she had decided before. */
  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  promotions?: boolean;
}
