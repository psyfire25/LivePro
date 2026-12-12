import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  IngredientDto,
  UpdateCategoryDto,
  UpdateMenuItemDto,
} from './dto';

const itemInclude = {
  ingredients: {
    select: {
      stockItemId: true,
      quantity: true,
      stockItem: { select: { name: true, unit: true } },
    },
  },
} as const;

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  /** Categories in order, plus every item (items with no category have categoryId null). */
  async get(workspaceId: string) {
    const [categories, items] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { workspaceId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: { workspaceId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: itemInclude,
      }),
    ]);
    return { categories, items };
  }

  createCategory(workspaceId: string, dto: CreateCategoryDto) {
    return this.prisma.menuCategory.create({ data: { workspaceId, ...dto } });
  }

  async updateCategory(
    workspaceId: string,
    id: string,
    dto: UpdateCategoryDto,
  ) {
    await this.findCategory(workspaceId, id);
    return this.prisma.menuCategory.update({ where: { id }, data: dto });
  }

  /** Items in the category stay on the menu, uncategorised. */
  async deleteCategory(workspaceId: string, id: string) {
    await this.findCategory(workspaceId, id);
    await this.prisma.menuCategory.delete({ where: { id } });
    return { ok: true };
  }

  async createItem(workspaceId: string, dto: CreateMenuItemDto) {
    const { ingredients, categoryId, ...rest } = dto;
    if (categoryId) await this.findCategory(workspaceId, categoryId);
    if (ingredients) await this.checkStockItems(workspaceId, ingredients);
    return this.prisma.menuItem.create({
      data: {
        ...rest,
        workspaceId,
        categoryId: categoryId ?? null,
        ingredients: ingredients ? { create: dedupe(ingredients) } : undefined,
      },
      include: itemInclude,
    });
  }

  async updateItem(workspaceId: string, id: string, dto: UpdateMenuItemDto) {
    await this.findItem(workspaceId, id);
    const { ingredients, categoryId, ...rest } = dto;
    if (categoryId) await this.findCategory(workspaceId, categoryId);
    if (ingredients) await this.checkStockItems(workspaceId, ingredients);
    return this.prisma.$transaction(async (tx) => {
      if (ingredients) {
        await tx.menuItemIngredient.deleteMany({ where: { menuItemId: id } });
        await tx.menuItemIngredient.createMany({
          data: dedupe(ingredients).map((i) => ({ ...i, menuItemId: id })),
        });
      }
      return tx.menuItem.update({
        where: { id },
        data: { ...rest, ...(categoryId !== undefined ? { categoryId } : {}) },
        include: itemInclude,
      });
    });
  }

  /** Past orders keep the item's name and price; their link to it is cleared. */
  async deleteItem(workspaceId: string, id: string) {
    await this.findItem(workspaceId, id);
    await this.prisma.menuItem.delete({ where: { id } });
    return { ok: true };
  }

  private async findCategory(workspaceId: string, id: string) {
    const c = await this.prisma.menuCategory.findFirst({
      where: { id, workspaceId },
    });
    if (!c) throw new NotFoundException('Category not found');
    return c;
  }

  private async findItem(workspaceId: string, id: string) {
    const i = await this.prisma.menuItem.findFirst({
      where: { id, workspaceId },
    });
    if (!i) throw new NotFoundException('Menu item not found');
    return i;
  }

  private async checkStockItems(
    workspaceId: string,
    ingredients: IngredientDto[],
  ) {
    const ids = [...new Set(ingredients.map((i) => i.stockItemId))];
    const found = await this.prisma.stockItem.count({
      where: { workspaceId, id: { in: ids } },
    });
    if (found !== ids.length) {
      throw new BadRequestException(
        'Every ingredient must be a stock item in this workspace',
      );
    }
  }
}

/** One row per stock item; repeated entries are summed. */
function dedupe(ingredients: IngredientDto[]): IngredientDto[] {
  const m = new Map<string, number>();
  for (const i of ingredients)
    m.set(i.stockItemId, (m.get(i.stockItemId) ?? 0) + i.quantity);
  return [...m].map(([stockItemId, quantity]) => ({ stockItemId, quantity }));
}
