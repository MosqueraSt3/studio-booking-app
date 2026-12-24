'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { contactsApi, statsApi, type ClientActivity, type ContactSetup, type FollowUpBucket } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ContactModal, TemplatesModal, type ContactClient } from '@/components/ContactModal';
import { ExportMenu, type ExportOption } from '@/components/ExportMenu';

// ── Helpers ───────────────────────────────────────────────────────────────────

const COP = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const pctLabel = (n: number | null) =>
  n === null ? '—' : `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`;

// Local calendar date → YYYY-MM-DD (toISOString would shift to UTC)
const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const formatDay = (key: string) => {
  const [, m, d] = key.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};

const CLIENT_EXPORTS: ExportOption[] = [
  { dataset: 'clients', label: 'Clientas', description: 'Una fila por clienta: métricas históricas + del rango, seguimiento' },
  { dataset: 'bookings', label: 'Citas', description: 'Una fila por cita del rango, con servicio, profesional y valores' },
];

type Period = 'this_month' | 'last_month' | 'last_3_months' | 'this_year';

const PERIOD_LABELS: Record<Period, string> = {
  this_month: 'Este mes',
  last_month: 'Mes anterior',
  last_3_months: 'Últimos 3 meses',
  this_year: 'Este año',
};

const periodRange = (period: Period) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case 'this_month':
      return { from: toKey(new Date(y, m, 1)), to: toKey(new Date(y, m + 1, 0)) };
    case 'last_month':
      return { from: toKey(new Date(y, m - 1, 1)), to: toKey(new Date(y, m, 0)) };
    case 'last_3_months':
      return { from: toKey(new Date(y, m - 2, 1)), to: toKey(new Date(y, m + 1, 0)) };
    case 'this_year':
      return { from: toKey(new Date(y, 0, 1)), to: toKey(new Date(y, 11, 31)) };
  }
};

const BUCKETS: Array<{ key: FollowUpBucket; label: string; badge: string }> = [
  { key: 'due', label: 'Toca retoque', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { key: 'at_risk', label: 'En riesgo', badge: 'bg-red-50 text-red-700 border-red-200' },
  { key: 'lost', label: 'Inactivas', badge: 'bg-brand-cream/60 text-brand-black/60 border-brand-brown/15' },
];

// ── KPI tiles ─────────────────────────────────────────────────────────────────

const KpiTile = ({ label, value, sub }: { label: string; value: string | number; sub?: string }) => (
  <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-4">
    <p className="text-xs font-medium text-brand-black/50 uppercase tracking-wider mb-1.5">{label}</p>
    <p className="text-xl font-bold text-brand-black">{value}</p>
    {sub && <p className="text-xs text-brand-black/50 mt-1">{sub}</p>}
  </div>
);

const Card = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
    <div className="flex items-center justify-between mb-4 gap-3">
      <h2 className="text-sm font-semibold text-brand-black">{title}</h2>
      {action}
    </div>
    {children}
  </div>
);

// ── Monthly trend ─────────────────────────────────────────────────────────────

