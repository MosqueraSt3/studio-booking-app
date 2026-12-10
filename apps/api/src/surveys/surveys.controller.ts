import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { UserRole } from '@studio/types';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { SurveysService } from './surveys.service';
import { SubmitSurveyDto } from './dto/submit-survey.dto';

@ApiTags('surveys')
@Controller()
export class SurveysController {
  constructor(private readonly surveysService: SurveysService) {}

  @Post('admin/bookings/:id/survey')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiBearerAuth()
  link(@Param('id') id: string) {
    return this.surveysService.linkForBooking(id);
  }

  // Public routes: the client opens them from the link, without logging in.
  @Get('surveys/:token')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  describe(@Param('token') token: string) {
    return this.surveysService.describe(token);
  }

  @Post('surveys/:token')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  submit(@Param('token') token: string, @Body() dto: SubmitSurveyDto) {
    return this.surveysService.submit(token, dto);
  }
}
