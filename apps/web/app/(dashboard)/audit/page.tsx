'use client';

import { useCallback, useEffect, useState } from 'react';
import { auditApi, type AuditEvent } from '@/lib/api';

// Who signed in, exported, deleted or changed prices and finances (#34). ADMIN only.

const ENTITIES: Record<string, string> = {
  booking: 'una cita',
  client: 'una clienta',
  service: 'el servicio',
  service_category: 'una categoría de servicios',
  staff: 'la profesional',
  finance_report: 'las finanzas',
  balance_sheet: 'el balance general',
  pocket_movement: 'los bolsillos',
};

const DATASETS: Record<string, string> = {
  bookings: 'citas',
  clients: 'clientas',
  'finance-quincenas': 'finanzas por quincena',
  'finance-monthly': 'finanzas por mes',
  'finance-daily-income': 'ingresos diarios',
  'finance-expenses': 'gastos',
};

const FIELDS: Record<string, string> = {
  price: 'precio',
  retouchPrice: 'precio de retoque',
  priceCharged: 'precio cobrado',
  depositAmount: 'abono',
  fineAmount: 'multa',
  commissionPct: 'comisión',
  isPartner: 'socia',
  isActive: 'activa',
  savingsPct: 'ahorro',
  reinvestmentPct: 'reinversión',
  suppliesPct: 'insumos',
  suppliesBalance: 'saldo de insumos',
  suppliesDeductions: 'descuentos de insumos',
  ownerDeductions: 'descuentos de la dueña',
  ownerCarryForward: 'saldo anterior de la dueña',
  entries: 'ingresos diarios',
  expenses: 'gastos',
  startsAt: 'fecha y hora',
  staffId: 'profesional',
  serviceId: 'servicio',
  serviceIds: 'servicios que ofrece',
  source: 'cómo llegó',
  sourceCode: 'código de origen',
  notes: 'notas',
  name: 'nombre',
  fullName: 'nombre',
  description: 'descripción',
  durationMinutes: 'duración',
  retouchIntervalDays: 'días para el retoque',
  requiresPatchTest: 'prueba de parche',
  categoryId: 'categoría',
  displayOrder: 'orden',
  email: 'correo',
  phone: 'teléfono',
  password: 'contraseña',
  bio: 'descripción',
  instagramUrl: 'Instagram',
};

const formatValue = (key: string, value: number | boolean) => {
  if (typeof value === 'boolean') return value ? 'sí' : 'no';
  return key.endsWith('Pct') ? `${value}%` : `$${value.toLocaleString('es-CO')}`;
};

const describe = ({ action, entity, entityId, label }: AuditEvent) => {
  const what = `${ENTITIES[entity] ?? entity}${label ? ` ${label}` : ''}`;
  switch (action) {
    case 'LOGIN':
      return 'Entró a la app';
    case 'LOGIN_FAILED':
      return 'Intento fallido de entrar';
    case 'EXPORT':
      if (entity === 'client') return 'Descargó los datos de una clienta';
      return `Descargó ${DATASETS[entityId ?? ''] ?? entityId}`;
    case 'CREATE':
      return `Creó ${what}`;
    case 'UPDATE':
      return `Cambió ${what}`;
    case 'DELETE':
      if (entity === 'client') return 'Eliminó los datos de una clienta';
      return `Eliminó ${what}`;
  }
};

const describeDetail = ({ detail }: AuditEvent) => {
  if (!detail) return '';
  if (detail.from) return `Del ${detail.from} al ${detail.to}`;
  return (detail.fields ?? [])
    .map((key) => {
      const value = detail.values?.[key];
      return `${FIELDS[key] ?? key}${value === undefined ? '' : `: ${formatValue(key, value)}`}`;
    })
    .join(', ');
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' });

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (next: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await auditApi.list(next);
      // New events shift the pages, so one already shown can come back
      setEvents((prev) =>
        next === 1 ? data.events : [...prev, ...data.events.filter((e) => !prev.some((p) => p.id === e.id))],
      );
      setHasMore(data.hasMore);
      setPage(next);
    } catch {
      setError('No se pudo cargar el registro.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1);
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-brand-black">Registro</h1>
        <p className="text-sm text-brand-black/50">
          Quién entró, descargó datos, eliminó algo o cambió precios y finanzas. Se guarda durante un año.
        </p>
      </div>

      {error && <p className="text-sm text-brand-brown">{error}</p>}
      {!error && !loading && events.length === 0 && (
        <p className="text-sm text-brand-black/50">Todavía no hay nada registrado.</p>
      )}

      {events.length > 0 && (
        <div className="bg-brand-white rounded-xl border border-brand-brown/15 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-brand-black/50 border-b border-brand-brown/10">
              <tr>
                <th className="text-left py-2 px-4 font-medium">Cuándo</th>
                <th className="text-left py-2 px-4 font-medium">Quién</th>
                <th className="text-left py-2 px-4 font-medium">Qué hizo</th>
                <th className="text-left py-2 px-4 font-medium">Desde (IP)</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const detail = describeDetail(event);
                return (
                  <tr key={event.id} className="border-b border-brand-brown/10 last:border-0 align-top">
                    <td className="py-2 px-4 text-brand-black/60 whitespace-nowrap">{when(event.createdAt)}</td>
                    <td className="py-2 px-4 text-brand-black">{event.userName ?? 'Desconocido'}</td>
                    <td className="py-2 px-4 text-brand-black">
                      <span className={event.action === 'LOGIN_FAILED' ? 'font-medium text-brand-brown' : undefined}>
                        {describe(event)}
                      </span>
                      {detail && <p className="text-xs text-brand-black/50 mt-0.5">{detail}</p>}
                    </td>
                    <td className="py-2 px-4 text-brand-black/50">{event.ip?.replace(/^::ffff:/, '') ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {loading && <p className="text-sm text-brand-black/50">Cargando…</p>}
      {hasMore && !loading && (
        <button
          onClick={() => void load(page + 1)}
          className="px-4 py-2 rounded-lg text-sm border border-brand-brown/20 text-brand-brown hover:bg-brand-cream"
        >
          Ver más
        </button>
      )}
    </div>
  );
}
