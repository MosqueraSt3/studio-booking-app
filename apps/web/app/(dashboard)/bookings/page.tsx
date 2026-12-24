'use client';

import { dayEnd, dayStart, localDay } from '@/lib/dates';
import { useCallback, useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { useRemote } from '@/lib/use-remote';
import Link from 'next/link';
import { bookingsApi, BookingSummary } from '@/lib/api';
import EditBookingModal from '@/components/EditBookingModal';
import SurveyModal from '@/components/SurveyModal';

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-orange-100 text-orange-700',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No asistió',
};

function todayISO() {
  return localDay(new Date());
}

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

export default function BookingsPage() {
  const today = todayISO();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [editing, setEditing] = useState<BookingSummary | null>(null);
  const [surveying, setSurveying] = useState<BookingSummary | null>(null);

  const load = useCallback(() => bookingsApi.list(dayStart(from), dayEnd(to)), [from, to]);
  const { data: bookings, loading, failed, reload } = useRemote<BookingSummary[]>(load, []);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold text-gray-900">Citas</h1>
        <Link
          href="/bookings/new"
          className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90"
        >
          + Nueva cita
        </Link>
      </div>

      {/* Date filter */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500">Desde</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500">Hasta</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
          />
        </div>
        <button
          onClick={() => { setFrom(today); setTo(today); }}
          className="text-sm text-gray-500 hover:text-brand-brown"
        >
          Hoy
        </button>
        <button
          onClick={() => {
            const start = new Date();
            start.setDate(start.getDate() - start.getDay());
            const end = new Date(start);
            end.setDate(start.getDate() + 6);
            setFrom(localDay(start));
            setTo(localDay(end));
          }}
          className="text-sm text-gray-500 hover:text-brand-brown"
        >
          Esta semana
        </button>
        <button
          onClick={() => {
            const now = new Date();
            setFrom(localDay(new Date(now.getFullYear(), now.getMonth(), 1)));
            setTo(localDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
          }}
          className="text-sm text-gray-500 hover:text-brand-brown"
        >
          Este mes
        </button>
      </div>

      {/* Stats summary */}
      {!loading && !failed && bookings.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const).map((s) => {
            const count = bookings.filter((b) => b.status === s).length;
            return (
              <div key={s} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
                <p className="text-lg font-bold text-gray-900">{count}</p>
                <p className="text-xs text-gray-500">{STATUS_LABELS[s]}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <p className="text-sm text-gray-400 text-center py-12">Cargando...</p>
        ) : failed ? (
          <LoadFailed what="las citas" onRetry={reload} />
        ) : bookings.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-12">No hay citas en este período</p>
        ) : (
          <>
          <ul className="md:hidden divide-y divide-brand-brown/10">
            {bookings.map((b) => (
              <li key={b.id} className="px-4 py-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-brand-black/60">{fmt(b.startsAt)} · {fmtTime(b.startsAt)}</p>
                    <p className="font-medium truncate">{b.client.fullName}</p>
                    <p className="text-brand-black/60">{b.service.name}{b.isRetouch && ' · Retoque'}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[b.status] ?? ''}`}>
                    {STATUS_LABELS[b.status] ?? b.status}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <p className="font-medium">${Number(b.priceCharged).toLocaleString('es-CO')}</p>
                  <div className="flex text-brand-brown font-medium">
                    {b.status === 'COMPLETED' && (
                      <button onClick={() => setSurveying(b)} className="px-3 py-2">Encuesta</button>
                    )}
                    <button onClick={() => setEditing(b)} className="pl-3 py-2">Editar</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <table className="hidden md:table w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium">Fecha</th>
                <th className="text-left px-4 py-3 font-medium">Cliente</th>
                <th className="text-left px-4 py-3 font-medium">Servicio</th>
                <th className="text-left px-4 py-3 font-medium">Profesional</th>
                <th className="text-right px-4 py-3 font-medium">Precio</th>
                <th className="text-center px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-medium text-gray-900">{fmt(b.startsAt)}</p>
                    <p className="text-xs text-gray-400">{fmtTime(b.startsAt)} – {fmtTime(b.endsAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{b.client.fullName}</p>
                    {b.client.phone && <p className="text-xs text-gray-400">{b.client.phone}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-900">{b.service.name}</p>
                    {b.isRetouch && (
                      <span className="text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                        Retoque
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {b.staff?.user.fullName ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="font-medium text-gray-900">
                      ${Number(b.priceCharged).toLocaleString('es-CO')}
                    </p>
                    {Number(b.depositAmount) > 0 && (
                      <p className="text-xs text-gray-400">
                        Pase: ${Number(b.depositAmount).toLocaleString('es-CO')}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[b.status] ?? ''}`}>
                      {STATUS_LABELS[b.status] ?? b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {b.status === 'COMPLETED' && (
                      <button
                        onClick={() => setSurveying(b)}
                        className="text-xs text-brand-brown hover:text-brand-black font-medium mr-3"
                      >
                        Encuesta
                      </button>
                    )}
                    <button
                      onClick={() => setEditing(b)}
                      className="text-xs text-brand-brown hover:text-brand-black font-medium"
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </div>

      {surveying && <SurveyModal booking={surveying} onClose={() => setSurveying(null)} />}

      {editing && (
        <EditBookingModal
          booking={editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </div>
  );
}
