'use client';

import { useEffect, useState } from 'react';
import {
  bookingsApi,
  availabilityApi,
  staffApi,
  servicesApi,
  BookingSummary,
  AvailabilitySlot,
  ServiceCategory,
  StaffSummary,
} from '@/lib/api';
import { BOOKING_SOURCES, BOOKING_SOURCE_LABELS, type BookingSource } from '@/lib/consent-and-source';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No asistió',
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
  NO_SHOW: 'bg-orange-100 text-orange-700',
};

interface Props {
  booking: BookingSummary;
  onClose: () => void;
  onSaved: () => void;
}

export default function EditBookingModal({ booking, onClose, onSaved }: Props) {
  const [date, setDate] = useState(booking.startsAt.slice(0, 10));
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [notes, setNotes] = useState(booking.notes ?? '');
  const [source, setSource] = useState<BookingSource | ''>(booking.source ?? '');
  const [priceCharged, setPriceCharged] = useState(String(Number(booking.priceCharged)));
  const [depositAmount, setDepositAmount] = useState(String(Number(booking.depositAmount)));
  const [fineAmount, setFineAmount] = useState(String(Number(booking.fineAmount)));

  // Status change
  const [cancelling, setCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');

  const [staffList, setStaffList] = useState<StaffSummary[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState(booking.staffId);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState(booking.service.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    staffApi.directory().then((all) => setStaffList(all.filter((s) => s.isActive)));
    servicesApi.listAdmin().then(setCategories);
  }, []);

  // A service fixed by mistake proposes its own price (retouch price for retouches); still editable.
  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const service = categories.flatMap((c) => c.services).find((s) => s.id === serviceId);
    if (!service) return;
    const price = booking.isRetouch && service.retouchPrice != null ? service.retouchPrice : service.price;
    setPriceCharged(String(Number(price)));
  };

  useEffect(() => {
    if (!date || !selectedStaffId) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    setSlots([]);
    availabilityApi
      .getPublic(selectedStaffId, date, selectedServiceId)
      .then(setSlots)
      .catch((err: unknown) => {
        setSlots([]);
        throw err;
      })
      .finally(() => setLoadingSlots(false));
  }, [date, selectedStaffId, selectedServiceId]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const body: Parameters<typeof bookingsApi.update>[1] = {};

      const newDate = date;
      const originalDate = booking.startsAt.slice(0, 10);
      const originalTime = new Date(booking.startsAt).toTimeString().slice(0, 5);

      if (selectedStaffId !== booking.staffId) body.staffId = selectedStaffId;
      if (selectedServiceId !== booking.service.id) body.serviceId = selectedServiceId;

      if (selectedSlot) {
        body.startsAt = new Date(`${newDate}T${selectedSlot.startTime}:00`).toISOString();
      } else if (newDate !== originalDate || selectedStaffId !== booking.staffId) {
        body.startsAt = new Date(`${newDate}T${originalTime}:00`).toISOString();
      }

      body.notes = notes;
      if (source !== (booking.source ?? '')) body.source = source || null;
      body.priceCharged = Number(priceCharged);
      body.depositAmount = Number(depositAmount);
      body.fineAmount = Number(fineAmount);

      await bookingsApi.update(booking.id, body);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (status: string) => {
    setSaving(true);
    setError('');
    try {
      await bookingsApi.updateStatus(booking.id, {
        status,
        cancellationReason: status === 'CANCELLED' ? cancellationReason : undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar estado');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError('');
    try {
      await bookingsApi.remove(booking.id);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar');
      setConfirmingDelete(false);
    } finally {
      setSaving(false);
    }
  };

  const currentTime = new Date(booking.startsAt).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-gray-900">{booking.client.fullName}</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                {booking.service.name}
                {booking.isRetouch && (
                  <span className="ml-1.5 text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                    Retoque
                  </span>
                )}
              </p>
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[booking.status] ?? ''}`}>
              {STATUS_LABELS[booking.status] ?? booking.status}
            </span>
          </div>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Staff */}
          {staffList.length > 1 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Colaboradora</p>
              <div className="flex gap-2 flex-wrap">
                {staffList.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedStaffId(s.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      selectedStaffId === s.id
                        ? 'bg-brand-brown text-white border-brand-brown'
                        : 'bg-white border-gray-300 text-gray-600 hover:border-brand-brown/50 hover:text-brand-brown'
                    }`}
                  >
                    {s.user.fullName.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Service: fixes a booking logged with the wrong service */}
          {categories.length > 0 && (
            <div>
              <label
                htmlFor="edit-booking-service"
                className="text-xs font-semibold text-brand-brown/70 uppercase tracking-wider block mb-1.5"
              >
                Servicio
              </label>
              <select
                id="edit-booking-service"
                value={selectedServiceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-brown"
              >
                {categories.map((cat) => (
                  <optgroup key={cat.id} label={cat.name}>
                    {cat.services
                      .filter((s) => s.isActive || s.id === booking.service.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.durationMinutes} min
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              {selectedServiceId !== booking.service.id && (
                <p className="text-xs text-brand-brown/70 mt-1.5">
                  La hora de fin y el precio se ajustan al nuevo servicio; revisa el precio antes de guardar.
                </p>
              )}
            </div>
          )}

          {/* Reschedule */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Reprogramar</p>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />

            {loadingSlots && <p className="text-xs text-gray-400 mt-2">Cargando horarios...</p>}

            {!loadingSlots && slots.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {slots.map((slot) => (
                  <button
                    key={slot.id}
                    onClick={() => setSelectedSlot((prev) => (prev?.id === slot.id ? null : slot))}
                    className={`py-1.5 text-xs rounded-lg border transition-colors ${
                      selectedSlot?.id === slot.id
                        ? 'bg-brand-brown text-white border-brand-brown'
                        : 'border-gray-300 hover:border-brand-brown/50 hover:text-brand-brown'
                    }`}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            )}

            {!loadingSlots && slots.length === 0 && date !== booking.startsAt.slice(0, 10) && (
              <p className="text-xs text-gray-400 mt-2">Sin horarios disponibles para esta fecha</p>
            )}

            <p className="text-xs text-gray-400 mt-1.5">
              Hora actual: {currentTime}
              {selectedSlot && ` → ${selectedSlot.startTime}`}
            </p>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">
              Notas
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Sin notas..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown resize-none"
            />
          </div>

          {/* Source */}
          <div>
            <label
              htmlFor="edit-booking-source"
              className="text-xs font-semibold text-brand-brown/70 uppercase tracking-wider block mb-1.5"
            >
              ¿Cómo se enteró?
            </label>
            <select
              id="edit-booking-source"
              value={source}
              onChange={(e) => setSource(e.target.value as BookingSource | '')}
              className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-brown"
            >
              <option value="">No se sabe</option>
              {BOOKING_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {BOOKING_SOURCE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          {/* Price + Deposit + Fine */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">
                Precio
              </label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={priceCharged}
                  onChange={(e) => setPriceCharged(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg pl-6 pr-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">
                Pase
              </label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg pl-6 pr-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-orange-500 uppercase tracking-wider block mb-1.5">
                Multa
              </label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={fineAmount}
                  onChange={(e) => setFineAmount(e.target.value)}
                  className="w-full border border-orange-200 rounded-lg pl-6 pr-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
            </div>
          </div>

          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          {/* Save */}
          {booking.status !== 'CANCELLED' && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-2 text-sm font-medium bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          )}

          {/* Reactivar cita cancelada */}
          {booking.status === 'CANCELLED' && (
            <div className="border-t border-gray-100 pt-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Reactivar cita
              </p>
              <button
                onClick={() => handleStatus('PENDING')}
                disabled={saving}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 disabled:opacity-50"
              >
                {saving ? 'Procesando...' : 'Volver a Pendiente'}
              </button>
              <p className="text-xs text-gray-400 mt-1.5">
                La cita regresará a estado Pendiente para ser confirmada nuevamente.
              </p>
            </div>
          )}

          {/* Status actions */}
          {(booking.status === 'PENDING' || booking.status === 'CONFIRMED' || booking.status === 'COMPLETED') && (
            <div className="border-t border-gray-100 pt-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Cambiar estado
              </p>
              <div className="flex gap-2 flex-wrap">
                {booking.status === 'PENDING' && (
                  <button
                    onClick={() => handleStatus('CONFIRMED')}
                    disabled={saving}
                    className="px-3 py-1.5 text-xs font-medium rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:opacity-50"
                  >
                    Confirmar
                  </button>
                )}
                {booking.status === 'CONFIRMED' && (
                  <>
                    <button
                      onClick={() => handleStatus('COMPLETED')}
                      disabled={saving}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50"
                    >
                      Completada
                    </button>
                    <button
                      onClick={() => handleStatus('NO_SHOW')}
                      disabled={saving}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-orange-100 text-orange-700 hover:bg-orange-200 disabled:opacity-50"
                    >
                      No asistió
                    </button>
                  </>
                )}
                {!cancelling && (
                  <button
                    onClick={() => setCancelling(true)}
                    disabled={saving}
                    className="px-3 py-1.5 text-xs font-medium rounded-full bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50"
                  >
                    Cancelar cita
                  </button>
                )}
              </div>

              {cancelling && (
                <div className="mt-3 space-y-2">
                  <input
                    type="text"
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    placeholder="Motivo de cancelación..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleStatus('CANCELLED')}
                      disabled={saving || !cancellationReason.trim()}
                      className="flex-1 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                    >
                      Confirmar cancelación
                    </button>
                    <button
                      onClick={() => { setCancelling(false); setCancellationReason(''); }}
                      className="px-3 text-xs text-gray-500 hover:text-gray-700"
                    >
                      Atrás
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Delete: only for bookings logged by mistake */}
        <div className="px-6 pb-4">
          <div className="border-t border-brand-brown/10 pt-4">
            {!confirmingDelete ? (
              <button
                onClick={() => setConfirmingDelete(true)}
                disabled={saving}
                className="text-xs font-medium text-brand-brown/70 underline underline-offset-2 hover:text-brand-brown disabled:opacity-50"
              >
                Eliminar cita creada por error
              </button>
            ) : (
              <div className="space-y-2 rounded-lg bg-brand-cream/60 p-3">
                <p className="text-xs text-brand-black">
                  Esta acción no se puede deshacer. Elimina la cita de reportes, finanzas y estadísticas.
                  Si la cita no ocurrió, mejor cancélala.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleDelete}
                    disabled={saving}
                    className="flex-1 py-1.5 text-xs font-medium bg-brand-black text-brand-white rounded-lg hover:opacity-80 disabled:opacity-50"
                  >
                    {saving ? 'Eliminando...' : 'Sí, eliminar'}
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    className="px-3 text-xs text-brand-brown/70 hover:text-brand-brown"
                  >
                    Atrás
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className="w-full py-2 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
