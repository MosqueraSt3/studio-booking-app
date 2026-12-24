'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { servicesApi, ServiceCategory, ServiceItem } from '@/lib/api';

// ─── Service Modal ────────────────────────────────────────────────────────────

interface ServiceFormData {
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  retouchPrice: string;
  retouchIntervalDays: string;
  categoryId: string;
  requiresPatchTest: boolean;
  showOnWeb: boolean;
}

function ServiceModal({
  initial,
  categories,
  onClose,
  onSaved,
}: {
  initial?: ServiceItem & { categoryId: string };
  categories: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ServiceFormData>({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    durationMinutes: initial?.durationMinutes ?? 60,
    price: initial ? Number(initial.price) : 0,
    retouchPrice: initial?.retouchPrice != null ? String(Number(initial.retouchPrice)) : '',
    retouchIntervalDays: initial?.retouchIntervalDays != null ? String(initial.retouchIntervalDays) : '',
    categoryId: initial?.categoryId ?? categories[0]?.id ?? '',
    requiresPatchTest: initial?.requiresPatchTest ?? false,
    showOnWeb: initial?.showOnWeb ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const body = {
        name: form.name,
        description: form.description || undefined,
        durationMinutes: Number(form.durationMinutes),
        price: Number(form.price),
        retouchPrice: form.retouchPrice !== '' ? Number(form.retouchPrice) : undefined,
        // null clears it: the client's cycle then falls back to the default
        retouchIntervalDays: form.retouchIntervalDays !== '' ? Number(form.retouchIntervalDays) : null,
        categoryId: form.categoryId,
        requiresPatchTest: form.requiresPatchTest,
        showOnWeb: form.showOnWeb,
      };
      if (initial) {
        await servicesApi.update(initial.id, body);
      } else {
        await servicesApi.create(body);
      }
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
        <h2 className="font-bold text-gray-900 mb-5">{initial ? 'Editar servicio' : 'Nuevo servicio'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sección *</label>
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
            <input
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
          </div>
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-brand-black/80 mb-1">Descripción</label>
            <textarea
              id="description"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
            <p className="text-xs text-brand-black/40 mt-1">Es la que ven las clientas en la página web.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Duración (min) *</label>
              <input
                type="number"
                required
                min={5}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio *</label>
              <input
                type="number"
                required
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Precio retoque <span className="text-gray-400 font-normal">(opcional)</span>
              </label>
              <input
                type="number"
                min={0}
                value={form.retouchPrice}
                onChange={(e) => setForm({ ...form, retouchPrice: e.target.value })}
                placeholder="Dejar vacío si no aplica"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
            </div>
            <div>
              <label htmlFor="retouchIntervalDays" className="block text-sm font-medium text-brand-black/80 mb-1">
                Retoque cada (días) <span className="text-brand-black/40 font-normal">(opcional)</span>
              </label>
              <input
                id="retouchIntervalDays"
                type="number"
                min={1}
                max={730}
                step={1}
                value={form.retouchIntervalDays}
                onChange={(e) => setForm({ ...form, retouchIntervalDays: e.target.value })}
                placeholder="Ej. 21"
                className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
              <p className="text-xs text-brand-black/40 mt-1">Define cuándo le toca retoque a la clienta.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="patchTest"
              checked={form.requiresPatchTest}
              onChange={(e) => setForm({ ...form, requiresPatchTest: e.target.checked })}
              className="rounded border-gray-300 text-brand-brown"
            />
            <label htmlFor="patchTest" className="text-sm text-gray-700">Requiere patch test</label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="showOnWeb"
              checked={form.showOnWeb}
              onChange={(e) => setForm({ ...form, showOnWeb: e.target.checked })}
              className="rounded border-brand-brown/30 text-brand-brown"
            />
            <label htmlFor="showOnWeb" className="text-sm text-brand-black/80">
              Mostrar en la página web <span className="text-brand-black/40">(con su precio, si está activo)</span>
            </label>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Crear servicio'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Category Modal ───────────────────────────────────────────────────────────

function CategoryModal({
  initial,
  onClose,
  onSaved,
}: {
  initial?: { id: string; name: string; slug: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: initial?.name ?? '', slug: initial?.slug ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (initial) {
        await servicesApi.updateCategory(initial.id, form);
      } else {
        await servicesApi.createCategory(form);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const autoSlug = (name: string) =>
    name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-gray-900 mb-5">{initial ? 'Editar sección' : 'Nueva sección'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
            <input
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ name: e.target.value, slug: autoSlug(e.target.value) })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Identificador (se crea solo) *</label>
            <input
              required
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Crear sección'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

interface EditingService extends ServiceItem {
  categoryId: string;
}

export default function ServicesPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN';
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<EditingService | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  const reload = () => {
    servicesApi.listAdmin().then(setCategories).finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, []);

  const toggle = async (id: string) => {
    await servicesApi.toggle(id);
    reload();
  };

  const deleteService = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el servicio "${name}"?`)) return;
    setDeletingServiceId(id);
    try {
      await servicesApi.remove(id);
      reload();
    } finally {
      setDeletingServiceId(null);
    }
  };

  const deleteCategory = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar la sección "${name}"? Esto también eliminará todos sus servicios.`)) return;
    setDeletingCategoryId(id);
    try {
      await servicesApi.removeCategory(id);
      reload();
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const flatCategories = categories.map(({ id, name, slug }) => ({ id, name, slug }));

  if (loading) return <p className="text-gray-400 text-sm">Cargando...</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-xl font-bold text-gray-900">Servicios</h1>
        {canEdit && <div className="flex gap-2">
          <button
            onClick={() => { setEditingCategory(null); setShowCategoryModal(true); }}
            className="px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            + Nueva sección
          </button>
          <button
            onClick={() => { setEditingService(null); setShowServiceModal(true); }}
            className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 transition-colors"
          >
            + Nuevo servicio
          </button>
        </div>}
      </div>

      <div className="space-y-6">
        {categories.length === 0 && (
          <p className="text-gray-400 text-sm">Sin secciones. Crea una sección primero.</p>
        )}
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 md:px-6 py-3 bg-brand-cream/40 border-b border-brand-brown/15 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-gray-700">{cat.name}</h2>
              {canEdit && <div className="flex gap-2">
                <button
                  onClick={() => { setEditingCategory({ id: cat.id, name: cat.name, slug: cat.slug }); setShowCategoryModal(true); }}
                  className="text-xs text-gray-500 hover:text-gray-700 border border-gray-300 rounded px-2 py-1 transition-colors"
                >
                  Editar sección
                </button>
                <button
                  onClick={() => deleteCategory(cat.id, cat.name)}
                  disabled={deletingCategoryId === cat.id}
                  className="text-xs text-red-400 hover:text-red-600 border border-red-200 rounded px-2 py-1 transition-colors disabled:opacity-40"
                >
                  Eliminar sección
                </button>
              </div>}
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Nombre</th>
                  <th className="hidden md:table-cell text-center px-4 py-2.5 text-xs text-brand-black/50 font-semibold uppercase">Duración</th>
                  <th className="text-right px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Precio</th>
                  <th className="hidden md:table-cell text-right px-4 py-2.5 text-xs text-brand-black/50 font-semibold uppercase">Retoque</th>
                  <th className="hidden md:table-cell text-right px-4 py-2.5 text-xs text-brand-black/40 font-semibold uppercase">Ciclo</th>
                  <th className="text-center px-4 py-2.5 text-xs text-gray-400 font-semibold uppercase">Estado</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {cat.services.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-4 text-center text-xs text-brand-black/40">Sin servicios en esta sección</td>
                  </tr>
                ) : (
                  cat.services.map((s) => (
                    <tr key={s.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{s.name}</p>
                        {!s.showOnWeb && <p className="text-xs text-brand-black/50">No sale en la página web</p>}
                        <p className="md:hidden text-xs text-brand-black/60">
                          {s.durationMinutes} min
                          {s.retouchPrice != null && ` · Retoque $${Number(s.retouchPrice).toLocaleString('es-CO')}`}
                        </p>
                        {s.description && <p className="hidden md:block text-xs text-brand-black/50 mt-0.5">{s.description}</p>}
                      </td>
                      <td className="hidden md:table-cell px-4 py-3 text-center text-brand-black/70">{s.durationMinutes} min</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        ${Number(s.price).toLocaleString('es-CO')}
                      </td>
                      <td className="hidden md:table-cell px-4 py-3 text-right text-brand-black/70">
                        {s.retouchPrice != null ? `$${Number(s.retouchPrice).toLocaleString('es-CO')}` : '—'}
                      </td>
                      <td className="hidden md:table-cell px-4 py-3 text-right text-brand-black/60">
                        {s.retouchIntervalDays != null ? `${s.retouchIntervalDays} días` : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {!canEdit ? (
                          <span className="text-xs text-brand-black/60">{s.isActive ? 'Activo' : 'Inactivo'}</span>
                        ) : s.isActive ? (
                          <button
                            onClick={() => toggle(s.id)}
                            title="Haz clic para desactivar"
                            className="group text-xs px-3 py-1 rounded-full font-medium transition-colors bg-green-100 text-green-700 hover:bg-red-100 hover:text-red-600"
                          >
                            <span className="group-hover:hidden">Activo</span>
                            <span className="hidden group-hover:inline">Desactivar</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => toggle(s.id)}
                            title="Haz clic para activar"
                            className="text-xs px-3 py-1 rounded-full font-medium transition-colors bg-amber-100 text-amber-700 hover:bg-green-100 hover:text-green-700"
                          >
                            Activar
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canEdit && <div className="flex flex-col items-end gap-3 md:flex-row md:items-center md:justify-end md:gap-2">
                          <button
                            onClick={() => { setEditingService({ ...s, categoryId: cat.id }); setShowServiceModal(true); }}
                            className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => deleteService(s.id, s.name)}
                            disabled={deletingServiceId === s.id}
                            className="text-xs text-gray-400 hover:text-red-600 transition-colors disabled:opacity-40"
                          >
                            Eliminar
                          </button>
                        </div>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {showServiceModal && (
        <ServiceModal
          initial={editingService ?? undefined}
          categories={flatCategories}
          onClose={() => setShowServiceModal(false)}
          onSaved={reload}
        />
      )}

      {showCategoryModal && (
        <CategoryModal
          initial={editingCategory ?? undefined}
          onClose={() => setShowCategoryModal(false)}
          onSaved={reload}
        />
      )}
    </div>
  );
}
