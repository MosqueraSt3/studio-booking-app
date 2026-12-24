import { Module } from '@nestjs/common';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { BalanceService } from './balance.service';

@Module({
  controllers: [FinanceController],
  providers: [FinanceService, BalanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
