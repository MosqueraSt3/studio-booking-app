import { z } from 'zod';

// ─── Auth ────────────────────────────────────────────────────────────────────

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});
export type LoginDto = z.infer<typeof LoginSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().optional(),
});

// ─── Services ────────────────────────────────────────────────────────────────

export const CreateServiceCategorySchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  displayOrder: z.number().int().min(0).default(0),
});
export type CreateServiceCategoryDto = z.infer<typeof CreateServiceCategorySchema>;

export const CreateServiceSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  durationMinutes: z.number().int().min(15).max(480),
  price: z.number().positive(),
  retouchIntervalDays: z.number().int().min(1).max(730).nullable().optional(),
  requiresPatchTest: z.boolean().default(false),
  isActive: z.boolean().default(true),
  showOnWeb: z.boolean().default(true),
});
export type CreateServiceDto = z.infer<typeof CreateServiceSchema>;

export const UpdateServiceSchema = CreateServiceSchema.partial();
export type UpdateServiceDto = z.infer<typeof UpdateServiceSchema>;

// ─── Availability ─────────────────────────────────────────────────────────────

export const BulkCreateAvailabilitySchema = z.object({
  staffId: z.string().uuid(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  daysOfWeek: z.array(z.number().int().min(0).max(6)),
});
export type BulkCreateAvailabilityDto = z.infer<typeof BulkCreateAvailabilitySchema>;

export const BlockSlotSchema = z.object({
  isBlocked: z.boolean(),
  blockReason: z.string().max(500).optional(),
});
export type BlockSlotDto = z.infer<typeof BlockSlotSchema>;

// ─── Bookings ─────────────────────────────────────────────────────────────────

export const CreateBookingSchema = z.object({
  clientId: z.string().uuid(),
  staffId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime(),
  notes: z.string().max(2000).optional(),
});
export type CreateBookingDto = z.infer<typeof CreateBookingSchema>;

export const UpdateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  cancellationReason: z.string().max(1000).optional(),
});
export type UpdateBookingStatusDto = z.infer<typeof UpdateBookingStatusSchema>;

// ─── Clients ──────────────────────────────────────────────────────────────────

export const CreateClientSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(200),
  phone: z.string().max(20).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  favoriteColor: z.string().max(50).nullable().optional(),
  password: z.string().min(12).max(72).optional(),
});
export type CreateClientDto = z.infer<typeof CreateClientSchema>;

export const UpdateClientSchema = CreateClientSchema.partial().omit({ password: true });
export type UpdateClientDto = z.infer<typeof UpdateClientSchema>;

export const CreateClientNoteSchema = z.object({
  content: z.string().min(1).max(5000),
});
export type CreateClientNoteDto = z.infer<typeof CreateClientNoteSchema>;

export const ClientListQuerySchema = z.object({
  search: z.string().optional(),
  inactive: z.literal('true').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ClientListQueryDto = z.infer<typeof ClientListQuerySchema>;

// ─── WhatsApp contacts ───────────────────────────────────────────────────────

export const ContactTypeSchema = z.enum(['REMINDER', 'PERMISSION', 'OFFER']);
export const CreateContactSchema = z.object({ type: ContactTypeSchema });
export const UpdateTemplateSchema = z.object({ body: z.string().trim().min(10).max(1000) });
export type CreateContactDto = z.infer<typeof CreateContactSchema>;
export type UpdateTemplateDto = z.infer<typeof UpdateTemplateSchema>;

// ─── Client survey ───────────────────────────────────────────────────────────

export const SubmitSurveySchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
  consent: z.literal(true),
  promotions: z.boolean().optional(),
});
export type SubmitSurveyDto = z.infer<typeof SubmitSurveySchema>;

// ─── Finance ─────────────────────────────────────────────────────────────────

const amount = z.number().min(0).max(1_000_000_000);
const percentage = z.number().min(0).max(100);

export const UpsertEntriesSchema = z.object({
  entries: z.array(z.object({ staffId: z.string().uuid(), date: z.string().date(), amount })).max(1000),
});

export const ReplaceExpensesSchema = z.object({
  expenses: z.array(z.object({ name: z.string().min(1).max(200), amount })).max(200),
});

export const UpdateReportConfigSchema = z
  .object({
    savingsPct: percentage,
    reinvestmentPct: percentage,
    suppliesPct: percentage,
    suppliesBalance: amount,
    suppliesDeductions: amount,
    ownerDeductions: amount,
    ownerCarryForward: amount,
  })
  .partial();
