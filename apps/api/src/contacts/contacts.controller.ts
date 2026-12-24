import { Body, Controller, Get, Param, ParseEnumPipe, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ContactType, User, UserRole } from '@studio/types';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ContactsService } from './contacts.service';
import { CreateContactDto, UpdateTemplateDto } from './dto/contact.dto';

@ApiTags('contacts')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STAFF)
@ApiBearerAuth()
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get('contacts/setup')
  setup() {
    return this.contactsService.setup();
  }

  @Put('contacts/templates/:type')
  @Roles(UserRole.ADMIN)
  updateTemplate(@Param('type', new ParseEnumPipe(ContactType)) type: ContactType, @Body() dto: UpdateTemplateDto) {
    return this.contactsService.updateTemplate(type, dto.body.trim());
  }

  @Post('clients/:id/contacts')
  record(@Param('id') id: string, @Body() dto: CreateContactDto, @CurrentUser() user: User) {
    return this.contactsService.record(id, dto.type, user.id);
  }
}
