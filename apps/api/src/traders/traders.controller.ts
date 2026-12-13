import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import type { Response } from 'express';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { OrderStatus, WorkspaceRole } from '../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AdjustStockDto,
  CreateCategoryDto,
  CreateMenuItemDto,
  CreateOrderDto,
  CreateStockItemDto,
  SyncOrdersDto,
  UpdateCategoryDto,
  UpdateMenuItemDto,
  UpdateOrderStatusDto,
  UpdateStockItemDto,
} from './dto';
import { MenuService } from './menu.service';
import { OrdersService } from './orders.service';
import { ReportsService } from './reports.service';
import { StockService } from './stock.service';

class TraderSettingsDto {
  @IsString()
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3-letter ISO code' })
  currency!: string;
}

/**
 * Point of sale, kitchen, menu and stock for a workspace with the TRADERS module.
 * Staff can sell and run the kitchen, leads can restock and cancel orders, and
 * managers can change the menu and see reports.
 */
@ApiTags('traders')
@Controller('workspaces/:workspaceId/traders')
export class TradersController {
  constructor(
    private readonly access: AccessService,
    private readonly prisma: PrismaService,
    private readonly menu: MenuService,
    private readonly stock: StockService,
    private readonly orders: OrdersService,
    private readonly reports: ReportsService,
  ) {}

  private can(
    user: AuthUser,
    workspaceId: string,
    min: WorkspaceRole = 'STAFF',
  ) {
    return this.access.assertModule(user.id, workspaceId, 'TRADERS', min);
  }

  // ─── Settings ───────────────────────────────────────────────────────────
  @Get('settings')
  async settings(@CurrentUser() u: AuthUser, @Param('workspaceId') w: string) {
    await this.can(u, w);
    return this.prisma.workspace.findUniqueOrThrow({
      where: { id: w },
      select: { currency: true },
    });
  }

  @Patch('settings')
  async updateSettings(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: TraderSettingsDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.prisma.workspace.update({
      where: { id: w },
      data: dto,
      select: { currency: true },
    });
  }

  // ─── Menu ───────────────────────────────────────────────────────────────
  @Get('menu')
  async getMenu(@CurrentUser() u: AuthUser, @Param('workspaceId') w: string) {
    await this.can(u, w);
    return this.menu.get(w);
  }

  @Post('menu/categories')
  async createCategory(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateCategoryDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.menu.createCategory(w, dto);
  }

  @Patch('menu/categories/:id')
  async updateCategory(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.menu.updateCategory(w, id, dto);
  }

  @Delete('menu/categories/:id')
  async deleteCategory(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.menu.deleteCategory(w, id);
  }

  @Post('menu/items')
  async createItem(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateMenuItemDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.menu.createItem(w, dto);
  }

  /** Leads may only flip availability (e.g. "sold out"); everything else needs a manager. */
  @Patch('menu/items/:id')
  async updateItem(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateMenuItemDto,
  ) {
    const onlyAvailability = Object.keys(dto).every((k) => k === 'available');
    await this.can(u, w, onlyAvailability ? 'LEAD' : 'MANAGER');
    return this.menu.updateItem(w, id, dto);
  }

  @Delete('menu/items/:id')
  async deleteItem(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.menu.deleteItem(w, id);
  }

  // ─── Stock ──────────────────────────────────────────────────────────────
  @Get('stock')
  async listStock(@CurrentUser() u: AuthUser, @Param('workspaceId') w: string) {
    await this.can(u, w);
    return this.stock.list(w);
  }

  @Post('stock')
  async createStock(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateStockItemDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.stock.create(w, dto, u.id);
  }

  @Patch('stock/:id')
  async updateStock(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateStockItemDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.stock.update(w, id, dto);
  }

  @Post('stock/:id/adjust')
  async adjustStock(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
  ) {
    await this.can(u, w, 'LEAD');
    return this.stock.adjust(w, id, dto, u.id);
  }

  @Get('stock/:id/movements')
  async stockMovements(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'LEAD');
    return this.stock.movements(w, id);
  }

  @Delete('stock/:id')
  async deleteStock(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.stock.remove(w, id);
  }

  // ─── Orders ─────────────────────────────────────────────────────────────
  @Get('orders')
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Comma-separated, e.g. OPEN,PREPARING',
  })
  @ApiQuery({ name: 'since', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async listOrders(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Query('status') status?: string,
    @Query('since') since?: string,
    @Query('limit') limit?: string,
  ) {
    await this.can(u, w);
    const statuses = status
      ? status.split(',').map((s) => s.trim())
      : undefined;
    if (statuses?.some((s) => !(s in OrderStatus)))
      throw new BadRequestException('Unknown status');
    const sinceDate = since ? new Date(since) : undefined;
    if (sinceDate && Number.isNaN(sinceDate.getTime()))
      throw new BadRequestException('Invalid since');
    return this.orders.list(w, {
      statuses: statuses as OrderStatus[] | undefined,
      since: sinceDate,
      limit: limit ? Number(limit) || undefined : undefined,
    });
  }

  /** 201 when the order is new, 200 when this id was already recorded. */
  @Post('orders')
  async createOrder(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.can(u, w);
    const { order, created } = await this.orders.create(w, u.id, dto);
    res.status(created ? 201 : 200);
    return order;
  }

  @Post('orders/sync')
  @HttpCode(200)
  async syncOrders(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: SyncOrdersDto,
  ) {
    await this.can(u, w);
    return { results: await this.orders.sync(w, u.id, dto.orders) };
  }

  @Patch('orders/:id/status')
  async setOrderStatus(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    await this.can(u, w, dto.status === 'CANCELLED' ? 'LEAD' : 'STAFF');
    return this.orders.setStatus(w, id, dto.status, u.id);
  }

  // ─── Reports ────────────────────────────────────────────────────────────
  @Get('reports/sales')
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'ISO date-time; defaults to 24 hours ago',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'ISO date-time; defaults to now',
  })
  async sales(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    await this.can(u, w, 'MANAGER');
    const end = to ? new Date(to) : new Date();
    const start = from
      ? new Date(from)
      : new Date(end.getTime() - 24 * 3_600_000);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start >= end
    ) {
      throw new BadRequestException('from must be a date before to');
    }
    if (end.getTime() - start.getTime() > 366 * 24 * 3_600_000) {
      throw new BadRequestException('Reports cover at most a year');
    }
    return this.reports.sales(w, start, end);
  }
}
