'use client';

import { useEffect, useState } from 'react';
import { availabilityApi, staffApi, AvailabilitySlot, StaffMember } from '@/lib/api';

function getWeekDates(anchor: Date): Date[] {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// ─── Bulk Create Modal ────────────────────────────────────────────────────────

function BulkCreateModal({
  staffId,
  weekDates,
  onClose,
  onSaved,
}: {
  staffId: string;
  weekDates: Date[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    fromDate: weekDates[0].toISOString().slice(0, 10),
    toDate: weekDates[6].toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '18:00',
    daysOfWeek: [1, 2, 3, 4, 5] as number[],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleDay = (day: number) => {
    setForm((f) => ({
      ...f,
      daysOfWeek: f.daysOfWeek.includes(day)
        ? f.daysOfWeek.filter((d) => d !== day)
        : [...f.daysOfWeek, day].sort(),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await availabilityApi.bulkCreate({ staffId, ...form });
      onSaved();
      onClose();
      alert(`${res.created} slots creados`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear slots');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-gray-900 mb-5">Agregar disponibilidad</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Desde *</label>
              <input type="date" required value={form.fromDate}
                onChange={(e) => setForm({ ...form, fromDate: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hasta *</label>
              <input type="date" required value={form.toDate}
                onChange={(e) => setForm({ ...form, toDate: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hora inicio *</label>
              <input type="time" required value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hora fin *</label>
              <input type="time" required value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Días de la semana</label>
            <div className="flex gap-1.5">
              {DAY_LABELS.map((label, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleDay(i)}
                  className={`flex-1 py-1.5 text-xs rounded font-medium transition-colors ${
                    form.daysOfWeek.includes(i)
                      ? 'bg-brand-brown text-white'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50">
              {saving ? 'Creando...' : 'Crear slots'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AvailabilityPage() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [anchor, setAnchor] = useState(new Date());
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [showBulk, setShowBulk] = useState(false);

  const weekDates = getWeekDates(anchor);

  useEffect(() => {
    staffApi.list().then((list) => {
      setStaffList(list);
      if (list.length > 0) setSelectedStaffId(list[0].id);
    });
  }, []);

  const reload = () => {
    if (!selectedStaffId) return;
    const from = weekDates[0].toISOString().slice(0, 10);
    const to = weekDates[6].toISOString().slice(0, 10);
    availabilityApi.getAdmin(selectedStaffId, from, to).then(setSlots);
  };

  useEffect(() => { reload(); }, [anchor, selectedStaffId]);

  const shift = (days: number) => {
    const d = new Date(anchor);
    d.setDate(d.getDate() + days);
    setAnchor(d);
  };

  const toggleBlock = async (slot: AvailabilitySlot) => {
    await availabilityApi.block(slot.id, { isBlocked: !slot.isBlocked });
    reload();
  };

  const deleteSlot = async (slot: AvailabilitySlot) => {
    await availabilityApi.delete(slot.id);
    reload();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-900">Disponibilidad</h1>
        <div className="flex items-center gap-2">
          {selectedStaffId && (
            <button
              onClick={() => setShowBulk(true)}
              className="px-3 py-1.5 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 transition-colors"
            >
              + Agregar slots
            </button>
          )}
          <button onClick={() => shift(-7)} className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            ← Anterior
          </button>
          <button onClick={() => shift(7)} className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Siguiente →
          </button>
        </div>
      </div>

      {staffList.length === 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          No hay miembros de staff. Crea uno en la sección <strong>Staff</strong>.
        </div>
      ) : (
        <>
          <div className="flex gap-2 mb-4 flex-wrap">
            {staffList.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStaffId(s.id)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  selectedStaffId === s.id
                    ? 'bg-brand-brown text-white'
                    : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {s.user.fullName}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="grid grid-cols-7 border-b border-gray-200">
              {weekDates.map((d, i) => (
                <div key={i} className="py-3 text-center border-r border-gray-100 last:border-0">
                  <p className="text-xs text-gray-400">{DAY_LABELS[d.getDay()]}</p>
                  <p className="text-sm font-medium text-gray-900">{d.getDate()}</p>
                  <p className="text-xs text-gray-400">{d.toLocaleString('es-CO', { month: 'short' })}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 min-h-[300px]">
              {weekDates.map((d, di) => {
                const daySlots = slots.filter(
                  (s) => s.slotDate.slice(0, 10) === d.toLocaleDateString('en-CA'),
                );
                return (
                  <div key={di} className="border-r border-gray-100 last:border-0 p-1 space-y-1">
                    {daySlots.length === 0 ? (
                      <p className="text-xs text-gray-200 text-center pt-2">—</p>
                    ) : (
                      daySlots.map((slot) => (
                        <div key={slot.id} className="group relative">
                          <button
                            onClick={() => toggleBlock(slot)}
                            title={slot.isBlocked ? `Bloqueado: ${slot.blockReason ?? ''}` : 'Clic para bloquear'}
                            className={`w-full text-xs py-1.5 rounded text-center transition-colors ${
                              slot.isBlocked
                                ? 'bg-red-100 text-red-600 hover:bg-red-200'
                                : 'bg-green-100 text-green-700 hover:bg-green-200'
                            }`}
                          >
                            {slot.startTime}–{slot.endTime}
                          </button>
                          <button
                            onClick={() => deleteSlot(slot)}
                            title="Eliminar slot"
                            className="absolute -top-1 -right-1 hidden group-hover:flex w-4 h-4 bg-gray-500 text-white rounded-full text-xs items-center justify-center hover:bg-red-500 transition-colors leading-none"
                          >
                            ×
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-gray-400 mt-2">
            Clic en un slot para bloquearlo/desbloquearlo · Pasa el cursor y usa × para eliminarlo
          </p>
        </>
      )}

      {showBulk && selectedStaffId && (
        <BulkCreateModal
          staffId={selectedStaffId}
          weekDates={weekDates}
          onClose={() => setShowBulk(false)}
          onSaved={reload}
        />
      )}
    </div>
  );
}
