export enum UserRole {
  CLIENT = 'CLIENT',
  STAFF = 'STAFF',
  ADMIN = 'ADMIN',
}

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW',
}

export enum ConsentSource {
  CONSENTIMIENTO_FISICO = 'CONSENTIMIENTO_FISICO',
  WHATSAPP = 'WHATSAPP',
  ENCUESTA = 'ENCUESTA',
}

export enum ContactType {
  REMINDER = 'REMINDER',
  PERMISSION = 'PERMISSION',
  OFFER = 'OFFER',
}

export enum BookingSource {
  INSTAGRAM_VIDEO = 'INSTAGRAM_VIDEO',
  INSTAGRAM_OTHER = 'INSTAGRAM_OTHER',
  TIKTOK = 'TIKTOK',
  FACEBOOK = 'FACEBOOK',
  WEBSITE = 'WEBSITE',
  WHATSAPP_STATUS = 'WHATSAPP_STATUS',
  REFERRAL = 'REFERRAL',
  GOOGLE = 'GOOGLE',
  WALK_IN = 'WALK_IN',
  RETURNING = 'RETURNING',
  OTHER = 'OTHER',
}

export enum ReminderChannel {
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

export enum ReminderStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  birthDate: Date | null;
  favoriteColor: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Staff {
  id: string;
  userId: string;
  bio: string | null;
  instagramUrl: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
  user?: User;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Service {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  /** Days until the client is due for a retouch; null when not tracked. */
  retouchIntervalDays: number | null;
  requiresPatchTest: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category?: ServiceCategory;
}

export interface AvailabilitySlot {
  id: string;
  staffId: string;
  slotDate: Date;
  startTime: string;
  endTime: string;
  isBlocked: boolean;
  blockReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Booking {
  id: string;
  clientId: string;
  staffId: string;
  serviceId: string;
  startsAt: Date;
  endsAt: Date;
  status: BookingStatus;
  notes: string | null;
  priceCharged: number;
  cancellationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  client?: User;
  staff?: Staff;
  service?: Service;
}

export interface BookingReminder {
  id: string;
  bookingId: string;
  channel: ReminderChannel;
  status: ReminderStatus;
  scheduledAt: Date;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ClientNote {
  id: string;
  clientId: string;
  staffId: string;
  content: string;
  isPrivate: boolean;
  createdAt: Date;
  updatedAt: Date;
  staff?: Staff;
}

export interface NotificationPreferences {
  id: string;
  userId: string;
  emailReminders: boolean;
  whatsappReminders: boolean;
  smsReminders: boolean;
  reminderHoursBefore: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
