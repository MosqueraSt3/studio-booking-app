import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { CreateClientNoteDto } from './dto/create-client-note.dto';
import { ClientListQueryDto } from './dto/client-list-query.dto';
import { UpdateConsentDto } from './dto/update-consent.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User, UserRole } from '@studio/types';
import { AuditAction } from '@studio/db';
import { Audit } from '../audit/audit.decorator';

@ApiTags('clients')
@Controller('admin/clients')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STAFF)
@ApiBearerAuth()
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  list(@Query() query: ClientListQueryDto) {
    return this.clientsService.list(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.clientsService.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateClientDto) {
    return this.clientsService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.clientsService.update(id, dto);
  }

  @Patch(':id/consent')
  updateConsent(@Param('id') id: string, @Body() dto: UpdateConsentDto, @CurrentUser() user: User) {
    return this.clientsService.updateConsent(id, dto, user);
  }

  /** What the studio stores about her, to answer a request. */
  @Audit(AuditAction.EXPORT, 'client')
  @Get(':id/data')
  @Roles(UserRole.ADMIN)
  @Header('Content-Type', 'text/plain; charset=utf-8')
  dataReport(@Param('id') id: string, @CurrentUser() user: User) {
    return this.clientsService.dataReport(id, user);
  }

  @Audit(AuditAction.DELETE, 'client')
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.clientsService.remove(id);
  }

  @Post(':id/notes')
  addNote(
    @Param('id') clientId: string,
    @Body() dto: CreateClientNoteDto,
    @CurrentUser() user: User,
  ) {
    return this.clientsService.addNote(clientId, user.id, dto);
  }

  @Get(':id/notes')
  getNotes(@Param('id') clientId: string, @CurrentUser() user: User) {
    return this.clientsService.getNotes(clientId, user);
  }
}
