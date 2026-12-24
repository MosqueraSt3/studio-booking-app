// Labels for the promotions consent (Ley 1581) and the booking source (how the client heard of us).

export type ConsentSource = 'CONSENTIMIENTO_FISICO' | 'WHATSAPP' | 'ENCUESTA';

export const CONSENT_SOURCE_LABELS: Record<ConsentSource, string> = {
  CONSENTIMIENTO_FISICO: 'Consentimiento firmado (v02)',
  WHATSAPP: 'Respuesta por WhatsApp',
  ENCUESTA: 'Encuesta de satisfacción',
};

export const CONSENT_FORM_VERSIONS = ['v01', 'v02'] as const;

export type BookingSource =
  | 'INSTAGRAM_VIDEO'
  | 'INSTAGRAM_OTHER'
  | 'TIKTOK'
  | 'FACEBOOK'
  | 'WEBSITE'
  | 'WHATSAPP_STATUS'
  | 'REFERRAL'
  | 'GOOGLE'
  | 'WALK_IN'
  | 'RETURNING'
  | 'OTHER';

export const BOOKING_SOURCE_LABELS: Record<BookingSource, string> = {
  INSTAGRAM_VIDEO: 'Instagram (video)',
  INSTAGRAM_OTHER: 'Instagram (otro)',
  TIKTOK: 'TikTok',
  FACEBOOK: 'Facebook',
  WEBSITE: 'Página web',
  WHATSAPP_STATUS: 'Estado de WhatsApp',
  REFERRAL: 'Voz a voz (recomendación)',
  GOOGLE: 'Google',
  WALK_IN: 'Pasaba por el estudio',
  RETURNING: 'Clienta frecuente',
  OTHER: 'Otro',
};

export const BOOKING_SOURCES = Object.keys(BOOKING_SOURCE_LABELS) as BookingSource[];
