import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateClientDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(200)
  fullName!: string;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(20)
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: '1995-04-21', nullable: true })
  @IsDateString({ strict: true })
  @IsOptional()
  birthDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  favoriteColor?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @MinLength(12)
  @MaxLength(72)
  @IsOptional()
  password?: string;
}
