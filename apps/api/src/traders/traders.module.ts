import { Module } from '@nestjs/common';
import { MenuService } from './menu.service';
import { OrdersService } from './orders.service';
import { ReportsService } from './reports.service';
import { StockService } from './stock.service';
import { TradersController } from './traders.controller';

@Module({
  controllers: [TradersController],
  providers: [MenuService, StockService, OrdersService, ReportsService],
  exports: [MenuService, StockService, OrdersService],
})
export class TradersModule {}
