import { dayKey, timeKey } from '../common/utils/studio-time';

interface ClientData {
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: Date | null;
  favoriteColor: string | null;
  createdAt: Date;
  promotionsConsent: boolean;
  promotionsConsentAt: Date | null;
  promotionsRevokedAt: Date | null;
  consentFormVersion: string | null;
  consentFormSignedAt: Date | null;
  bookings: Array<{ startsAt: Date; status: string; priceCharged: unknown; notes: string | null; service: { name: string } }>;
  clientNotes: Array<{ createdAt: Date; content: string }>;
  reviews: Array<{ rating: number; comment: string | null; createdAt: Date }>;
  contacts?: Array<{ type: string; sentAt: Date }>;
}

const STATUS: Record<string, string> = {
  PENDING: 'pendiente',
  CONFIRMED: 'confirmada',
  COMPLETED: 'completada',
  CANCELLED: 'cancelada',
  NO_SHOW: 'no asistió',
};

const CONTACT: Record<string, string> = {
  REMINDER: 'recordatorio de retoque',
  PERMISSION: 'solicitud de permiso para promociones',
  OFFER: 'promoción',
};

const orNone = (value: string | null) => value ?? 'no registrado';
/** Birth and signature dates have no time: they are stored at midnight UTC. */
const plainDate = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : 'no registrada');
const list = (lines: string[]) => (lines.length ? lines.map((line) => `- ${line}`) : ['Nada registrado.']);

/** Everything the studio stores about one client, in plain text, to answer her request (Ley 1581, art. 14). */
export const clientDataReport = (c: ClientData, now = new Date()): string =>
  [
    'NATALIA VÁSQUEZ STUDIO',
    `Datos personales registrados, al ${dayKey(now)}`,
    '',
    'DATOS BÁSICOS',
    `Nombre: ${c.fullName}`,
    `Correo: ${c.email}`,
    `Teléfono: ${orNone(c.phone || null)}`,
    `Fecha de nacimiento: ${plainDate(c.birthDate)}`,
    `Color favorito: ${orNone(c.favoriteColor)}`,
    `Registrada el: ${dayKey(c.createdAt)}`,
    '',
    'AUTORIZACIONES',
    `Consentimiento firmado: ${c.consentFormVersion ? `versión ${c.consentFormVersion}, ${plainDate(c.consentFormSignedAt)}` : 'no registrado en la app'}`,
    `Promociones: ${c.promotionsConsent ? 'autorizadas' : 'no autorizadas'}${
      c.promotionsConsentAt ? ` (autorizó el ${dayKey(c.promotionsConsentAt)})` : ''
    }${c.promotionsRevokedAt ? ` (retiró la autorización el ${dayKey(c.promotionsRevokedAt)})` : ''}`,
    '',
    'CITAS',
    ...list(
      c.bookings.map(
        (b) =>
          `${dayKey(b.startsAt)} ${timeKey(b.startsAt)}: ${b.service.name}, ${STATUS[b.status] ?? b.status}, $${Number(b.priceCharged)}${
            b.notes ? `. Nota: ${b.notes}` : ''
          }`,
      ),
    ),
    '',
    'NOTAS',
    ...list(c.clientNotes.map((n) => `${dayKey(n.createdAt)}: ${n.content}`)),
    '',
    'ENCUESTAS',
    ...list(c.reviews.map((r) => `${dayKey(r.createdAt)}: ${r.rating} de 5${r.comment ? `. ${r.comment}` : ''}`)),
    '',
    'MENSAJES POR WHATSAPP',
    ...list((c.contacts ?? []).map((k) => `${dayKey(k.sentAt)}: ${CONTACT[k.type] ?? k.type}`)),
    '',
  ].join('\n');
