import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BalanceSection, Pocket } from '@studio/db';
import { ReportMonthQueryDto } from './finance-report.dto';

class BalanceItemDto {
  @ApiProperty({ enum: BalanceSection })
  @IsEnum(BalanceSection, { message: 'Balance: sección no válida' })
  section!: BalanceSection;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Balance: a una línea le falta el nombre' })
  @MaxLength(120, { message: 'Balance: un nombre es demasiado largo' })
  name!: string;

  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Balance: escribe un número válido' })
  @Min(0, { message: 'Balance: un valor no puede ser negativo' })
  @Max(100_000_000_000, { message: 'Balance: un valor es demasiado alto' })
  amount!: number;
}

export class SaveBalanceDto extends ReportMonthQueryDto {
  @ApiProperty({ type: [BalanceItemDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BalanceItemDto)
  items!: BalanceItemDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000, { message: 'Las notas son demasiado largas' })
  notes?: string;
}

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

class PocketBalancesDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Ahorro: escribe un número válido' }) @Min(-100_000_000_000) @Max(100_000_000_000)
  SAVINGS!: number;

  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Reinversión: escribe un número válido' }) @Min(-100_000_000_000) @Max(100_000_000_000)
  REINVESTMENT!: number;

  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Insumos: escribe un número válido' }) @Min(-100_000_000_000) @Max(100_000_000_000)
  SUPPLIES!: number;

  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Socios: escribe un número válido' }) @Min(-100_000_000_000) @Max(100_000_000_000)
  SALARY!: number;

  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Fuera de los bolsillos: escribe un número válido' }) @Min(-100_000_000_000) @Max(100_000_000_000)
  AVAILABLE!: number;
}

export class SetOpeningDto {
  @ApiProperty({ example: '2026-12-31' })
  @Matches(DAY, { message: 'Saldo inicial: fecha no válida' })
  date!: string;

  @ApiProperty({ type: PocketBalancesDto })
  @ValidateNested()
  @Type(() => PocketBalancesDto)
  balances!: PocketBalancesDto;
}

export class AddMovementDto {
  @ApiProperty({ example: '2027-01-20' })
  @Matches(DAY, { message: 'Movimiento: fecha no válida' })
  date!: string;

  @ApiProperty({ enum: Pocket })
  @IsEnum(Pocket, { message: 'Movimiento: bolsillo no válido' })
  pocket!: Pocket;

  @ApiProperty({ enum: ['IN', 'OUT'] })
  @IsIn(['IN', 'OUT'], { message: 'Movimiento: indica si entra o sale' })
  kind!: 'IN' | 'OUT';

  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Movimiento: escribe un número válido' })
  @Min(1, { message: 'Movimiento: el valor debe ser mayor que cero' })
  @Max(100_000_000_000, { message: 'Movimiento: el valor es demasiado alto' })
  amount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'Movimiento: la nota es demasiado larga' })
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isEquipment?: boolean;
}
