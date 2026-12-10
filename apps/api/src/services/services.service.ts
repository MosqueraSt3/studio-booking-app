import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async listGroupedByCategory(includeInactive: boolean) {
    const categories = await this.prisma.serviceCategory.findMany({
      orderBy: { displayOrder: 'asc' },
      include: {
        services: {
          where: includeInactive ? {} : { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    return categories;
  }

  async listCategories() {
    return this.prisma.serviceCategory.findMany({ orderBy: { displayOrder: 'asc' } });
  }

  async create(dto: CreateServiceDto) {
    return this.prisma.service.create({ data: dto });
  }

  async update(id: string, dto: UpdateServiceDto) {
    await this.findOrFail(id);
    return this.prisma.service.update({ where: { id }, data: dto });
  }

  async toggleActive(id: string) {
    const service = await this.findOrFail(id);
    return this.prisma.service.update({
      where: { id },
      data: { isActive: !service.isActive },
    });
  }

  async remove(id: string) {
    await this.findOrFail(id);
    await this.prisma.staffService.deleteMany({ where: { serviceId: id } });
    return this.prisma.service.delete({ where: { id } });
  }

  async createCategory(dto: CreateServiceCategoryDto) {
    return this.prisma.serviceCategory.create({ data: dto });
  }

  async updateCategory(id: string, dto: Partial<CreateServiceCategoryDto>) {
    await this.findCategoryOrFail(id);
    return this.prisma.serviceCategory.update({ where: { id }, data: dto });
  }

  async removeCategory(id: string) {
    await this.findCategoryOrFail(id);
    return this.prisma.serviceCategory.delete({ where: { id } });
  }

  private async findOrFail(id: string) {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service) throw new NotFoundException(`Service ${id} not found`);
    return service;
  }

  private async findCategoryOrFail(id: string) {
    const cat = await this.prisma.serviceCategory.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException(`Category ${id} not found`);
    return cat;
  }
}
