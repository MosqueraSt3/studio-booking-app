'use client';

import { dayEnd, dayStart, localDay } from '@/lib/dates';
import { useEffect, useState } from 'react';
import { statsApi, Stats, ServiceStat, SourceStat } from '@/lib/api';
import { BOOKING_SOURCE_LABELS } from '@/lib/consent-and-source';
import { ExportMenu, type ExportOption } from '@/components/ExportMenu';

const BOOKING_EXPORTS: ExportOption[] = [
  { dataset: 'bookings', label: 'Citas', description: 'Una fila por cita del rango, con servicio, profesional, estado y valores' },
];

// ── Period helpers ────────────────────────────────────────────────────────────

type Period = 'this_month' | 'last_month' | 'this_year' | 'custom';

function periodRange(period: Period, custom: { from: string; to: string }) {
  const now = new Date();
  switch (period) {
    case 'this_month':
      return {
        from: localDay(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: localDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      };
    case 'last_month':
      return {
        from: localDay(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: localDay(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    case 'this_year':
      return {
        from: localDay(new Date(now.getFullYear(), 0, 1)),
        to: localDay(new Date(now.getFullYear(), 11, 31)),
      };
    case 'custom':
      return custom;
  }
}

const PERIOD_LABELS: Record<Period, string> = {
  this_month: 'Este mes',
  last_month: 'Mes anterior',
  this_year: 'Este año',
  custom: 'Personalizado',
};

// ── Summary cards ─────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, color }: {
  label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

// ── Service tracker ───────────────────────────────────────────────────────────

function ServiceTracker({ rows }: { rows: ServiceStat[] }) {
  const maxRevenue = Math.max(...rows.map((r) => r.revenue), 1);
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
  const totalBookings = rows.reduce((s, r) => s + r.bookings, 0);

  if (rows.length === 0) {
    return (
      <div className="text-center py-10 text-gray-400 text-sm">
        Sin datos para este período
      </div>
    );
  }

  // Group by category for section headers
  const categories = [...new Set(rows.map((r) => r.categoryName))];

  return (
    <div>
      {/* Totals row */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5">
        <div className="col-span-2 md:col-span-1 bg-brand-cream rounded-xl p-4 text-center">
          <p className="text-xs font-medium text-brand-brown uppercase tracking-wider">Ingresos total</p>
          <p className="text-xl font-bold text-brand-brown mt-1">${totalRevenue.toLocaleString('es-CO')}</p>
        </div>
        <div className="bg-blue-50 rounded-xl p-4 text-center">
          <p className="text-xs font-medium text-blue-600 uppercase tracking-wider">Citas registradas</p>
          <p className="text-xl font-bold text-blue-700 mt-1">{totalBookings}</p>
        </div>
        <div className="bg-green-50 rounded-xl p-4 text-center">
          <p className="text-xs font-medium text-green-600 uppercase tracking-wider">Completadas</p>
          <p className="text-xl font-bold text-green-700 mt-1">{rows.reduce((s, r) => s + r.completed, 0)}</p>
        </div>
      </div>

      {/* Per-service breakdown */}
      <div className="bg-brand-white rounded-xl border border-brand-brown/15 overflow-x-auto [&>*]:min-w-[560px]">
        <div className="grid grid-cols-[1fr_80px_64px_64px_100px] gap-3 px-4 py-2.5 border-b border-gray-100 bg-gray-50">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Servicio</p>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Ingresos</p>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Citas</p>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Hechas</p>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">% del total</p>
        </div>

        {categories.map((cat) => {
          const catRows = rows.filter((r) => r.categoryName === cat);
          return (
            <div key={cat}>
              <div className="px-4 py-1.5 bg-gray-50 border-b border-gray-100">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{cat}</p>
              </div>
              {catRows.map((row) => {
                const barWidth = maxRevenue > 0 ? (row.revenue / maxRevenue) * 100 : 0;
                const pct = totalRevenue > 0 ? ((row.revenue / totalRevenue) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={`${row.serviceId}:${row.isRetouch}`}
                    className="grid grid-cols-[1fr_80px_64px_64px_100px] gap-3 items-center px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    {/* Service name + bar */}
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <p className="text-sm font-medium text-gray-900">{row.serviceName}</p>
                        {row.isRetouch && (
                          <span className="text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                            Retoque
                          </span>
                        )}
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className="bg-brand-brown h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>

                    {/* Revenue */}
                    <p className="text-sm font-semibold text-gray-900 text-right">
                      {row.revenue > 0 ? `$${row.revenue.toLocaleString('es-CO')}` : '—'}
                    </p>

                    {/* Bookings */}
                    <p className="text-sm text-gray-700 text-center">{row.bookings}</p>

                    {/* Completed */}
                    <div className="text-center">
                      <p className="text-sm text-gray-700">{row.completed}</p>
                    </div>

                    {/* % share */}
                    <p className="text-sm text-gray-500 text-right">{pct}%</p>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

function SourceTable({ rows }: { rows: SourceStat[] }) {
  const total = rows.reduce((s, r) => s + r.bookings, 0);
  if (total === 0) {
    return (
      <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-8 text-center">
        <p className="text-sm text-brand-black/40">Sin citas en este período</p>
      </div>
    );
  }
  return (
    <div className="bg-brand-white rounded-xl border border-brand-brown/15 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-brand-brown/10 bg-brand-cream/40 text-xs text-brand-black/50 uppercase">
            <th className="text-left px-4 py-2.5 font-semibold">Origen</th>
            <th className="text-right px-4 py-2.5 font-semibold">Citas</th>
            <th className="text-right px-4 py-2.5 font-semibold">% de citas</th>
            <th className="text-right px-4 py-2.5 font-semibold">Clientas nuevas</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.source ?? 'none'} className="border-b border-brand-brown/5 last:border-0">
              <td className={`px-4 py-2.5 ${r.source ? 'text-brand-black' : 'text-brand-black/40'}`}>
                {r.source ? BOOKING_SOURCE_LABELS[r.source] : 'Sin registrar'}
              </td>
              <td className="px-4 py-2.5 text-right text-brand-black">{r.bookings}</td>
              <td className="px-4 py-2.5 text-right text-brand-black/60">{Math.round((r.bookings / total) * 100)}%</td>
              <td className="px-4 py-2.5 text-right text-brand-black">{r.newClients}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [period, setPeriod] = useState<Period>('this_month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [serviceStats, setServiceStats] = useState<ServiceStat[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [sourceStats, setSourceStats] = useState<SourceStat[]>([]);

  const exportRange = periodRange(period, custom);

  useEffect(() => {
    statsApi.get().then(setStats);
  }, []);

  useEffect(() => {
    const range = periodRange(period, custom);
    if (!range.from || !range.to) return;
    setLoadingServices(true);
    statsApi
      .getServiceStats(dayStart(range.from), dayEnd(range.to))
      .then(setServiceStats)
      .finally(() => setLoadingServices(false));
    statsApi
      .getSourceStats(dayStart(range.from), dayEnd(range.to))
      .then(setSourceStats)
      .catch((err: unknown) => {
        setSourceStats([]);
        throw err;
      });
  }, [period, custom]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-gray-900">Estadísticas</h1>
        {exportRange.from && exportRange.to && (
          <ExportMenu options={BOOKING_EXPORTS} from={exportRange.from} to={exportRange.to} />
        )}
      </div>

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      {!stats ? (
        <p className="text-gray-400 text-sm">Cargando...</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Citas esta semana"
            value={stats.bookings_this_week}
            sub="Confirmadas y completadas"
            color="text-brand-brown"
          />
          <MetricCard
            label="Ingresos este mes"
            value={`$${stats.revenue_this_month.toLocaleString('es-CO')}`}
            sub="Solo citas completadas"
            color="text-green-600"
          />
          <MetricCard
            label="No asistieron"
            value={`${stats.no_show_rate_this_month}%`}
            sub="Este mes"
            color={stats.no_show_rate_this_month > 20 ? 'text-red-600' : 'text-orange-500'}
          />
          <MetricCard
            label="Citas hoy"
            value={stats.upcoming_today}
            sub="Confirmadas"
            color="text-blue-600"
          />
        </div>
      )}

      {/* ── Service tracker ─────────────────────────────────────────────────── */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-gray-900">Servicios del período</h2>

          {/* Period selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-gray-200 overflow-hidden text-sm">
              {(['this_month', 'last_month', 'this_year'] as Period[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 transition-colors ${
                    period === p
                      ? 'bg-brand-brown text-white'
                      : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {PERIOD_LABELS[p]}
                </button>
              ))}
              <button
                onClick={() => setPeriod('custom')}
                className={`px-3 py-1.5 border-l border-gray-200 transition-colors ${
                  period === 'custom'
                    ? 'bg-brand-brown text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Personalizado
              </button>
            </div>
          </div>
        </div>

        {/* Custom date range */}
        {period === 'custom' && (
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500">Desde</label>
              <input
                type="date"
                value={custom.from}
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500">Hasta</label>
              <input
                type="date"
                value={custom.to}
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
          </div>
        )}

        {loadingServices ? (
          <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
            <p className="text-sm text-gray-400">Cargando...</p>
          </div>
        ) : (
          <ServiceTracker rows={serviceStats} />
        )}
      </div>

      {/* ── Booking source ──────────────────────────────────────────────────── */}
      <div>
        <h2 className="text-base font-bold text-brand-black mb-1">¿Cómo se enteraron?</h2>
        <p className="text-xs text-brand-black/50 mb-4">
          Citas del período por origen y clientas cuya primera cita completada cayó en el período. Mide qué
          contenido trae citas.
        </p>
        <SourceTable rows={sourceStats} />
      </div>
    </div>
  );
}
