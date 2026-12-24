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
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { SetServicesDto } from './dto/set-services.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';
import { AuditAction } from '@studio/db';
import { Audit } from '../audit/audit.decorator';

@ApiTags('staff')
@Controller('admin/staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  list() {
    return this.staffService.list();
  }

  /** What the agenda needs to choose a professional. STAFF may read it: no emails, phones nor commissions. */
  @Get('directory')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  directory() {
    return this.staffService.directory();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.staffService.findOne(id);
  }

  @Audit(AuditAction.CREATE, 'staff')
  @Post()
  create(@Body() dto: CreateStaffDto) {
    return this.staffService.create(dto);
  }

  @Audit(AuditAction.UPDATE, 'staff')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStaffDto) {
    return this.staffService.update(id, dto);
  }

  @Audit(AuditAction.DELETE, 'staff')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.staffService.remove(id);
  }

  @Audit(AuditAction.UPDATE, 'staff')
  @Put(':id/services')
  setServices(@Param('id') id: string, @Body() dto: SetServicesDto) {
    return this.staffService.setServices(id, dto);
  }
}
