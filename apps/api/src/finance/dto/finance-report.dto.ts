import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/** Far above any real amount; it catches extra zeros before they reach the totals. */
const MAX_AMOUNT = 1_000_000_000;

const Amount = (label: string): PropertyDecorator => (target, key) => {
  IsNumber({ maxDecimalPlaces: 2 }, { message: `${label}: escribe un número válido` })(target, key);
  Min(0, { message: `${label}: no puede ser negativo` })(target, key);
  Max(MAX_AMOUNT, { message: `${label}: el valor es demasiado alto` })(target, key);
};

const Percentage = (label: string): PropertyDecorator => (target, key) => {
  IsNumber({ maxDecimalPlaces: 2 }, { message: `${label}: escribe un número válido` })(target, key);
  Min(0, { message: `${label}: debe estar entre 0 y 100` })(target, key);
  Max(100, { message: `${label}: debe estar entre 0 y 100` })(target, key);
};

export class ReportMonthQueryDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;
}

export class ReportPeriodQueryDto extends ReportMonthQueryDto {
  @ApiProperty({ description: '1: days 1-15, 2: the rest of the month' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2)
  period!: number;
}

export class UpdateNotesDto {
  @ApiProperty()
  @IsString()
  @MaxLength(5000, { message: 'Las notas son demasiado largas' })
  notes!: string;
}

class DailyEntryDto {
  @ApiProperty()
  @IsUUID()
  staffId!: string;

  @ApiProperty({ example: '2026-12-19' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { message: 'Ingreso diario: fecha no válida' })
  date!: string;

  @ApiProperty()
  @Amount('Ingreso diario')
  amount!: number;
}

export class UpsertEntriesDto {
  @ApiProperty({ type: [DailyEntryDto] })
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => DailyEntryDto)
  entries!: DailyEntryDto[];
}

class ExpenseDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Gasto: falta el nombre' })
  @MaxLength(200, { message: 'Gasto: el nombre es demasiado largo' })
  name!: string;

  @ApiProperty()
  @Amount('Gasto')
  amount!: number;
}

export class ReplaceExpensesDto {
  @ApiProperty({ type: [ExpenseDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ExpenseDto)
  expenses!: ExpenseDto[];
}

export class UpdateReportConfigDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Percentage('Ahorro')
  savingsPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Percentage('Reinversión')
  reinvestmentPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Percentage('Insumos')
  suppliesPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Amount('Insumos, saldo anterior')
  suppliesBalance?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Amount('Insumos, deducciones')
  suppliesDeductions?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Amount('Socios, deducciones')
  ownerDeductions?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Amount('Socios, saldo anterior')
  ownerCarryForward?: number;

  @ApiPropertyOptional({ description: "The team's commissions of the fortnight were paid" })
  @IsOptional()
  @IsBoolean()
  staffPaid?: boolean;

  @ApiPropertyOptional({ description: "What the partners took out of their pocket" })
  @IsOptional()
  @Amount('Retirado por los socios')
  ownerWithdrawn?: number;
}
