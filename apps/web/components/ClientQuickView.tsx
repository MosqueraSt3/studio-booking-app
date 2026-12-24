'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clientsApi } from '@/lib/api';
import { calcAge, formatBirthDate, missingProfileFields } from '@/lib/client-profile';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No show',
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-orange-100 text-orange-700',
};

const RECENT_LIMIT = 5;

interface ClientQuickViewData {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: string | null;
  favoriteColor: string | null;
  createdAt: string;
  bookings: Array<{
    id: string;
    startsAt: string;
    status: string;
    isRetouch: boolean;
    priceCharged: string;
    service: { name: string };
  }>;
}

export const ClientQuickView = ({ clientId }: { clientId: string }) => {
  const [client, setClient] = useState<ClientQuickViewData | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setClient(null);
    setError(false);
    clientsApi
      .findOne(clientId)
      .then((c) => setClient(c as ClientQuickViewData))
      .catch(() => setError(true));
  }, [clientId]);

  if (error) {
    return <p className="text-xs text-gray-400">No se pudo cargar la información de la clienta</p>;
  }

  if (!client) {
    return <div className="h-14 rounded-xl border border-gray-200 bg-gray-50 animate-pulse" />;
  }

  const age = calcAge(client.birthDate);
  const missing = missingProfileFields(client);
  const recent = client.bookings.slice(0, RECENT_LIMIT);
  const lastCompleted = client.bookings.find((b) => b.status === 'COMPLETED');

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
      >
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
            <span className="truncate">{client.fullName}</span>
            {age !== null && <span className="text-gray-400 font-normal shrink-0">· {age} años</span>}
            {missing.length > 0 && (
              <span
                title={`Información incompleta: falta ${missing.join(', ')}`}
                className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
              />
            )}
          </p>
          <p className="text-xs text-gray-500 truncate">
            {client.bookings.length} {client.bookings.length === 1 ? 'cita' : 'citas'}
            {lastCompleted && (
              <>
                {' '}· último: {lastCompleted.service.name}
                {lastCompleted.isRetouch && ' (retoque)'} el{' '}
                {new Date(lastCompleted.startsAt).toLocaleDateString('es-CO')}
              </>
            )}
          </p>
        </div>
        <span className="text-xs text-brand-brown shrink-0">{open ? 'Ocultar ▴' : 'Ver info ▾'}</span>
      </button>

      {open && (
        <div className="border-t border-gray-100 px-4 py-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-400">Teléfono</p>
              <p className="font-medium">{client.phone ?? '—'}</p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-400">Correo</p>
              <p className="font-medium truncate">{client.email}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Fecha de nacimiento</p>
              <p className="font-medium">{formatBirthDate(client.birthDate)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Color favorito</p>
              <p className="font-medium">{client.favoriteColor ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Clienta desde</p>
              <p className="font-medium">{new Date(client.createdAt).toLocaleDateString('es-CO')}</p>
            </div>
          </div>

          {missing.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-amber-700">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Falta {missing.join(', ')}
            </p>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Últimos servicios</p>
            {recent.length === 0 ? (
              <p className="text-sm text-gray-400">Sin citas anteriores</p>
            ) : (
              <ul className="divide-y divide-gray-100 text-sm">
                {recent.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="text-gray-900 truncate">
                        {b.service.name}
                        {b.isRetouch && (
                          <span className="ml-1.5 text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                            Retoque
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-400">
                        {new Date(b.startsAt).toLocaleDateString('es-CO')} · ${Number(b.priceCharged).toLocaleString('es-CO')}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${STATUS_COLORS[b.status] ?? 'bg-gray-100 text-gray-600'}`}>
                      {STATUS_LABELS[b.status] ?? b.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href={`/clients/${client.id}`}
            target="_blank"
            className="inline-block text-xs text-gray-500 hover:text-brand-brown"
          >
            Ver ficha completa ↗
          </Link>
        </div>
      )}
    </div>
  );
};
