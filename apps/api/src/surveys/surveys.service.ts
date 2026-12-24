import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BookingStatus, ConsentSource } from '@studio/types';
import { PrismaService } from '../prisma/prisma.service';
import { env } from '../config/env';
import { dayKey, shiftDay } from '../common/utils/studio-time';
import { promotionsGrant } from '../clients/promotions-consent';
import { SubmitSurveyDto } from './dto/submit-survey.dto';

/** Days after the appointment during which the survey link accepts an answer. */
export const SURVEY_OPEN_DAYS = 30;

export type SurveyState = 'open' | 'answered' | 'expired';

@Injectable()
export class SurveysService {
  constructor(private readonly prisma: PrismaService) {}

  /** Admin: the survey link for a completed booking, created the first time it is asked for. */
  async linkForBooking(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new NotFoundException('No se encontró la cita');
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('La encuesta solo se envía para citas completadas');
    }
    const token =
      booking.surveyToken ??
      (
        await this.prisma.booking.update({
          where: { id: bookingId },
          data: { surveyToken: randomBytes(18).toString('base64url') },
        })
      ).surveyToken!;
    const review = await this.prisma.review.findUnique({ where: { bookingId } });
    return {
      url: `${env.NEXT_PUBLIC_APP_URL}/encuesta/${token}`,
      state: this.state(booking.startsAt, review !== null),
      rating: review?.rating ?? null,
      openUntil: this.openUntil(booking.startsAt),
    };
  }

  /** Public: what the survey page shows. No client data, only the service and the day. */
  async describe(token: string) {
    const booking = await this.findByToken(token);
    const review = await this.prisma.review.findUnique({ where: { bookingId: booking.id } });
    return {
      serviceName: booking.service.name,
      date: dayKey(booking.startsAt),
      state: this.state(booking.startsAt, review !== null),
    };
  }

  /** Public: save the client's answer, once per booking, and the promotions authorisation if she gives it. */
  async submit(token: string, dto: SubmitSurveyDto) {
    const booking = await this.findByToken(token);
    if (this.state(booking.startsAt, false) === 'expired') {
      throw new GoneException('Esta encuesta ya cerró');
    }
    const comment = dto.comment?.trim();
    try {
      // Both or neither: a repeated answer is rejected by the review and grants nothing
      await this.prisma.$transaction(async (tx) => {
        await tx.review.create({
          data: {
            clientId: booking.clientId,
            staffId: booking.staffId,
            bookingId: booking.id,
            rating: dto.rating,
            comment: comment ? comment : null,
            // Answers are private feedback for the studio, never published.
            isVisible: false,
            consentAt: new Date(),
          },
        });
        if (dto.promotions) {
          // Only if she had not authorised yet, so the first proof is kept
          await tx.user.updateMany({
            where: { id: booking.clientId, promotionsConsent: false, anonymizedAt: null },
            data: promotionsGrant(ConsentSource.ENCUESTA),
          });
        }
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Esta encuesta ya fue respondida');
      }
      throw e;
    }
    return { state: 'answered' as SurveyState };
  }

  private async findByToken(token: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { surveyToken: token },
      include: { service: { select: { name: true } } },
    });
    if (!booking || booking.status !== BookingStatus.COMPLETED) {
      throw new NotFoundException('Encuesta no encontrada');
    }
    return booking;
  }

  private openUntil(startsAt: Date) {
    return shiftDay(dayKey(startsAt), SURVEY_OPEN_DAYS);
  }

  private state(startsAt: Date, answered: boolean): SurveyState {
    if (answered) return 'answered';
    return dayKey(new Date()) > this.openUntil(startsAt) ? 'expired' : 'open';
  }
}
