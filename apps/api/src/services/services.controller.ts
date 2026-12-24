import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { UpdateServiceCategoryDto } from './dto/update-service-category.dto';
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';
import { AuditAction } from '@studio/db';
import { Audit } from '../audit/audit.decorator';

@ApiTags('services')
@Controller()
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get('services')
  listPublic() {
    return this.servicesService.listGroupedByCategory(false);
  }

  /** The price list of the landing page, read while it is built. Public, like `GET /services`. */
  @Get('services/web')
  listForWeb() {
    return this.servicesService.listForWeb();
  }

  @Get('admin/services')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiBearerAuth()
  listAdmin() {
    return this.servicesService.listGroupedByCategory(true);
  }

  @Audit(AuditAction.CREATE, 'service')
  @Post('admin/services')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  create(@Body() dto: CreateServiceDto) {
    return this.servicesService.create(dto);
  }

  @Audit(AuditAction.UPDATE, 'service')
  @Patch('admin/services/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  update(@Param('id') id: string, @Body() dto: UpdateServiceDto) {
    return this.servicesService.update(id, dto);
  }

  @Audit(AuditAction.UPDATE, 'service')
  @Patch('admin/services/:id/toggle')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  toggle(@Param('id') id: string) {
    return this.servicesService.toggleActive(id);
  }

  @Audit(AuditAction.DELETE, 'service')
  @Delete('admin/services/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  remove(@Param('id') id: string) {
    return this.servicesService.remove(id);
  }

  @Get('admin/service-categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiBearerAuth()
  listCategories() {
    return this.servicesService.listCategories();
  }

  @Post('admin/service-categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  createCategory(@Body() dto: CreateServiceCategoryDto) {
    return this.servicesService.createCategory(dto);
  }

  @Patch('admin/service-categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  updateCategory(@Param('id') id: string, @Body() dto: UpdateServiceCategoryDto) {
    return this.servicesService.updateCategory(id, dto);
  }

  @Audit(AuditAction.DELETE, 'service_category')
  @Delete('admin/service-categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  removeCategory(@Param('id') id: string) {
    return this.servicesService.removeCategory(id);
  }
}
