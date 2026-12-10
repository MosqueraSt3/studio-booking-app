'use client';

import { useEffect, useState } from 'react';
import { bookingsApi, BookingSummary } from '@/lib/api';
import EditBookingModal from '@/components/EditBookingModal';

function getWeekDates(anchor: Date): Date[] {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

const HOURS = Array.from({ length: 10 }, (_, i) => i + 8); // 8–17
const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function CalendarPage() {
  const [anchor, setAnchor] = useState(new Date());
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [editing, setEditing] = useState<BookingSummary | null>(null);
  const weekDates = getWeekDates(anchor);

  const load = () => {
    const from = weekDates[0].toISOString().slice(0, 10) + 'T00:00:00Z';
    const to = weekDates[6].toISOString().slice(0, 10) + 'T23:59:59Z';
    bookingsApi.list(from, to).then(setBookings);
  };

  useEffect(() => {
    load();
  }, [anchor]);

  const shift = (days: number) => {
    const d = new Date(anchor);
    d.setDate(d.getDate() + days);
    setAnchor(d);
  };

  const fmt = (d: Date) =>
    d.toLocaleDateString('es-CO', { month: 'short', day: 'numeric' });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Calendario</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => shift(-7)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            ← Anterior
          </button>
          <span className="text-sm text-gray-600 px-2">
            {fmt(weekDates[0])} – {fmt(weekDates[6])}
          </span>
          <button
            onClick={() => shift(7)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Siguiente →
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-8 border-b border-gray-200">
          <div className="py-2 px-2 text-xs text-gray-400" />
          {weekDates.map((d, i) => (
            <div key={i} className="py-2 text-center border-l border-gray-100">
              <p className="text-xs text-gray-400">{DAY_LABELS[d.getDay()]}</p>
              <p className="text-sm font-medium text-gray-900">{d.getDate()}</p>
            </div>
          ))}
        </div>

        {HOURS.map((hour) => (
          <div key={hour} className="grid grid-cols-8 border-b border-gray-100 min-h-[48px]">
            <div className="py-1 px-2 text-xs text-gray-400 text-right pr-3 pt-2">
              {String(hour).padStart(2, '0')}:00
            </div>
            {weekDates.map((d, di) => {
              const hits = bookings.filter((b) => {
                const bd = new Date(b.startsAt);
                return bd.toDateString() === d.toDateString() && bd.getHours() === hour;
              });
              return (
                <div key={di} className="border-l border-gray-100 p-0.5">
                  {hits.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setEditing(b)}
                      className="w-full text-left bg-brand-cream text-brand-brown rounded text-xs p-1 hover:bg-brand-cream transition-colors truncate"
                    >
                      {b.client.fullName}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {editing && (
        <EditBookingModal
          booking={editing}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
