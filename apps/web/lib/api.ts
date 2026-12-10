const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

async function fetchWithAuth(path: string, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && accessToken) {
    const refresh = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refresh.ok) {
      const data = (await refresh.json()) as { accessToken: string };
      accessToken = data.accessToken;
      headers['Authorization'] = `Bearer ${accessToken}`;
      return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });
    } else {
      accessToken = null;
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
  }

  return res;
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(path, init);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(err.message)
      ? err.message.join(' · ')
      : (err.message ?? `Request failed: ${res.status}`);
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (body: { email: string; password: string }) =>
    json<{ accessToken: string; user: { id: string; email: string; fullName: string; role: string } }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  logout: () => fetchWithAuth('/auth/logout', { method: 'POST' }),
  silentRefresh: async (): Promise<{ accessToken: string; user: { id: string; email: string; fullName: string; role: string } } | null> => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
      if (!res.ok) return null;
      const data = (await res.json()) as { accessToken: string; user: { id: string; email: string; fullName: string; role: string } };
      accessToken = data.accessToken;
      return data;
    } catch {
      return null;
    }
  },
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
    priceCharged?: number;
    depositAmount?: number;
    fineAmount?: number;
  }) => json<BookingSummary>('/admin/bookings', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: { staffId?: string; startsAt?: string; notes?: string; priceCharged?: number; depositAmount?: number; fineAmount?: number }) =>
    json<BookingSummary>(`/admin/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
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
  remove: (id: string) => fetchWithAuth(`/admin/services/${id}`, { method: 'DELETE' }),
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
    fetchWithAuth(`/admin/service-categories/${id}`, { method: 'DELETE' }),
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
  delete: (id: string) => fetchWithAuth(`/admin/availability/${id}`, { method: 'DELETE' }),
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
  list: (params: { search?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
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
  remove: (id: string) => fetchWithAuth(`/admin/clients/${id}`, { method: 'DELETE' }),
  addNote: (clientId: string, body: { content: string }) =>
    json<unknown>(`/admin/clients/${clientId}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getNotes: (clientId: string) => json<unknown[]>(`/admin/clients/${clientId}/notes`),
};

// ─── Staff ────────────────────────────────────────────────────────────────────

export interface StaffMember {
  id: string;
  isActive: boolean;
  bio: string | null;
  instagramUrl: string | null;
  displayOrder: number;
  isPartner: boolean;
  commissionPct: string | null;
  user: { id: string; fullName: string; email: string; phone: string | null };
  staffServices: Array<{ serviceId: string }>;
}

export const staffApi = {
  list: () => json<StaffMember[]>('/admin/staff'),
  findOne: (id: string) => json<StaffMember>(`/admin/staff/${id}`),
  create: (body: unknown) => json<StaffMember>('/admin/staff', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<{ fullName: string; phone: string; bio: string; instagramUrl: string; isActive: boolean; displayOrder: number; isPartner: boolean; commissionPct: number | null }>) =>
    json<StaffMember>(`/admin/staff/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => fetchWithAuth(`/admin/staff/${id}`, { method: 'DELETE' }),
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

export const financeApi = {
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

  updateConfig: (id: string, body: Partial<{ savingsPct: number; reinvestmentPct: number; suppliesPct: number; suppliesBalance: number; suppliesDeductions: number; ownerDeductions: number; ownerCarryForward: number }>) =>
    json<FinancialReport>(`/admin/finance/reports/${id}/config`, { method: 'PATCH', body: JSON.stringify(body) }),

  bookingsPreview: (year: number, month: number, period: number) =>
    json<Record<string, Record<string, number>>>(`/admin/finance/bookings-preview?year=${year}&month=${month}&period=${period}`),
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
    lastVisit: string;
    daysSince: number;
    lastServices: string[];
    totalVisits: number;
    /** The client's retouch cycle in days, from the services of their last visit. */
    cycleDays: number;
    bucket: FollowUpBucket;
  }>;
  thresholds: { defaultCycle: number; atRiskAfterDue: number; lostAfterDue: number };
}

export const statsApi = {
  get: () => json<Stats>('/admin/stats'),
  getClientActivity: (from: string, to: string) =>
    json<ClientActivity>(`/admin/stats/clients?from=${from}&to=${to}`),
  getServiceStats: (from: string, to: string) =>
    json<ServiceStat[]>(`/admin/stats/services?from=${from}&to=${to}`),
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
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message ?? `Export failed: ${res.status}`);
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dataset}_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
  submit: (token: string, body: { rating: number; comment?: string; consent: boolean }) =>
    publicJson<{ state: SurveyState }>(`/surveys/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Admin: the link for a completed booking (created the first time). */
  link: (bookingId: string) => json<SurveyLink>(`/admin/bookings/${bookingId}/survey`, { method: 'POST' }),
};
