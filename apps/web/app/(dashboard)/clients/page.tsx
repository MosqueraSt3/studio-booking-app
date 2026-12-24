'use client';

import { localDay } from '@/lib/dates';
import { useCallback, useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { useRemote } from '@/lib/use-remote';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { clientsApi, ClientSummary } from '@/lib/api';
import { calcAge, deleteClientQuestion, missingProfileFields } from '@/lib/client-profile';

interface ClientFormData {
  fullName: string;
  email: string;
  phone: string;
  birthDate: string;
  favoriteColor: string;
}

function ClientModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ClientFormData>({
    fullName: '',
    email: '',
    phone: '',
    birthDate: '',
    favoriteColor: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await clientsApi.create({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone || undefined,
        birthDate: form.birthDate || undefined,
        favoriteColor: form.favoriteColor.trim() || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-gray-900 mb-5">Nuevo cliente</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre completo *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              placeholder="María García"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Correo *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              placeholder="maria@ejemplo.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              placeholder="+57 300 000 0000"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de nacimiento</label>
              <input
                type="date"
                value={form.birthDate}
                max={localDay(new Date())}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Color favorito</label>
              <input
                value={form.favoriteColor}
                maxLength={50}
                onChange={(e) => setForm({ ...form, favoriteColor: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                placeholder="Rosado"
              />
            </div>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Guardando...' : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClientsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [onlyInactive, setOnlyInactive] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(() => clientsApi.list({ search: search || undefined, inactive: onlyInactive, page, limit: 20 }), [search, onlyInactive, page]);
  const { data: result, loading, failed, reload } = useRemote<Awaited<ReturnType<typeof load>> | null>(load, null);
  const clients = result?.data ?? [];
  const totalPages = result?.totalPages ?? 1;

  // Data is kept for 3 years after the last booking (DATA_GOVERNANCE.md): ADMIN is told when someone is past it
  const isAdmin = user?.role === 'ADMIN';
  const countInactive = useCallback(
    () => (isAdmin ? clientsApi.list({ inactive: true, limit: 1 }).then((r) => r.total) : Promise.resolve(0)),
    [isAdmin],
  );
  const { data: inactiveTotal, reload: recount } = useRemote(countInactive, 0);

  const showInactive = (show: boolean) => {
    setOnlyInactive(show);
    setSearch('');
    setPage(1);
  };

  const handleDelete = async ({ id, fullName, _count }: ClientSummary) => {
    if (!confirm(deleteClientQuestion(fullName, _count.bookings))) return;
    setDeletingId(id);
    try {
      await clientsApi.remove(id);
      void reload();
      void recount();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-900">Clientes</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 transition-colors"
        >
          + Nuevo cliente
        </button>
      </div>

      {(inactiveTotal > 0 || onlyInactive) && (
        <div className="bg-brand-cream/40 border border-brand-brown/15 rounded-xl px-4 py-3 mb-4 text-sm text-brand-black/70">
          <p>
            {inactiveTotal === 0
              ? 'Ya no quedan clientas con más de 3 años sin citas.'
              : `${inactiveTotal === 1 ? '1 clienta lleva' : `${inactiveTotal} clientas llevan`} más de 3 años sin citas. Revisa si todavía necesitas sus datos; si no, elimínalos.`}
          </p>
          <button onClick={() => showInactive(!onlyInactive)} className="mt-1 font-medium text-brand-brown underline">
            {onlyInactive ? 'Ver todas las clientas' : 'Ver cuáles son'}
          </button>
        </div>
      )}

      <input
        type="search"
        placeholder="Buscar por nombre, correo o teléfono..."
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="w-full md:max-w-sm border border-brand-brown/30 rounded-lg px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-brand-brown"
      />

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Nombre</th>
              <th className="hidden md:table-cell text-left px-4 py-3 text-xs font-semibold text-brand-black/60 uppercase">Teléfono</th>
              <th className="hidden md:table-cell text-center px-4 py-3 text-xs font-semibold text-brand-black/60 uppercase">Edad</th>
              <th className="hidden md:table-cell text-center px-4 py-3 text-xs font-semibold text-brand-black/60 uppercase">Citas</th>
              <th className="hidden md:table-cell text-left px-4 py-3 text-xs font-semibold text-brand-black/60 uppercase">Última cita</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Cargando...</td></tr>
            ) : failed ? (
              <tr><td colSpan={6}><LoadFailed what="las clientas" onRetry={reload} /></td></tr>
            ) : clients.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No se encontraron clientes</td></tr>
            ) : (
              clients.map((c) => {
                const missing = missingProfileFields(c);
                const age = calcAge(c.birthDate);
                return (
                <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <Link prefetch={false} href={`/clients/${c.id}`} className="font-medium text-gray-900 hover:text-brand-brown">
                        {c.fullName}
                      </Link>
                      {missing.length > 0 && (
                        <span
                          title={`Información incompleta: falta ${missing.join(', ')}`}
                          className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 cursor-help"
                        >
                          <span className="sr-only">Información incompleta: falta {missing.join(', ')}</span>
                        </span>
                      )}
                    </div>
                    <p className="hidden md:block text-xs text-brand-black/50">{c.email}</p>
                    <p className="md:hidden text-brand-black/60">
                      {c.phone ?? 'Sin teléfono'} · {c._count.bookings} {c._count.bookings === 1 ? 'cita' : 'citas'}
                    </p>
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-brand-black/70">{c.phone ?? '—'}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-center text-brand-black/70">{age ?? '—'}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-center text-brand-black/70">{c._count.bookings}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-brand-black/70">
                    {c.bookings[0] ? new Date(c.bookings[0].startsAt).toLocaleDateString('es-CO') : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {user?.role === 'ADMIN' && (
                      <button
                        onClick={() => handleDelete(c)}
                        disabled={deletingId === c.id}
                        className="text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                      >
                        Eliminar
                      </button>
                    )}
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && clients.some((c) => missingProfileFields(c).length > 0) && (
        <p className="flex items-center gap-1.5 mt-2 text-xs text-gray-400">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          Información incompleta (abre la ficha para ver qué falta)
        </p>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
            ← Anterior
          </button>
          <span className="px-3 py-1.5 text-sm text-gray-600">{page} / {totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40">
            Siguiente →
          </button>
        </div>
      )}

      {showCreate && <ClientModal onClose={() => setShowCreate(false)} onSaved={reload} />}
    </div>
  );
}