const TrendChart = ({ trend }: { trend: ClientActivity['trend'] }) => {
  const [hover, setHover] = useState<string | null>(null);
  // Hide the leading months before the studio started recording visits
  const firstWithData = trend.findIndex((t) => t.newClients + t.returningClients > 0);
  const rows = firstWithData === -1 ? trend.slice(-6) : trend.slice(Math.min(firstWithData, trend.length - 6));
  const max = Math.max(...rows.map((t) => t.newClients + t.returningClients), 1);
  const hovered = rows.find((t) => t.month === hover) ?? null;

  return (
    <div>
      <div className="flex items-center gap-4 mb-3 text-xs text-brand-black/60">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brand-brown" />
          Recurrentes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brand-brown/35" />
          Nuevas
        </span>
      </div>

      <div className="relative">
        <div className="flex items-end gap-2 h-44 border-b border-brand-brown/20">
          {rows.map((t) => {
            const total = t.newClients + t.returningClients;
            return (
              <div
                key={t.month}
                className="flex-1 h-full flex flex-col justify-end items-center"
                onMouseEnter={() => setHover(t.month)}
                onMouseLeave={() => setHover(null)}
              >
                {total > 0 && <span className="text-[11px] text-brand-black/60 mb-1">{total}</span>}
                <div
                  className={`w-full max-w-[44px] flex flex-col-reverse gap-[2px] transition-opacity ${
                    hover !== null && hover !== t.month ? 'opacity-50' : ''
                  }`}
                >
                  {t.returningClients > 0 && (
                    <div
                      className={`w-full bg-brand-brown ${t.newClients === 0 ? 'rounded-t' : ''}`}
                      style={{ height: `${(t.returningClients / max) * 148}px` }}
                    />
                  )}
                  {t.newClients > 0 && (
                    <div
                      className="w-full bg-brand-brown/35 rounded-t"
                      style={{ height: `${(t.newClients / max) * 148}px` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {hovered && (
          <div className="absolute top-0 left-0 bg-brand-white border border-brand-brown/20 rounded-lg shadow-sm p-3 text-xs min-w-[170px] pointer-events-none">
            <p className="font-semibold text-brand-black mb-1.5">
              {MONTHS_SHORT[Number(hovered.month.slice(5)) - 1]} {hovered.month.slice(0, 4)}
            </p>
            <div className="space-y-0.5 text-brand-black/70">
              <div className="flex justify-between gap-4"><span>Recurrentes</span><span className="font-medium text-brand-black">{hovered.returningClients}</span></div>
              <div className="flex justify-between gap-4"><span>Nuevas</span><span className="font-medium text-brand-black">{hovered.newClients}</span></div>
              <div className="flex justify-between gap-4"><span>Visitas</span><span>{hovered.visits}</span></div>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2 mt-1.5">
        {rows.map((t) => (
          <span key={t.month} className="flex-1 text-center text-[11px] text-brand-black/50">
            {MONTHS_SHORT[Number(t.month.slice(5)) - 1]}
          </span>
        ))}
      </div>
    </div>
  );
};

// ── Loyalty distribution ──────────────────────────────────────────────────────

const Loyalty = ({ loyalty }: { loyalty: ClientActivity['loyalty'] }) => {
  const total = loyalty.reduce((s, l) => s + l.clients, 0);
  const max = Math.max(...loyalty.map((l) => l.clients), 1);
  return (
    <div className="space-y-3">
      {loyalty.map((l) => (
        <div key={l.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-brand-black/80">{l.label}</span>
            <span className="text-brand-black">
              <span className="font-medium">{l.clients}</span>
              <span className="ml-1.5 text-xs text-brand-black/40">
                {total > 0 ? pctLabel(Math.round((l.clients / total) * 1000) / 10) : '—'}
              </span>
            </span>
          </div>
          <div className="h-1.5 bg-brand-cream rounded-full overflow-hidden">
            <div className="h-full bg-brand-brown rounded-full" style={{ width: `${(l.clients / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-brand-black/40 pt-1">Histórico: {total} clientas con al menos una visita</p>
    </div>
  );
};

// ── Follow-up list ────────────────────────────────────────────────────────────

const FollowUpList = ({
  followUp,
  thresholds,
  onContacted,
}: {
  followUp: ClientActivity['followUp'];
  thresholds: ClientActivity['thresholds'];
  onContacted: () => void;
}) => {
  const [bucket, setBucket] = useState<FollowUpBucket>('due');
  const { user } = useAuth();
  const [setup, setSetup] = useState<ContactSetup | null>(null);
  const [writing, setWriting] = useState<ContactClient | null>(null);
  const [editingTexts, setEditingTexts] = useState(false);
  // Asked again each time: the hours may have changed since the page loaded
  const openContact = async (client: ContactClient) => {
    setSetup(await contactsApi.setup());
    setWriting(client);
  };
  const openTemplates = async () => {
    setSetup(await contactsApi.setup());
    setEditingTexts(true);
  };
  const rows = followUp.filter((f) => f.bucket === bucket);
  const ranges: Record<FollowUpBucket, string> = {
    due: 'pasó su ciclo',
    at_risk: `ciclo + ${thresholds.atRiskAfterDue} días`,
    lost: `ciclo + ${thresholds.lostAfterDue} días`,
  };

  return (
    <div>
      {user?.role === 'ADMIN' && (
        <div className="flex justify-end -mt-2 mb-3">
          <button onClick={() => void openTemplates()} className="text-xs text-brand-brown underline">
            Editar mensajes
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2 mb-4">
        {BUCKETS.map((b) => {
          const count = followUp.filter((f) => f.bucket === b.key).length;
          const active = bucket === b.key;
          return (
            <button
              key={b.key}
              onClick={() => setBucket(b.key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
                active ? 'border-brand-brown bg-brand-cream/50 text-brand-black' : 'border-brand-brown/15 text-brand-black/60 hover:border-brand-brown/40'
              }`}
            >
              {b.label}
              <span className={`text-xs px-1.5 rounded border ${b.badge}`}>{count}</span>
              <span className="text-xs text-brand-black/40">{ranges[b.key]}</span>
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-brand-black/40 py-6 text-center">Nadie en este grupo</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-brown/15 text-xs text-brand-black/50">
                <th className="text-left py-2 pr-3 font-medium">Clienta</th>
                <th className="text-left py-2 px-2 font-medium">Último servicio</th>
                <th className="text-right py-2 px-2 font-medium">Última visita</th>
                <th className="text-right py-2 px-2 font-medium">Días</th>
                <th className="text-right py-2 px-2 font-medium" title="Retoque cada cuántos días, según el servicio de su última visita">
                  Ciclo
                </th>
                <th className="text-right py-2 px-2 font-medium">Visitas</th>
                <th
                  className="text-left py-2 px-2 font-medium"
                  title="Qué se le puede enviar según su autorización (Ley 1581)"
                >
                  Contacto
                </th>
                <th className="text-right py-2 pl-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.id} className="border-b border-brand-brown/5 hover:bg-brand-cream/20">
                  <td className="py-2 pr-3">
                    <Link prefetch={false} href={`/clients/${f.id}`} className="text-brand-black hover:text-brand-brown hover:underline">
                      {f.name}
                    </Link>
                  </td>
                  <td className="py-2 px-2 text-brand-black/60">{f.lastServices.join(' + ')}</td>
                  <td className="py-2 px-2 text-right text-brand-black/60 whitespace-nowrap">{formatDay(f.lastVisit)}</td>
                  <td className="py-2 px-2 text-right font-medium text-brand-black">{f.daysSince}</td>
                  <td className="py-2 px-2 text-right text-brand-black/60">{f.cycleDays}</td>
                  <td className="py-2 px-2 text-right text-brand-black/60">{f.totalVisits}</td>
                  <td className="py-2 px-2 whitespace-nowrap">
                    {f.promotions ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-brand-brown text-brand-white">Promociones</span>
                    ) : f.consentForm ? (
                      <span className="text-xs px-2 py-0.5 rounded-full border border-brand-brown/30 text-brand-brown">
                        Solo recordatorio
                      </span>
                    ) : f.permissionAskedAt ? (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-brand-cream text-brand-black/60">Permiso ya pedido</span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-brand-cream text-brand-black/60">Pedir permiso</span>
                    )}
                    {f.lastContactAt && (
                      <span className="block text-[11px] text-brand-black/50 mt-0.5">
                        Escrita el {new Date(f.lastContactAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pl-2 text-right">
                    {f.phone ? (
                      <button
                        onClick={() => void openContact({ ...f, phone: f.phone! })}
                        className="text-xs px-2.5 py-1 rounded-lg border border-brand-brown/20 text-brand-brown hover:bg-brand-cream/50 whitespace-nowrap"
                      >
                        WhatsApp
                      </button>
                    ) : (
                      <span className="text-xs text-brand-black/30">Sin teléfono</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-brand-black/40 mt-3">
        Clientas sin cita futura agendada, según días desde su última visita completada. El ciclo es el retoque del
        servicio de esa visita (Servicios → Retoque cada); si no tiene, {thresholds.defaultCycle} días.
      </p>
      <p className="text-xs text-brand-black/40 mt-1">
        Contacto: ofertas solo a quien autorizó promociones; a quien firmó el consentimiento, el recordatorio de
        retoque; al resto, solo pedir permiso, una vez. Las promociones y el permiso, solo de lunes a viernes de 7 a. m. a
        7 p. m. y sábados de 8 a. m. a 3 p. m., sin festivos (Ley 2300 de 2023). Cada mensaje queda registrado.
      </p>
      {writing && setup && (
        <ContactModal client={writing} setup={setup} onClose={() => setWriting(null)} onSent={onContacted} />
      )}
      {editingTexts && setup && <TemplatesModal setup={setup} onClose={() => setEditingTexts(false)} onSaved={() => undefined} />}
    </div>
  );
};

// ── Top clients ───────────────────────────────────────────────────────────────

const TopClients = ({ rows }: { rows: ClientActivity['topClients'] }) => {
  if (rows.length === 0) {
    return <p className="text-sm text-brand-black/40 py-6 text-center">Sin visitas en este periodo</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-brand-brown/15 text-xs text-brand-black/50">
            <th className="text-left py-2 pr-3 font-medium">#</th>
            <th className="text-left py-2 px-2 font-medium">Clienta</th>
            <th className="text-right py-2 px-2 font-medium">Visitas</th>
            <th className="text-right py-2 px-2 font-medium">Gastado</th>
            <th className="text-right py-2 pl-2 font-medium">Última</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr key={c.id} className="border-b border-brand-brown/5 hover:bg-brand-cream/20">
              <td className="py-2 pr-3 text-brand-black/40">{i + 1}</td>
              <td className="py-2 px-2">
                <Link prefetch={false} href={`/clients/${c.id}`} className="text-brand-black hover:text-brand-brown hover:underline">
                  {c.name}
                </Link>
                {c.isNew && (
                  <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-brand-cream text-brand-brown">nueva</span>
                )}
              </td>
              <td className="py-2 px-2 text-right text-brand-black/70">{c.visits}</td>
              <td className="py-2 px-2 text-right font-medium text-brand-black whitespace-nowrap">{COP(c.revenue)}</td>
              <td className="py-2 pl-2 text-right text-brand-black/60 whitespace-nowrap">{formatDay(c.lastVisit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ClientActivityPage() {
  const [period, setPeriod] = useState<Period>('this_month');
  const [data, setData] = useState<ClientActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  const range = useMemo(() => periodRange(period), [period]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    statsApi
      .getClientActivity(range.from, range.to)
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error cargando datos'))
      .finally(() => setLoading(false));
  }, [range, refresh]);

  const s = data?.summary;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-black">Actividad de clientas</h1>
          <p className="text-sm text-brand-black/50">Visitas, retención y a quién contactar</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <ExportMenu options={CLIENT_EXPORTS} from={range.from} to={range.to} />
          <div className="flex bg-brand-cream/60 rounded-lg p-0.5 flex-wrap">
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                  period === p ? 'bg-brand-white text-brand-brown shadow-sm' : 'text-brand-black/50 hover:text-brand-black'
                }`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? (
        <div className="bg-brand-white rounded-xl border border-red-200 p-6 text-sm text-red-700">{error}</div>
      ) : loading || !data || !s ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <KpiTile
              label="Clientas activas"
              value={s.activeClients}
              sub={`${s.visits} visitas · ${s.avgVisitsPerClient} por clienta`}
            />
            <KpiTile label="Nuevas" value={s.newClients} sub="primera visita en el periodo" />
            <KpiTile label="Recurrentes" value={s.returningClients} sub="ya habían venido antes" />
            <KpiTile
              label="Retención"
              value={pctLabel(s.retentionPct)}
              sub={`${s.retainedClients} de ${s.prevActiveClients} del periodo anterior`}
            />
            <KpiTile
              label="Regresan cada"
              value={s.medianReturnDays === null ? '—' : `${s.medianReturnDays} días`}
              sub="mediana entre visitas"
            />
            <KpiTile label="Ticket promedio" value={COP(s.avgTicket)} sub="por visita" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2">
              <Card title="Clientas por mes">
                <TrendChart trend={data.trend} />
              </Card>
            </div>
            <div className="space-y-5">
              <Card title="Fidelidad">
                <Loyalty loyalty={data.loyalty} />
              </Card>
              <Card title="Asistencia en el periodo">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-brand-black/70">Cancelaciones</span>
                    <span className="text-brand-black">
                      <span className="font-medium">{s.cancelled}</span>
                      <span className="ml-1.5 text-xs text-brand-black/40">{pctLabel(s.cancellationPct)}</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-black/70">No asistió</span>
                    <span className="text-brand-black">
                      <span className="font-medium">{s.noShow}</span>
                      <span className="ml-1.5 text-xs text-brand-black/40">{pctLabel(s.noShowPct)}</span>
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <Card title="Por contactar">
            <FollowUpList followUp={data.followUp} thresholds={data.thresholds} onContacted={() => setRefresh((n) => n + 1)} />
          </Card>

          <Card title="Top clientas del periodo">
            <TopClients rows={data.topClients} />
          </Card>
        </>
      )}
    </div>
  );
}
