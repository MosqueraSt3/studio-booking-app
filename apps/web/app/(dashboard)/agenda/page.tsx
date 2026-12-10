'use client';

import { useEffect, useState } from 'react';
import { bookingsApi, BookingSummary } from '@/lib/api';
import EditBookingModal from '@/components/EditBookingModal';

function toLocalISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return toLocalISODate(d);
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T12:00:00');
  const today = toLocalISODate(new Date());
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);

  if (dateStr === today) return 'Hoy · ' + d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  if (dateStr === yesterday) return 'Ayer · ' + d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  if (dateStr === tomorrow) return 'Mañana · ' + d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return d.toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export default function AgendaPage() {
  const [date, setDate] = useState(toLocalISODate(new Date()));
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<BookingSummary | null>(null);

  const load = (d: string) => {
    setLoading(true);
    bookingsApi.today(d).then(setBookings).finally(() => setLoading(false));
  };

  useEffect(() => { load(date); }, [date]);

  const updateStatus = async (id: string, status: string) => {
    await bookingsApi.updateStatus(id, { status });
    load(date);
  };

  const isToday = date === toLocalISODate(new Date());

  return (
    <div>
      <div className="mb-6">
        {/* Date navigation */}
        <div className="flex items-center gap-3 mb-1">
          <button
            onClick={() => setDate((d) => addDays(d, -1))}
            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition-colors"
            aria-label="Día anterior"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <h1 className="text-xl font-bold text-gray-900 capitalize flex-1">
            {formatDateLabel(date)}
          </h1>

          <button
            onClick={() => setDate((d) => addDays(d, 1))}
            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition-colors"
            aria-label="Día siguiente"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>

          {!isToday && (
            <button
              onClick={() => setDate(toLocalISODate(new Date()))}
              className="text-xs px-2.5 py-1 rounded-full font-medium bg-brand-cream text-brand-brown hover:bg-brand-cream transition-colors"
            >
              Hoy
            </button>
          )}
        </div>

        <p className="text-sm text-gray-500 mt-0.5">
          {loading ? '...' : `${bookings.length} ${bookings.length === 1 ? 'cita confirmada' : 'citas confirmadas'}`}
        </p>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm">Cargando...</p>
      ) : bookings.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">📋</p>
          <p className="text-sm">No hay citas confirmadas para este día</p>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="text-center min-w-[56px]">
                  <p className="text-sm font-bold text-brand-brown">{formatTime(b.startsAt)}</p>
                  <p className="text-xs text-gray-400">{formatTime(b.endsAt)}</p>
                </div>
                <div>
                  <p className="font-medium text-gray-900">{b.client.fullName}</p>
                  <p className="text-sm text-gray-500 flex items-center gap-1.5">
                    {b.service.name}
                    {b.isRetouch && (
                      <span className="text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                        Retoque
                      </span>
                    )}
                    · {b.service.durationMinutes} min
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right text-sm">
                  <p className="font-medium text-gray-900">
                    ${Number(b.priceCharged).toLocaleString('es-CO')}
                  </p>
                  {Number(b.depositAmount) > 0 && (
                    <p className="text-xs text-gray-400">
                      Pase: ${Number(b.depositAmount).toLocaleString('es-CO')} · Saldo: ${(Number(b.priceCharged) - Number(b.depositAmount)).toLocaleString('es-CO')}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateStatus(b.id, 'COMPLETED')}
                    className="text-xs px-2.5 py-1 rounded-full font-medium bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                  >
                    Completada
                  </button>
                  <button
                    onClick={() => updateStatus(b.id, 'NO_SHOW')}
                    className="text-xs px-2.5 py-1 rounded-full font-medium bg-orange-100 text-orange-700 hover:bg-orange-200 transition-colors"
                  >
                    No show
                  </button>
                  <button
                    onClick={() => setEditing(b)}
                    className="text-xs px-2.5 py-1 rounded-full font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                  >
                    Editar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <EditBookingModal
          booking={editing}
          onClose={() => setEditing(null)}
          onSaved={() => load(date)}
        />
      )}
    </div>
  );
}
