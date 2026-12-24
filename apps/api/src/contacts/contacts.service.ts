import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ContactType, UserRole } from '@studio/types';
import { PrismaService } from '../prisma/prisma.service';
import { allowedTypes, contactWindow } from './contact-rules';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The texts and whether the hours allow sending now, so the screen can warn before opening WhatsApp. */
  async setup() {
    const templates = await this.prisma.messageTemplate.findMany();
    return {
      templates: Object.fromEntries(templates.map((t) => [t.type, t.body])) as Record<ContactType, string>,
      window: contactWindow(),
    };
  }

  updateTemplate(type: ContactType, body: string) {
    return this.prisma.messageTemplate.upsert({ where: { type }, update: { body }, create: { type, body } });
  }

  /** Records that a message was opened for her. Refuses what her authorisations do not allow. */
  async record(clientId: string, type: ContactType, sentById: string) {
    const client = await this.prisma.user.findUnique({
      where: { id: clientId },
      select: { role: true, anonymizedAt: true, promotionsConsent: true, consentFormVersion: true },
    });
    if (!client || client.role !== UserRole.CLIENT || client.anonymizedAt) throw new NotFoundException('No se encontró la clienta');

    const asked = await this.prisma.clientContact.findFirst({ where: { clientId, type: ContactType.PERMISSION } });
    const allowed = allowedTypes({
      promotions: client.promotionsConsent,
      consentForm: client.consentFormVersion,
      permissionAskedAt: asked?.sentAt ?? null,
    });
    if (!allowed.includes(type)) throw new BadRequestException('Ese mensaje no está permitido para esta clienta');

    return this.prisma.clientContact.create({ data: { clientId, type, sentById } });
  }
}
