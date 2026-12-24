'use client';

import { dayEnd, dayStart, localDay } from '@/lib/dates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { useRemote } from '@/lib/use-remote';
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

/** 8 to 17, stretched to reach any earlier or later booking: one outside the grid would not be seen. */
const hoursFor = (bookings: BookingSummary[]) => {
  const starts = bookings.map((b) => new Date(b.startsAt).getHours());
  const first = Math.min(8, ...starts);
  const last = Math.max(17, ...starts);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
};
const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function CalendarPage() {
  const [anchor, setAnchor] = useState(new Date());
  const [editing, setEditing] = useState<BookingSummary | null>(null);
  const weekDates = getWeekDates(anchor);

  const load = useCallback(() => {
    const week = getWeekDates(anchor);
    const from = dayStart(localDay(week[0]));
    const to = dayEnd(localDay(week[6]));
    return bookingsApi.list(from, to);
  }, [anchor]);
  const { data: bookings, loading, failed, reload } = useRemote<BookingSummary[]>(load, []);

  // Phone: the week starts on Sunday, so bring today into view
  const todayRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!loading) todayRef.current?.scrollIntoView();
  }, [loading]);

  const shift = (days: number) => {
    const d = new Date(anchor);
    d.setDate(d.getDate() + days);
    setAnchor(d);
  };

  const fmt = (d: Date) =>
    d.toLocaleDateString('es-CO', { month: 'short', day: 'numeric' });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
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

      {failed && (
        <div className="mb-4">
          <LoadFailed what="las citas" onRetry={reload} />
        </div>
      )}

      {/* Phone: a list by day, because seven columns do not fit */}
      <div className="md:hidden space-y-4">
        {weekDates.map((d) => {
          const dayBookings = bookings
            .filter((b) => new Date(b.startsAt).toDateString() === d.toDateString())
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          const isToday = d.toDateString() === new Date().toDateString();
          return (
            <section key={d.toDateString()} ref={isToday ? todayRef : undefined} className="scroll-mt-4">
              <h2 className="text-sm font-semibold text-brand-brown mb-1.5">
                {d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
                {isToday && ' · Hoy'}
              </h2>
              {dayBookings.length === 0 ? (
                <p className="text-sm text-brand-black/50">{failed ? '—' : 'Sin citas'}</p>
              ) : (
                <ul className="bg-brand-white rounded-xl border border-brand-brown/15 divide-y divide-brand-brown/10">
                  {dayBookings.map((b) => (
                    <li key={b.id}>
                      <button onClick={() => setEditing(b)} className="w-full text-left flex gap-3 px-4 py-3 text-sm">
                        <span className="font-semibold text-brand-brown w-20 shrink-0">
                          {new Date(b.startsAt).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium truncate">{b.client.fullName}</span>
                          <span className="block text-brand-black/60 truncate">{b.service.name}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div className="hidden md:block bg-brand-white rounded-xl border border-brand-brown/15 overflow-hidden">
        <div className="grid grid-cols-8 border-b border-gray-200">
          <div className="py-2 px-2 text-xs text-gray-400" />
          {weekDates.map((d, i) => (
            <div key={i} className="py-2 text-center border-l border-gray-100">
              <p className="text-xs text-gray-400">{DAY_LABELS[d.getDay()]}</p>
              <p className="text-sm font-medium text-gray-900">{d.getDate()}</p>
            </div>
          ))}
        </div>

        {hoursFor(bookings).map((hour) => (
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
          onSaved={reload}
        />
      )}
    </div>
  );
}
