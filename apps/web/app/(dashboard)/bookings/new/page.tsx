'use client';

import { BOOKING_SOURCES, BOOKING_SOURCE_LABELS, type BookingSource } from '@/lib/consent-and-source';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  bookingsApi,
  clientsApi,
  servicesApi,
  staffApi,
  availabilityApi,
  ServiceCategory,
  AvailabilitySlot,
  ClientSummary,
  StaffSummary,
} from '@/lib/api';
import { ClientQuickView } from '@/components/ClientQuickView';

type Step = 1 | 2 | 3 | 4;

interface SelectedService {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  isRetouch: boolean;
}

function selectionKey(id: string, isRetouch: boolean) {
  return `${id}:${isRetouch ? 'retouch' : 'full'}`;
}

export default function NewBookingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [clientSearch, setClientSearch] = useState('');
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [selectedClient, setSelectedClient] = useState<{ id: string; fullName: string } | null>(null);

  // Step 2
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [selectedServices, setSelectedServices] = useState<SelectedService[]>([]);

  // Step 3
  const [staffList, setStaffList] = useState<StaffSummary[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);

  // Step 4
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState<BookingSource | ''>('');
  const [sourceCode, setSourceCode] = useState('');
  const [deposit, setDeposit] = useState('');
  const [fine, setFine] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // ── Derived ──────────────────────────────────────────────────────────────────

  const totalDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
  const fineNum = fine !== '' ? Number(fine) : 0;
  const depositNum = deposit !== '' ? Number(deposit) : 0;
  const totalFinal = totalPrice + fineNum;

  // ── Effects ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (clientSearch.length < 2) { setClients([]); return; }
    const timer = setTimeout(() => {
      clientsApi.list({ search: clientSearch, limit: 10 }).then((r) => setClients(r.data));
    }, 300);
    return () => clearTimeout(timer);
  }, [clientSearch]);

  useEffect(() => {
    if (step === 2) servicesApi.listAdmin().then(setCategories);
  }, [step]);

  useEffect(() => {
    if (step === 3 && selectedServices.length > 0) {
      const selectedServiceIds = new Set(selectedServices.map((s) => s.id));
      staffApi.directory().then((all) => {
        // only staff that offer ALL selected services and are active
        const filtered = all.filter(
          (s) =>
            s.isActive &&
            [...selectedServiceIds].every((id) =>
              s.staffServices.some((ss) => ss.serviceId === id),
            ),
        );
        setStaffList(filtered);
        if (filtered.length === 1) setSelectedStaffId(filtered[0].id);
      });
    }
  }, [step, selectedServices]);

  useEffect(() => {
    if (!selectedStaffId || !selectedDate || selectedServices.length === 0) return;
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    // use first service's id for availability lookup, pass total duration
    availabilityApi
      .getPublic(selectedStaffId, selectedDate, selectedServices[0].id, totalDuration)
      .then(setSlots)
      .catch((err: unknown) => {
        setSlots([]);
        throw err;
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedStaffId, selectedDate, selectedServices, totalDuration]);

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const toggleService = (svc: SelectedService) => {
    const key = selectionKey(svc.id, svc.isRetouch);
    setSelectedServices((prev) => {
      const exists = prev.some((p) => selectionKey(p.id, p.isRetouch) === key);
      if (exists) return prev.filter((p) => selectionKey(p.id, p.isRetouch) !== key);
      return [...prev, svc];
    });
  };

  const isSelected = (id: string, isRetouch: boolean) =>
    selectedServices.some((s) => selectionKey(s.id, s.isRetouch) === selectionKey(id, isRetouch));

  const handleSubmit = async () => {
    if (!selectedClient || selectedServices.length === 0 || !selectedSlot || !selectedStaffId) return;
    setSubmitting(true);
    setError('');
    try {
      let currentStart = new Date(`${selectedDate}T${selectedSlot.startTime}:00`);

      for (let i = 0; i < selectedServices.length; i++) {
        const svc = selectedServices[i];
        await bookingsApi.create({
          clientId: selectedClient.id,
          staffId: selectedStaffId,
          serviceId: svc.id,
          startsAt: currentStart.toISOString(),
          isRetouch: svc.isRetouch,
          notes: notes || undefined,
          source: source || undefined,
          sourceCode: source && sourceCode.trim() ? sourceCode.trim() : undefined,
          priceCharged: svc.price,
          depositAmount: i === 0 && depositNum > 0 ? depositNum : undefined,
          fineAmount: i === 0 && fineNum > 0 ? fineNum : undefined,
        });
        currentStart = new Date(currentStart.getTime() + svc.durationMinutes * 60000);
      }

      router.push('/agenda');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la cita');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);

  // ── UI ───────────────────────────────────────────────────────────────────────

  const STEPS = ['Cliente', 'Servicio', 'Fecha y hora', 'Confirmar'];

  return (
    <div className="max-w-lg">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Nueva cita</h1>

      {/* Step indicator */}
      <div className="flex items-center gap-1 mb-8">
        {STEPS.map((label, i) => {
          const s = (i + 1) as Step;
          const done = s < step;
          const active = s === step;
          return (
            <div key={s} className="flex items-center gap-1 flex-1">
              <div className="flex flex-col items-center">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  done ? 'bg-green-500 text-white' : active ? 'bg-brand-brown text-white' : 'bg-gray-200 text-gray-500'
                }`}>
                  {done ? '✓' : s}
                </div>
                <span className="text-xs text-gray-400 mt-1 text-center">{label}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px mb-5 ${done ? 'bg-green-400' : 'bg-gray-200'}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* ── Step 1: Client ─────────────────────────────────────────────────── */}
      {step === 1 && (
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Buscar cliente por nombre o correo..."
            value={clientSearch}
            onChange={(e) => setClientSearch(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            autoFocus
          />
          {clients.length > 0 && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              {clients.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setSelectedClient(c); setStep(2); }}
                  className="w-full text-left px-4 py-3 hover:bg-brand-cream border-b border-gray-100 last:border-0 transition-colors"
                >
                  <p className="text-sm font-medium text-gray-900">{c.fullName}</p>
                  <p className="text-xs text-gray-500">{c.email}</p>
                </button>
              ))}
            </div>
          )}
          {clientSearch.length >= 2 && clients.length === 0 && (
            <p className="text-sm text-gray-400">Sin resultados para &ldquo;{clientSearch}&rdquo;</p>
          )}
        </div>
      )}

      {/* ── Step 2: Service (multi-select) ─────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-5">
          {selectedClient && <ClientQuickView clientId={selectedClient.id} />}

          {categories.map((cat) => {
            const active = cat.services.filter((s) => s.isActive);
            if (active.length === 0) return null;
            return (
              <div key={cat.id}>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                  {cat.name}
                </h3>
                <div className="space-y-1">
                  {active.map((s) => {
                    const hasRetouch = s.retouchPrice != null;
                    const fullSelected = isSelected(s.id, false);
                    const retouchSelected = isSelected(s.id, true);
                    return (
                      <div key={s.id} className="border border-gray-200 rounded-lg overflow-hidden">
                        {/* Service row */}
                        <button
                          onClick={() =>
                            toggleService({
                              id: s.id,
                              name: s.name,
                              durationMinutes: s.durationMinutes,
                              price: Number(s.price),
                              isRetouch: false,
                            })
                          }
                          className={`w-full text-left flex justify-between items-center px-4 py-3 transition-colors ${
                            fullSelected ? 'bg-brand-cream' : 'hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                              fullSelected ? 'bg-brand-brown border-brand-brown' : 'border-gray-300'
                            }`}>
                              {fullSelected && (
                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-900">{s.name}</p>
                              <p className="text-xs text-gray-500">{s.durationMinutes} min</p>
                            </div>
                          </div>
                          <p className="text-sm font-semibold text-brand-brown">
                            ${Number(s.price).toLocaleString('es-CO')}
                          </p>
                        </button>

                        {/* Retouch row */}
                        {hasRetouch && (
                          <button
                            onClick={() =>
                              toggleService({
                                id: s.id,
                                name: s.name,
                                durationMinutes: s.durationMinutes,
                                price: Number(s.retouchPrice),
                                isRetouch: true,
                              })
                            }
                            className={`w-full text-left flex justify-between items-center px-4 py-2.5 border-t border-gray-100 transition-colors ${
                              retouchSelected ? 'bg-amber-50' : 'hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                                retouchSelected ? 'bg-amber-500 border-amber-500' : 'border-gray-300'
                              }`}>
                                {retouchSelected && (
                                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </div>
                              <div>
                                <p className="text-sm text-gray-700">
                                  {s.name}{' '}
                                  <span className="text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                                    Retoque
                                  </span>
                                </p>
                                <p className="text-xs text-gray-400">{s.durationMinutes} min</p>
                              </div>
                            </div>
                            <p className="text-sm font-semibold text-amber-600">
                              ${Number(s.retouchPrice).toLocaleString('es-CO')}
                            </p>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Selection summary */}
          {selectedServices.length > 0 && (
            <div className="bg-brand-cream border border-brand-cream rounded-xl px-4 py-3 text-sm text-brand-brown">
              {selectedServices.length} {selectedServices.length === 1 ? 'servicio' : 'servicios'} · {totalDuration} min · ${totalPrice.toLocaleString('es-CO')}
            </div>
          )}

          <div className="flex justify-between items-center">
            <button onClick={() => setStep(1)} className="text-sm text-gray-500 hover:text-gray-700">
              ← Atrás
            </button>
            <button
              onClick={() => { setSelectedStaffId(''); setSelectedDate(''); setSlots([]); setSelectedSlot(null); setStep(3); }}
              disabled={selectedServices.length === 0}
              className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-40"
            >
              Continuar →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Staff + Date + Slot ────────────────────────────────────── */}
      {step === 3 && (
        <div className="space-y-4">
          {staffList.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
              Ningún profesional tiene asignados todos los servicios seleccionados.
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Profesional</p>
                <div className="flex gap-2 flex-wrap">
                  {staffList.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedStaffId(s.id); setSelectedSlot(null); setSlots([]); }}
                      className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                        selectedStaffId === s.id
                          ? 'bg-brand-brown text-white border-brand-brown'
                          : 'bg-white border-gray-300 text-gray-600 hover:border-brand-brown/50 hover:text-brand-brown'
                      }`}
                    >
                      {s.user.fullName}
                    </button>
                  ))}
                </div>
              </div>

              {selectedStaffId && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Fecha</p>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => { setSelectedDate(e.target.value); setSelectedSlot(null); }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                  />
                </div>
              )}

              {selectedStaffId && selectedDate && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Horario disponible
                    {totalDuration > 0 && (
                      <span className="ml-1.5 text-gray-400 normal-case font-normal">({totalDuration} min total)</span>
                    )}
                  </p>
                  {loadingSlots ? (
                    <p className="text-sm text-gray-400">Cargando horarios...</p>
                  ) : slots.length > 0 ? (
                    <div className="grid grid-cols-4 gap-2">
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          onClick={() => setSelectedSlot(slot)}
                          className={`py-2 text-sm rounded-lg border transition-colors ${
                            selectedSlot?.id === slot.id
                              ? 'bg-brand-brown text-white border-brand-brown'
                              : 'border-gray-300 hover:border-brand-brown/50 hover:text-brand-brown'
                          }`}
                        >
                          {slot.startTime}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">No hay horarios disponibles para esta fecha</p>
                  )}
                </div>
              )}
            </>
          )}

          <div className="flex justify-between items-center pt-2">
            <button onClick={() => setStep(2)} className="text-sm text-gray-500 hover:text-gray-700">
              ← Atrás
            </button>
            <button
              onClick={() => setStep(4)}
              disabled={!selectedSlot}
              className="px-4 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-40"
            >
              Continuar →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 4: Confirm ────────────────────────────────────────────────── */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-xl p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Cliente</span>
              <span className="font-medium">{selectedClient?.fullName}</span>
            </div>

            {/* List each selected service */}
            {selectedServices.map((svc, i) => (
              <div key={`${svc.id}-${svc.isRetouch ? 'r' : 'f'}`} className="flex justify-between">
                <span className="text-gray-500 shrink-0">
                  {i === 0 ? (selectedServices.length === 1 ? 'Servicio' : 'Servicios') : ''}
                </span>
                <span className="font-medium text-right">
                  {svc.name}
                  {svc.isRetouch && (
                    <span className="ml-1.5 text-xs font-medium text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                      Retoque
                    </span>
                  )}
                  <span className="ml-2 text-gray-400">${svc.price.toLocaleString('es-CO')}</span>
                </span>
              </div>
            ))}

            <div className="flex justify-between">
              <span className="text-gray-500">Profesional</span>
              <span className="font-medium">{selectedStaff?.user.fullName ?? '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Fecha</span>
              <span className="font-medium">
                {selectedDate
                  ? new Date(selectedDate + 'T12:00:00').toLocaleDateString('es-CO', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })
                  : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Hora</span>
              <span className="font-medium">{selectedSlot?.startTime}</span>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-2.5">
              <span className="text-gray-500">Precio servicios</span>
              <span className="font-semibold text-brand-brown">${totalPrice.toLocaleString('es-CO')}</span>
            </div>
            {fineNum > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Multa</span>
                <span className="font-medium text-orange-600">+${fineNum.toLocaleString('es-CO')}</span>
              </div>
            )}
            {fineNum > 0 && (
              <div className="flex justify-between border-t border-gray-200 pt-2.5">
                <span className="text-gray-500">Total</span>
                <span className="font-bold text-gray-900">${totalFinal.toLocaleString('es-CO')}</span>
              </div>
            )}
            {depositNum > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-gray-500">Pase recibido</span>
                  <span className="font-medium text-green-600">−${depositNum.toLocaleString('es-CO')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Saldo pendiente</span>
                  <span className="font-semibold text-gray-900">
                    ${(totalFinal - depositNum).toLocaleString('es-CO')}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Multa <span className="text-gray-400 font-normal">(opcional)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={fine}
                  onChange={(e) => setFine(e.target.value)}
                  placeholder="0"
                  className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pase / seña <span className="text-gray-400 font-normal">(opcional)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                <input
                  type="number"
                  min={0}
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value)}
                  placeholder="0"
                  className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="booking-source" className="block text-sm font-medium text-brand-black mb-1">
                ¿Cómo se enteró? <span className="text-brand-black/40 font-normal">(opcional)</span>
              </label>
              <select
                id="booking-source"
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
            {source && (
              <div>
                <label htmlFor="booking-source-code" className="block text-sm font-medium text-brand-black mb-1">
                  Código del video <span className="text-brand-black/40 font-normal">(opcional)</span>
                </label>
                <input
                  id="booking-source-code"
                  value={sourceCode}
                  maxLength={40}
                  onChange={(e) => setSourceCode(e.target.value)}
                  placeholder="V-2026-12-14-1"
                  className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                />
              </div>
            )}
          </div>
          <p className="text-xs text-brand-black/50 -mt-2">
            Pregúntalo en la primera cita de la clienta y cuando viene por una promoción o un video.
          </p>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas adicionales (opcional)..."
            rows={2}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown resize-none"
          />

          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="flex justify-between items-center">
            <button onClick={() => setStep(3)} className="text-sm text-gray-500 hover:text-gray-700">
              ← Atrás
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-6 py-2 text-sm bg-brand-brown text-white rounded-lg hover:brightness-90 disabled:opacity-50"
            >
              {submitting ? 'Creando...' : `Crear ${selectedServices.length > 1 ? `${selectedServices.length} citas` : 'cita'}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
