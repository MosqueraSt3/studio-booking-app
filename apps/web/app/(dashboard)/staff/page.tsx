'use client';

import { useEffect, useState } from 'react';
import { staffApi, servicesApi, StaffMember, ServiceCategory } from '@/lib/api';

// ─── Create Modal ─────────────────────────────────────────────────────────────

function CreateStaffModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    bio: '',
    instagramUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await staffApi.create({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone || undefined,
        bio: form.bio || undefined,
        instagramUrl: form.instagramUrl || undefined,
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
        <h2 className="font-bold text-gray-900 mb-5">Nueva profesional</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre completo *</label>
              <input required autoFocus value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Correo *</label>
              <input required type="email" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña *</label>
              <input required type="password" minLength={12} maxLength={72} autoComplete="new-password" title="Mínimo 12 caracteres" value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
              <input value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+57 300 000 0000"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Instagram URL</label>
              <input value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                placeholder="https://instagram.com/..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
              <textarea value={form.bio} rows={2}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown resize-none" />
            </div>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Guardando...' : 'Crear'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────

function EditStaffModal({
  staff,
  onClose,
  onSaved,
}: {
  staff: StaffMember;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    fullName: staff.user.fullName,
    phone: staff.user.phone ?? '',
    bio: staff.bio ?? '',
    instagramUrl: staff.instagramUrl ?? '',
    isActive: staff.isActive,
    displayOrder: staff.displayOrder,
    isPartner: staff.isPartner,
    commissionPct: staff.commissionPct ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await staffApi.update(staff.id, {
        fullName: form.fullName,
        phone: form.phone || undefined,
        bio: form.bio || undefined,
        instagramUrl: form.instagramUrl || undefined,
        isActive: form.isActive,
        displayOrder: Number(form.displayOrder),
        isPartner: form.isPartner,
        commissionPct: form.isPartner ? null : (form.commissionPct !== '' ? Number(form.commissionPct) : null),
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
        <h2 className="font-bold text-gray-900 mb-5">Editar {staff.user.fullName}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre completo *</label>
              <input required autoFocus value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
              <input value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Orden</label>
              <input type="number" min={0} value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Instagram URL</label>
              <input value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div className="flex items-center gap-2 pt-4">
              <input type="checkbox" id="isActive" checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded border-gray-300 text-brand-brown" />
              <label htmlFor="isActive" className="text-sm text-gray-700">Activo</label>
            </div>
            <div className="flex items-center gap-2 pt-4">
              <input type="checkbox" id="isPartner" checked={form.isPartner}
                onChange={(e) => setForm({ ...form, isPartner: e.target.checked, commissionPct: e.target.checked ? '' : form.commissionPct })}
                className="rounded border-gray-300 text-brand-brown" />
              <label htmlFor="isPartner" className="text-sm text-gray-700">Es socia</label>
            </div>
            {!form.isPartner && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Comisión (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={form.commissionPct}
                  onChange={(e) => setForm({ ...form, commissionPct: e.target.value })}
                  placeholder="ej: 40"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            )}
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Bio</label>
              <textarea value={form.bio} rows={2}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown resize-none" />
            </div>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Services Modal ───────────────────────────────────────────────────────────

function ServicesModal({
  staff,
  categories,
  onClose,
  onSaved,
}: {
  staff: StaffMember;
  categories: ServiceCategory[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(
    new Set(staff.staffServices.map((ss) => ss.serviceId)),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await staffApi.setServices(staff.id, Array.from(selected));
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
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-gray-900 mb-1">Servicios de {staff.user.fullName}</h2>
        <p className="text-xs text-gray-400 mb-4">Selecciona los servicios que puede realizar</p>
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {categories.map((cat) => (
            <div key={cat.id}>
              <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5">{cat.name}</p>
              <div className="space-y-1">
                {cat.services.map((s) => (
                  <label key={s.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)}
                      className="rounded border-gray-300 text-brand-brown" />
                    <span className="text-sm text-gray-800">{s.name}</span>
                    <span className="ml-auto text-xs text-gray-400">{s.durationMinutes} min</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2 mt-3">{error}</p>}
        <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 mt-4">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [managingServices, setManagingServices] = useState<StaffMember | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const reload = () => {
    Promise.all([staffApi.list(), servicesApi.listAdmin()])
      .then(([s, c]) => { setStaff(s); setCategories(c); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, []);

  const handleDelete = async (s: StaffMember) => {
    if (!confirm(`¿Desactivar a ${s.user.fullName}? Ya no podrá entrar a la app y se borrará su disponibilidad. Sus citas, notas e ingresos se conservan.`)) return;
    setDeletingId(s.id);
    try {
      await staffApi.remove(s.id);
      reload();
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <p className="text-gray-400 text-sm">Cargando...</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold text-gray-900">Equipo</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 transition-colors"
        >
          + Nueva profesional
        </button>
      </div>

      <div className="bg-brand-white rounded-xl border border-brand-brown/15 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Nombre</th>
              <th className="hidden md:table-cell text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Contacto</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Servicios</th>
              <th className="hidden md:table-cell text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Rol · Comisión</th>
              <th className="hidden md:table-cell text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {staff.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Aún no hay profesionales</td></tr>
            ) : (
              staff.map((s) => (
                <tr key={s.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{s.user.fullName}</p>
                    <p className="md:hidden text-xs text-brand-black/60">
                      {s.isPartner ? 'Socia' : s.commissionPct ? `${s.commissionPct}% comisión` : 'Sin comisión'}
                      {!s.isActive && ' · Inactiva'}
                    </p>
                    {s.bio && <p className="hidden md:block text-xs text-brand-black/50 mt-0.5 truncate max-w-xs">{s.bio}</p>}
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-brand-black/70">
                    <p>{s.user.email}</p>
                    {s.user.phone && <p className="text-xs text-gray-400">{s.user.phone}</p>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => setManagingServices(s)}
                      className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600 hover:bg-brand-cream hover:text-brand-brown transition-colors"
                    >
                      {s.staffServices.length} servicio{s.staffServices.length !== 1 ? 's' : ''}
                    </button>
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-center">
                    {s.isPartner ? (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-brand-cream text-brand-brown">Socia</span>
                    ) : s.commissionPct ? (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700">{s.commissionPct}% comisión</span>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-center">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {s.isActive ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-col items-end gap-3 md:flex-row md:items-center md:justify-end md:gap-2">
                      <button onClick={() => setEditing(s)} className="text-xs text-gray-400 hover:text-gray-700 transition-colors">
                        Editar
                      </button>
                      {s.isActive && <button
                        onClick={() => handleDelete(s)}
                        disabled={deletingId === s.id}
                        className="text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                      >
                        Desactivar
                      </button>}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCreate && <CreateStaffModal onClose={() => setShowCreate(false)} onSaved={reload} />}
      {editing && <EditStaffModal staff={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {managingServices && (
        <ServicesModal
          staff={managingServices}
          categories={categories}
          onClose={() => setManagingServices(null)}
          onSaved={reload}
        />
      )}
    </div>
  );
}
