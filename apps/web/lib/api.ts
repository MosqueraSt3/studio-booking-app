import type { BookingSource, ConsentSource } from './consent-and-source';
import { errorMessage, fetchWithAuth, json, refreshSession, type Session } from './api-client';

export { setAccessToken } from './api-client';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function remove(path: string): Promise<void> {
  const res = await fetchWithAuth(path, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res));
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (body: { email: string; password: string }) =>
    json<Session>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => fetchWithAuth('/auth/logout', { method: 'POST' }),
  refresh: refreshSession,
};

// ─── Bookings ────────────────────────────────────────────────────────────────

export interface BookingSummary {
  id: string;
  staffId: string;
  startsAt: string;
  endsAt: string;
  status: string;
  isRetouch: boolean;
  notes: string | null;
  priceCharged: string;
  depositAmount: string;
  fineAmount: string;
  source?: BookingSource | null;
  sourceCode?: string | null;
  client: { id: string; fullName: string; phone: string | null };
  service: { id: string; name: string; durationMinutes: number };
  staff?: { user: { fullName: string } };
}

export const bookingsApi = {
  today: (date?: string) => json<BookingSummary[]>(`/admin/bookings/today${date ? `?date=${date}` : ''}`),
  list: (from: string, to: string, staffId?: string) => {
    const params = new URLSearchParams({ from, to });
    if (staffId) params.set('staffId', staffId);
    return json<BookingSummary[]>(`/admin/bookings?${params}`);
  },
  findOne: (id: string) => json<BookingSummary>(`/admin/bookings/${id}`),
  create: (body: {
    clientId: string;
    staffId: string;
    serviceId: string;
    startsAt: string;
    isRetouch?: boolean;
    notes?: string;
    source?: BookingSource;
    sourceCode?: string;
    priceCharged?: number;
    depositAmount?: number;
    fineAmount?: number;
  }) => json<BookingSummary>('/admin/bookings', { method: 'POST', body: JSON.stringify(body) }),
  update: (
    id: string,
    body: {
      staffId?: string;
      serviceId?: string;
      startsAt?: string;
      notes?: string;
      source?: BookingSource | null;
      sourceCode?: string | null;
      priceCharged?: number;
      depositAmount?: number;
      fineAmount?: number;
    },
  ) =>
    json<BookingSummary>(`/admin/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  remove: (id: string) => json<{ id: string }>(`/admin/bookings/${id}`, { method: 'DELETE' }),
  updateStatus: (id: string, body: { status: string; cancellationReason?: string }) =>
    json<BookingSummary>(`/admin/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

// ─── Services ────────────────────────────────────────────────────────────────

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  services: ServiceItem[];
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string;
  retouchPrice: string | null;
  retouchIntervalDays: number | null;
  isActive: boolean;
  requiresPatchTest: boolean;
  /** Listed on the landing page when it is also active. */
  showOnWeb: boolean;
}

export const servicesApi = {
  listAdmin: () => json<ServiceCategory[]>('/admin/services'),
  listPublic: () => json<ServiceCategory[]>('/services'),
  listCategories: () =>
    json<{ id: string; name: string; slug: string }[]>('/admin/service-categories'),
  create: (body: unknown) =>
    json<ServiceItem>('/admin/services', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: unknown) =>
    json<ServiceItem>(`/admin/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  toggle: (id: string) => json<ServiceItem>(`/admin/services/${id}/toggle`, { method: 'PATCH' }),
  remove: (id: string) => remove(`/admin/services/${id}`),
  createCategory: (body: unknown) =>
    json<{ id: string; name: string; slug: string }>('/admin/service-categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCategory: (id: string, body: unknown) =>
    json<{ id: string; name: string; slug: string }>(`/admin/service-categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  removeCategory: (id: string) =>
    remove(`/admin/service-categories/${id}`),
};

// ─── Availability ─────────────────────────────────────────────────────────────

export interface AvailabilitySlot {
  id: string;
  staffId: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  isBlocked: boolean;
  blockReason: string | null;
}

export const availabilityApi = {
  getPublic: (staffId: string, date: string, serviceId: string, duration?: number) =>
    json<AvailabilitySlot[]>(
      `/availability?staffId=${staffId}&date=${date}&serviceId=${serviceId}${duration ? `&duration=${duration}` : ''}`,
    ),
  getAdmin: (staffId: string, from: string, to: string) =>
    json<AvailabilitySlot[]>(`/admin/availability?staffId=${staffId}&from=${from}&to=${to}`),
  bulkCreate: (body: unknown) =>
    json<{ created: number }>('/admin/availability/bulk', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  delete: (id: string) => remove(`/admin/availability/${id}`),
  block: (id: string, body: { isBlocked: boolean; blockReason?: string }) =>
    json<AvailabilitySlot>(`/admin/availability/${id}/block`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

// ─── Clients ──────────────────────────────────────────────────────────────────

export interface ClientSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: string | null;
  favoriteColor: string | null;
  createdAt: string;
  _count: { bookings: number };
  bookings: Array<{ startsAt: string }>;
}

export const clientsApi = {
  list: (params: { search?: string; inactive?: boolean; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.inactive) q.set('inactive', 'true');
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    return json<{ data: ClientSummary[]; total: number; totalPages: number }>(
      `/admin/clients?${q}`,
    );
  },
  findOne: (id: string) => json<unknown>(`/admin/clients/${id}`),
  create: (body: unknown) =>
    json<ClientSummary>('/admin/clients', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: unknown) =>
    json<ClientSummary>(`/admin/clients/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => remove(`/admin/clients/${id}`),
  /** Downloads what the studio stores about her, to answer a request. */
  downloadData: async (id: string) => {
    const res = await fetchWithAuth(`/admin/clients/${id}/data`);
    if (!res.ok) throw new Error(await errorMessage(res));
    saveFile(await res.blob(), 'datos-de-la-clienta.txt');
  },
  updateConsent: (
    id: string,
    body: {
      promotions?: boolean;
      source?: ConsentSource;
      consentFormVersion?: string | null;
      consentFormSignedAt?: string | null;
    },
  ) => json<ClientConsent>(`/admin/clients/${id}/consent`, { method: 'PATCH', body: JSON.stringify(body) }),
  addNote: (clientId: string, body: { content: string }) =>
    json<unknown>(`/admin/clients/${clientId}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getNotes: (clientId: string) => json<unknown[]>(`/admin/clients/${clientId}/notes`),
};

// ─── Staff ────────────────────────────────────────────────────────────────────

/** What any professional may know of another: enough to choose who takes a booking. */
export interface StaffSummary {
  id: string;
  isActive: boolean;
  user: { fullName: string };
  staffServices: Array<{ serviceId: string }>;
}

export interface StaffMember extends StaffSummary {
  bio: string | null;
  instagramUrl: string | null;
  displayOrder: number;
  isPartner: boolean;
  commissionPct: string | null;
  user: { id: string; fullName: string; email: string; phone: string | null };
}

export const staffApi = {
  list: () => json<StaffMember[]>('/admin/staff'),
  directory: () => json<StaffSummary[]>('/admin/staff/directory'),
  findOne: (id: string) => json<StaffMember>(`/admin/staff/${id}`),
  create: (body: unknown) => json<StaffMember>('/admin/staff', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<{ fullName: string; phone: string; bio: string; instagramUrl: string; isActive: boolean; displayOrder: number; isPartner: boolean; commissionPct: number | null }>) =>
    json<StaffMember>(`/admin/staff/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => remove(`/admin/staff/${id}`),
  setServices: (id: string, serviceIds: string[]) =>
    json<StaffMember>(`/admin/staff/${id}/services`, {
      method: 'PUT',
      body: JSON.stringify({ serviceIds }),
    }),
};

// ─── Finance ──────────────────────────────────────────────────────────────────

export interface DailyIncomeEntry {
  id: string;
  staffId: string;
  date: string;
  amount: string;
  staff: { id: string; isPartner: boolean; commissionPct: string | null; user: { fullName: string } };
}

export interface ReportExpense {
  id: string;
  reportId: string;
  name: string;
  amount: string;
}

export interface ReportConfig {
  savingsPct: string;
  reinvestmentPct: string;
  suppliesPct: string;
  suppliesBalance: string;
  suppliesDeductions: string;
  ownerDeductions: string;
  ownerCarryForward: string;
  staffPaid: boolean;
  ownerWithdrawn: string;
}

export interface FinancialSummary {
  staffTotals: Array<{ id: string; name: string; isPartner: boolean; commissionPct: number; total: number }>;
  totalBruto: number;
  staffPayments: Array<{ id: string; name: string; total: number; commissionPct: number; payment: number }>;
  totalStaffPayments: number;
  totalAfterPayments: number;
  totalExpenses: number;
  totalNeto: number;
  savingsPct: number;
  savings: number;
  reinvestmentPct: number;
  reinvestment: number;
  suppliesPct: number;
  ownerPct: number;
  suppliesAllocation: number;
  suppliesBalance: number;
  suppliesDeductions: number;
  suppliesFinal: number;
  ownerSalaryBase: number;
  ownerDeductions: number;
  ownerCarryForward: number;
  ownerSalaryNet: number;
}

export interface FinancialReport {
  id: string;
  year: number;
  month: number;
  period: number;
  notes: string | null;
  entries: DailyIncomeEntry[];
  expenses: ReportExpense[];
  config: ReportConfig | null;
  summary: FinancialSummary;
}

export interface FinanceTotals {
  totalBruto: number;
  totalStaffPayments: number;
  totalExpenses: number;
  totalNeto: number;
  savings: number;
  reinvestment: number;
  suppliesAllocation: number;
  ownerSalaryBase: number;
  ownerSalaryNet: number;
  staffPaymentsPct: number;
  expensesPct: number;
  netMarginPct: number;
}

export interface AnnualMonth extends FinanceTotals {
  month: number;
  quarter: number;
  periods: number[];
  momGrowthPct: number | null;
  prevYearBruto: number;
  yoyGrowthPct: number | null;
}

export interface AnnualQuarter extends FinanceTotals {
  quarter: number;
  monthsWithData: number;
  prevYearBruto: number;
  yoyGrowthPct: number | null;
}

export interface AnnualOverview {
  year: number;
  months: AnnualMonth[];
  quarters: AnnualQuarter[];
  totals: FinanceTotals & {
    monthsWithData: number;
    avgMonthlyBruto: number;
    prevYearBruto: number;
    yoyGrowthPct: number | null;
  };
  staff: Array<{ id: string; name: string; isPartner: boolean; total: number; payment: number; sharePct: number }>;
}

export interface MyIncomePeriod {
  month: number;
  period: number;
  total: number;
  payment: number | null;
  days: Array<{ date: string; amount: number }>;
}

export interface MyIncome {
  year: number;
  isPartner: boolean;
  commissionPct: number;
  total: number;
  totalPayment: number;
  periods: MyIncomePeriod[];
}

export type BalanceSection = 'CURRENT_ASSET' | 'FIXED_ASSET' | 'CURRENT_LIABILITY' | 'LONG_TERM_LIABILITY';

export interface BalanceLine {
  section: BalanceSection;
  name: string;
  amount: number;
}

export interface BalanceTotals {
  currentAssets: number;
  fixedAssets: number;
  assets: number;
  currentLiabilities: number;
  longTermLiabilities: number;
  liabilities: number;
  equity: number;
}

export type Pocket = 'SAVINGS' | 'REINVESTMENT' | 'SUPPLIES' | 'SALARY' | 'AVAILABLE';

export interface PocketMovement {
  id: string;
  date: string;
  pocket: Pocket;
  kind: 'IN' | 'OUT';
  amount: number;
  note: string | null;
  isEquipment: boolean;
}

export interface BalanceSheet {
  year: number;
  month: number;
  /** False when the month was never saved: `lines` then comes from `copiedFrom` or the starting lines. */
  saved: boolean;
  notes: string;
  updatedAt: string | null;
  copiedFrom: { year: number; month: number } | null;
  lines: BalanceLine[];
  /** Computed by the app from the fortnights and the pockets; empty until there is an opening balance. */
  autoLines: BalanceLine[];
  totals: BalanceTotals;
  previous: { year: number; month: number; totals: BalanceTotals } | null;
  monthResult: { net: number; staffPayments: number; suppliesFund: number | null };
  trend: Array<BalanceTotals & { month: number }>;
  pockets: {
    /** Day of the opening balance, YYYY-MM-DD, or null when there is none yet. */
    start: string | null;
    opening: Record<Pocket, number> | null;
    /** Null when the month ends before the opening balance. */
    balances: Record<Pocket, number> | null;
    movements: PocketMovement[];
  };
}

export const financeApi = {
  balance: (year: number, month: number) => json<BalanceSheet>(`/admin/finance/balance?year=${year}&month=${month}`),
  saveBalance: (body: { year: number; month: number; items: BalanceLine[]; notes: string }) =>
    json<BalanceSheet>('/admin/finance/balance', { method: 'PUT', body: JSON.stringify(body) }),
  setPocketOpening: (date: string, balances: Record<Pocket, number>) =>
    json<{ ok: true }>('/admin/finance/pockets/opening', { method: 'PUT', body: JSON.stringify({ date, balances }) }),
  addPocketMovement: (body: Omit<PocketMovement, 'id' | 'note'> & { note: string }) =>
    json<PocketMovement>('/admin/finance/pockets/movements', { method: 'POST', body: JSON.stringify(body) }),
  removePocketMovement: (id: string) => json<{ ok: true }>(`/admin/finance/pockets/movements/${id}`, { method: 'DELETE' }),
  /** The signed-in professional's own income per fortnight (the only finance route STAFF can use). */
  myIncome: (year: number) => json<MyIncome>(`/admin/finance/my-income?year=${year}`),

  annualOverview: (year: number) =>
    json<AnnualOverview>(`/admin/finance/annual?year=${year}`),


  ensureReport: (year: number, month: number, period: number) =>
    json<FinancialReport>(`/admin/finance/reports/ensure?year=${year}&month=${month}&period=${period}`),

  updateNotes: (id: string, notes: string) =>
    json<FinancialReport>(`/admin/finance/reports/${id}/notes`, { method: 'PATCH', body: JSON.stringify({ notes }) }),

  upsertEntries: (id: string, entries: Array<{ staffId: string; date: string; amount: number }>) =>
    json<FinancialReport>(`/admin/finance/reports/${id}/entries`, { method: 'PUT', body: JSON.stringify({ entries }) }),

  replaceExpenses: (id: string, expenses: Array<{ name: string; amount: number }>) =>
    json<FinancialReport>(`/admin/finance/reports/${id}/expenses`, { method: 'PUT', body: JSON.stringify({ expenses }) }),

  updateConfig: (id: string, body: Partial<{ savingsPct: number; reinvestmentPct: number; suppliesPct: number; suppliesBalance: number; suppliesDeductions: number; ownerDeductions: number; ownerCarryForward: number; staffPaid: boolean; ownerWithdrawn: number }>) =>
    json<FinancialReport>(`/admin/finance/reports/${id}/config`, { method: 'PATCH', body: JSON.stringify(body) }),

  bookingsPreview: (year: number, month: number, period: number) =>
    json<Record<string, Record<string, number>>>(`/admin/finance/bookings-preview?year=${year}&month=${month}&period=${period}`),
};

// ─── Audit log ────────────────────────────────────────────────────────────────

export interface AuditEvent {
  id: string;
  action: 'LOGIN' | 'LOGIN_FAILED' | 'EXPORT' | 'CREATE' | 'UPDATE' | 'DELETE';
  entity: string;
  entityId: string | null;
  ip: string | null;
  detail: { fields?: string[]; values?: Record<string, number | boolean>; from?: string; to?: string } | null;
  createdAt: string;
  userName: string | null;
  label: string | null;
}

export const auditApi = {
  failedLogins: () => json<{ count: number }>('/admin/audit-events/failed-logins'),
  list: (page: number) => json<{ events: AuditEvent[]; hasMore: boolean }>(`/admin/audit-events?page=${page}`),
};

// ─── Stats ────────────────────────────────────────────────────────────────────

export interface Stats {
  bookings_this_week: number;
  revenue_this_month: number;
  no_show_rate_this_month: number;
  upcoming_today: number;
}

export interface ServiceStat {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  isRetouch: boolean;
  bookings: number;
  completed: number;
  retouches: number;
  revenue: number;
}

export interface SourceStat {
  source: BookingSource | null;
  bookings: number;
  newClients: number;
}

export interface ClientConsent {
  promotionsConsent: boolean;
  promotionsConsentAt: string | null;
  promotionsConsentSource: ConsentSource | null;
  promotionsRevokedAt: string | null;
  consentFormVersion: string | null;
  consentFormSignedAt: string | null;
}

export type FollowUpBucket = 'due' | 'at_risk' | 'lost';

export interface ClientActivity {
  range: { from: string; to: string; prevFrom: string; prevTo: string };
  summary: {
    activeClients: number;
    newClients: number;
    returningClients: number;
    visits: number;
    revenue: number;
    avgTicket: number;
    avgVisitsPerClient: number;
    medianReturnDays: number | null;
    prevActiveClients: number;
    retainedClients: number;
    retentionPct: number | null;
    cancelled: number;
    noShow: number;
    cancellationPct: number | null;
    noShowPct: number | null;
  };
  trend: Array<{ month: string; newClients: number; returningClients: number; visits: number }>;
  loyalty: Array<{ label: string; clients: number }>;
  topClients: Array<{ id: string; name: string; visits: number; revenue: number; lastVisit: string; isNew: boolean }>;
  followUp: Array<{
    id: string;
    name: string;
    phone: string | null;
    promotions: boolean;
    consentForm: string | null;
    lastVisit: string;
    daysSince: number;
    lastServices: string[];
    totalVisits: number;
    /** The client's retouch cycle in days, from the services of their last visit. */
    cycleDays: number;
    bucket: FollowUpBucket;
    lastContactAt: string | null;
    permissionAskedAt: string | null;
  }>;
  thresholds: { defaultCycle: number; atRiskAfterDue: number; lostAfterDue: number };
}

export type ContactType = 'REMINDER' | 'PERMISSION' | 'OFFER';

export interface ContactSetup {
  templates: Record<ContactType, string>;
  /** Whether Ley 2300 allows a promotional message right now, and why not. */
  window: { open: boolean; reason?: string };
}

export const contactsApi = {
  setup: () => json<ContactSetup>('/admin/contacts/setup'),
  updateTemplate: (type: ContactType, body: string) =>
    json<unknown>(`/admin/contacts/templates/${type}`, { method: 'PUT', body: JSON.stringify({ body }) }),
  record: (clientId: string, type: ContactType) =>
    json<unknown>(`/admin/clients/${clientId}/contacts`, { method: 'POST', body: JSON.stringify({ type }) }),
};

export const statsApi = {
  get: () => json<Stats>('/admin/stats'),
  getClientActivity: (from: string, to: string) =>
    json<ClientActivity>(`/admin/stats/clients?from=${from}&to=${to}`),
  getServiceStats: (from: string, to: string) =>
    json<ServiceStat[]>(`/admin/stats/services?from=${from}&to=${to}`),
  getSourceStats: (from: string, to: string) =>
    json<SourceStat[]>(`/admin/stats/sources?from=${from}&to=${to}`),
};

// ─── Exports ──────────────────────────────────────────────────────────────────

export type ExportDataset =
  | 'bookings'
  | 'clients'
  | 'finance-quincenas'
  | 'finance-monthly'
  | 'finance-daily-income'
  | 'finance-expenses';

export const exportsApi = {
  /** Downloads a CSV dataset; goes through fetchWithAuth because the endpoint needs the Bearer token */
  downloadCsv: async (dataset: ExportDataset, from: string, to: string) => {
    const res = await fetchWithAuth(`/admin/exports/${dataset}?from=${from}&to=${to}`);
    if (!res.ok) throw new Error(await errorMessage(res));
    saveFile(await res.blob(), `${dataset}_${from}_${to}.csv`);
  },
};

// ─── Client survey ───────────────────────────────────────────────────────────

export type SurveyState = 'open' | 'answered' | 'expired';

export interface PublicSurvey {
  serviceName: string;
  date: string;
  state: SurveyState;
}

export interface SurveyLink {
  url: string;
  state: SurveyState;
  rating: number | null;
  openUntil: string;
}

/** Public endpoints: the client opens the survey without logging in, so no token or cookies. */
async function publicJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(err.message) ? err.message.join(' · ') : err.message;
    throw new Error(res.status === 429 ? 'Demasiados intentos, espera un minuto' : (msg ?? `Error ${res.status}`));
  }
  return res.json() as Promise<T>;
}

export const surveyApi = {
  describe: (token: string) => publicJson<PublicSurvey>(`/surveys/${encodeURIComponent(token)}`),
  submit: (token: string, body: { rating: number; comment?: string; consent: boolean; promotions: boolean }) =>
    publicJson<{ state: SurveyState }>(`/surveys/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Admin: the link for a completed booking (created the first time). */
  link: (bookingId: string) => json<SurveyLink>(`/admin/bookings/${bookingId}/survey`, { method: 'POST' }),
};
