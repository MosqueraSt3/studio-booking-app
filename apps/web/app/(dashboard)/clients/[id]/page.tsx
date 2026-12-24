'use client';

import { localDay } from '@/lib/dates';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { clientsApi, type ClientConsent } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ConsentCard } from '@/components/ConsentCard';
import { calcAge, deleteClientQuestion, formatBirthDate, missingProfileFields, toDateInputValue } from '@/lib/client-profile';

interface BookingRow {
  id: string;
  startsAt: string;
  status: string;
  service: { name: string };
  priceCharged: string;
}

interface NoteRow {
  id: string;
  content: string;
  createdAt: string;
  staff: { user: { fullName: string } };
}

interface ClientDetail extends ClientConsent {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: string | null;
  favoriteColor: string | null;
  createdAt: string;
  bookings: BookingRow[];
  clientNotes: NoteRow[];
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No asistió',
};

const STATUS_COLOR: Record<string, string> = {
  CONFIRMED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-orange-100 text-orange-700',
  PENDING: 'bg-yellow-100 text-yellow-700',
};

function EditModal({
  client,
  onClose,
  onSaved,
}: {
  client: ClientDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    fullName: client.fullName,
    email: client.email,
    phone: client.phone ?? '',
    birthDate: toDateInputValue(client.birthDate),
    favoriteColor: client.favoriteColor ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await clientsApi.update(client.id, {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone || undefined,
        birthDate: form.birthDate || null,
        favoriteColor: form.favoriteColor.trim() || null,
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
        <h2 className="font-bold text-gray-900 mb-5">Editar cliente</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre completo *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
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
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    clientsApi.findOne(id).then((c) => setClient(c as ClientDetail));
  };

  useEffect(() => { load(); }, [id]);

  const addNote = async () => {
    if (!noteContent.trim()) return;
    setSubmittingNote(true);
    try {
      await clientsApi.addNote(id, { content: noteContent });
      setNoteContent('');
      load();
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!client) return;
    if (!confirm(deleteClientQuestion(client.fullName, client.bookings.length))) return;
    setDeleting(true);
    try {
      await clientsApi.remove(id);
      router.push('/clients');
    } finally {
      setDeleting(false);
    }
  };

  if (!client) return <p className="text-gray-400 text-sm">Cargando...</p>;

  const age = calcAge(client.birthDate);
  const missing = missingProfileFields(client);

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Client info card */}
      <div className="bg-white rounded-xl border border-brand-brown/15 p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{client.fullName}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{client.email}</p>
            {missing.length > 0 && (
              <p className="flex items-center gap-1.5 mt-2 text-xs text-amber-700">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Falta {missing.join(', ')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {user?.role === 'ADMIN' && (
              <button
                onClick={() => clientsApi.downloadData(id)}
                title="Todo lo que el estudio guarda de ella, por si lo pide"
                className="px-3 py-1.5 text-sm border border-brand-brown/30 rounded-lg hover:bg-brand-cream/40 transition-colors"
              >
                Descargar sus datos
              </button>
            )}
            <button
              onClick={() => setShowEdit(true)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Editar
            </button>
            {user?.role === 'ADMIN' && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40"
              >
                {deleting ? 'Eliminando...' : 'Eliminar datos'}
              </button>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-gray-400">Teléfono</p>
            <p className="font-medium">{client.phone ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Fecha de nacimiento</p>
            <p className="font-medium">
              {formatBirthDate(client.birthDate)}
              {age !== null && <span className="text-gray-500 font-normal"> · {age} años</span>}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Color favorito</p>
            <p className="font-medium">{client.favoriteColor ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Cliente desde</p>
            <p className="font-medium">{new Date(client.createdAt).toLocaleDateString('es-CO')}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Total citas</p>
            <p className="font-medium">{client.bookings.length}</p>
          </div>
        </div>
      </div>

      <ConsentCard key={`${client.promotionsConsent}-${client.consentFormVersion}-${client.consentFormSignedAt}`} clientId={client.id} consent={client} onSaved={load} />

      {/* Booking history */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Historial de citas</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Fecha</th>
              <th className="text-left px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Servicio</th>
              <th className="text-center px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Estado</th>
              <th className="text-right px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Valor</th>
            </tr>
          </thead>
          <tbody>
            {client.bookings.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">Sin citas</td></tr>
            ) : (
              client.bookings.map((b) => (
                <tr key={b.id} className="border-b border-gray-100 last:border-0">
                  <td className="px-4 py-3">{new Date(b.startsAt).toLocaleDateString('es-CO')}</td>
                  <td className="px-4 py-3">{b.service.name}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[b.status] ?? 'bg-gray-100 text-gray-600'}`}>
                      {STATUS_LABEL[b.status] ?? b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">${Number(b.priceCharged).toLocaleString('es-CO')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Notes */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Notas</h2>
        <div className="space-y-3 mb-4">
          {client.clientNotes.length === 0 ? (
            <p className="text-sm text-gray-400">Sin notas</p>
          ) : (
            client.clientNotes.map((n) => (
              <div key={n.id} className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                <p className="text-sm text-gray-900">{n.content}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {n.staff.user.fullName} · {new Date(n.createdAt).toLocaleDateString('es-CO')}
                </p>
              </div>
            ))
          )}
        </div>
        <div className="flex gap-2">
          <textarea
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Agregar nota..."
            rows={2}
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown resize-none"
          />
          <button
            onClick={addNote}
            disabled={submittingNote || !noteContent.trim()}
            className="px-4 py-2 bg-brand-brown text-white text-sm rounded-lg hover:brightness-90 disabled:opacity-50 self-end"
          >
            Guardar
          </button>
        </div>
      </div>

      {showEdit && <EditModal client={client} onClose={() => setShowEdit(false)} onSaved={load} />}
    </div>
  );
}
