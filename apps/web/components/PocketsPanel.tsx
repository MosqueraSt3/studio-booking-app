'use client';

import { useState } from 'react';
import { financeApi, type BalanceSheet, type Pocket } from '@/lib/api';
import { localDay } from '@/lib/dates';

const COP = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

const POCKETS: Array<{ key: Pocket; name: string }> = [
  { key: 'SAVINGS', name: 'Ahorro' },
  { key: 'REINVESTMENT', name: 'Reinversión' },
  { key: 'SUPPLIES', name: 'Insumos' },
  { key: 'SALARY', name: 'Socios' },
  { key: 'AVAILABLE', name: 'Fuera de los bolsillos' },
];
const pocketName = (p: Pocket) => POCKETS.find((x) => x.key === p)?.name ?? p;

const empty = (): Record<Pocket, number> => ({ SAVINGS: 0, REINVESTMENT: 0, SUPPLIES: 0, SALARY: 0, AVAILABLE: 0 });

/** DD/MM/YYYY from YYYY-MM-DD, without going through a Date (which would move the day in UTC). */
const showDay = (day: string) => day.split('-').reverse().join('/');

const inputClass =
  'border border-brand-brown/20 rounded-lg px-2 sm:px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown/30';

const AmountInput = ({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) => (
  <input
    type="number"
    inputMode="numeric"
    value={value || ''}
    placeholder="0"
    aria-label={label}
    onChange={(e) => onChange(Number(e.target.value) || 0)}
    className={`${inputClass} w-28 sm:w-36 text-right`}
  />
);

// ── Opening balance ───────────────────────────────────────────────────────────

const OpeningForm = ({
  initialDate,
  initial,
  onSaved,
  onCancel,
}: {
  initialDate: string;
  initial: Record<Pocket, number>;
  onSaved: () => void;
  onCancel?: () => void;
}) => {
  const [date, setDate] = useState(initialDate);
  const [amounts, setAmounts] = useState(initial);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await financeApi.setPocketOpening(date, amounts);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-brand-black/70">
        Escribe cuánto había en cada bolsillo al final de un día. Desde ahí la app suma lo que reparte cada quincena y los
        movimientos que registres.
      </p>
      <label className="flex items-center justify-between gap-3 text-sm text-brand-black/70">
        Día del saldo
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} w-40`} />
      </label>
      {POCKETS.map((p) => (
        <label key={p.key} className="flex items-center justify-between gap-3 text-sm text-brand-black/70">
          {p.name}
          <AmountInput
            label={`Saldo inicial de ${p.name}`}
            value={amounts[p.key]}
            onChange={(n) => setAmounts((prev) => ({ ...prev, [p.key]: n }))}
          />
        </label>
      ))}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button onClick={onCancel} className="px-4 py-2 text-sm text-brand-black/60 hover:text-brand-black">
            Cancelar
          </button>
        )}
        <button
          onClick={save}
          disabled={busy || !date}
          className="bg-brand-brown text-brand-white text-sm px-4 py-2 rounded-lg hover:brightness-90 disabled:opacity-50"
        >
          {busy ? 'Guardando…' : 'Guardar saldo inicial'}
        </button>
      </div>
    </div>
  );
};

// ── New movement ──────────────────────────────────────────────────────────────

const MovementForm = ({ minDay, onSaved }: { minDay: string; onSaved: () => void }) => {
  const [date, setDate] = useState(() => {
    const today = localDay(new Date());
    return today > minDay ? today : '';
  });
  const [pocket, setPocket] = useState<Pocket>('REINVESTMENT');
  const [kind, setKind] = useState<'IN' | 'OUT'>('OUT');
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const [isEquipment, setIsEquipment] = useState(false);
  const [busy, setBusy] = useState(false);

  const tooEarly = !!date && date <= minDay;
  const save = async () => {
    setBusy(true);
    try {
      await financeApi.addPocketMovement({ date, pocket, kind, amount, note, isEquipment: kind === 'OUT' && isEquipment });
      setAmount(0);
      setNote('');
      setIsEquipment(false);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 pt-3 border-t border-brand-brown/10">
      <p className="text-sm font-medium text-brand-black">Registrar un movimiento</p>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" aria-label="Fecha del movimiento" value={date} min={minDay} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        <select aria-label="Bolsillo" value={pocket} onChange={(e) => setPocket(e.target.value as Pocket)} className={inputClass}>
          {POCKETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.name}
            </option>
          ))}
        </select>
        <select aria-label="Entra o sale" value={kind} onChange={(e) => setKind(e.target.value as 'IN' | 'OUT')} className={inputClass}>
          <option value="OUT">Sale plata</option>
          <option value="IN">Entra plata</option>
        </select>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label="Valor del movimiento"
          placeholder="Valor"
          value={amount || ''}
          onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
          className={`${inputClass} text-right`}
        />
      </div>
      <input
        aria-label="Nota del movimiento"
        placeholder="En qué se usó (por ejemplo: camilla nueva)"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className={`${inputClass} w-full`}
      />
      {kind === 'OUT' && (
        <label className="flex items-center gap-2 text-sm text-brand-black/70">
          <input type="checkbox" checked={isEquipment} onChange={(e) => setIsEquipment(e.target.checked)} className="w-4 h-4 accent-brand-brown" />
          Es un equipo o mueble que se queda en el estudio
        </label>
      )}
      {tooEarly && <p className="text-xs text-brand-brown">La fecha debe ser posterior al saldo inicial ({showDay(minDay)}).</p>}
      <div className="flex justify-end">
        <button
          onClick={save}
          disabled={busy || !date || tooEarly || amount <= 0}
          className="bg-brand-brown text-brand-white text-sm px-4 py-2 rounded-lg hover:brightness-90 disabled:opacity-50"
        >
          {busy ? 'Guardando…' : 'Agregar movimiento'}
        </button>
      </div>
    </div>
  );
};

// ── Panel ─────────────────────────────────────────────────────────────────────

/** Pockets of the account: their opening balance, what the app says is in each, and the month's movements. */
export const PocketsPanel = ({
  data,
  monthLabel,
  onChanged,
}: {
  data: BalanceSheet;
  monthLabel: string;
  onChanged: () => void;
}) => {
  const { pockets } = data;
  const [editingOpening, setEditingOpening] = useState(false);
  const [bank, setBank] = useState<Partial<Record<Pocket, number>>>({});
  const [removing, setRemoving] = useState<string | null>(null);

  const lastDayBefore = (() => {
    const d = new Date(data.year, data.month - 1, 0);
    return localDay(d);
  })();

  const remove = async (id: string, label: string) => {
    if (!confirm(`¿Eliminar el movimiento «${label}»? Los saldos de los bolsillos se recalculan.`)) return;
    setRemoving(id);
    try {
      await financeApi.removePocketMovement(id);
      onChanged();
    } finally {
      setRemoving(null);
    }
  };

  if (!pockets.start || editingOpening) {
    return (
      <section className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
        <h2 className="font-semibold text-brand-black mb-2">{pockets.start ? 'Cambiar saldo inicial' : 'Llenar el balance con los bolsillos'}</h2>
        <OpeningForm
          initialDate={pockets.start ?? lastDayBefore}
          initial={pockets.opening ?? empty()}
          onSaved={() => {
            setEditingOpening(false);
            onChanged();
          }}
          onCancel={pockets.start ? () => setEditingOpening(false) : undefined}
        />
      </section>
    );
  }

  return (
    <section className="bg-brand-white rounded-xl border border-brand-brown/15 p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-semibold text-brand-black">Bolsillos al cierre de {monthLabel}</h2>
          <p className="text-xs text-brand-black/50 mt-0.5">
            Calculado por la app desde el saldo del {showDay(pockets.start)}, las quincenas y los movimientos.
          </p>
        </div>
        <button onClick={() => setEditingOpening(true)} className="text-sm text-brand-brown hover:underline">
          Cambiar saldo inicial
        </button>
      </div>

      {pockets.balances === null ? (
        <p className="text-sm text-brand-black/60">Este mes es anterior al saldo inicial: los bolsillos empiezan a contar después.</p>
      ) : (
        <div className="divide-y divide-brand-brown/10">
          <div className="hidden sm:grid grid-cols-4 gap-3 pb-2 text-xs text-brand-black/50">
            <span>Bolsillo</span>
            <span className="text-right">Según la app</span>
            <span className="text-right">En el banco</span>
            <span className="text-right">Diferencia</span>
          </div>
          {POCKETS.map((p) => {
            const app = pockets.balances![p.key];
            const real = bank[p.key];
            const diff = real === undefined ? null : real - app;
            return (
              <div key={p.key} className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 py-2 items-center text-sm">
                <span className="text-brand-black/80">{p.name}</span>
                <span className="text-right font-semibold text-brand-black">{COP(app)}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Lo que muestra el banco en ${p.name}`}
                  placeholder="En el banco"
                  value={real ?? ''}
                  onChange={(e) =>
                    setBank((prev) => ({ ...prev, [p.key]: e.target.value === '' ? undefined : Number(e.target.value) }))
                  }
                  className={`${inputClass} text-right`}
                />
                <span
                  className={`text-right ${diff === null ? 'text-brand-black/30' : diff === 0 ? 'text-brand-black/60' : 'font-semibold text-brand-brown'}`}
                >
                  {diff === null ? '—' : diff === 0 ? 'Cuadra' : `${diff > 0 ? '+' : '−'}${COP(Math.abs(diff))}`}
                </span>
              </div>
            );
          })}
          <p className="pt-2 text-xs text-brand-black/50">
            «En el banco» no se guarda: sirve para comparar. Si no cuadra, puede faltar un movimiento, marcar los pagos al
            equipo como hechos o escribir lo retirado por los socios en la quincena.
          </p>
        </div>
      )}

      <div>
        <p className="text-sm font-medium text-brand-black mb-2">Movimientos de {monthLabel}</p>
        {pockets.movements.length === 0 ? (
          <p className="text-sm text-brand-black/50">Ninguno.</p>
        ) : (
          <ul className="divide-y divide-brand-brown/10">
            {pockets.movements.map((m) => {
              const label = m.note || pocketName(m.pocket);
              return (
                <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="text-brand-black truncate">{label}</p>
                    <p className="text-xs text-brand-black/50">
                      {showDay(m.date)} · {pocketName(m.pocket)}
                      {m.isEquipment && ' · equipo'}
                    </p>
                  </div>
                  <span className="font-semibold text-brand-black whitespace-nowrap">
                    {m.kind === 'OUT' ? '−' : '+'}
                    {COP(m.amount)}
                  </span>
                  <button
                    onClick={() => remove(m.id, label)}
                    disabled={removing === m.id}
                    aria-label={`Eliminar ${label}`}
                    className="shrink-0 w-8 h-8 rounded-lg text-brand-black/40 hover:text-brand-black hover:bg-brand-cream disabled:opacity-50"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <MovementForm minDay={pockets.start} onSaved={onChanged} />
    </section>
  );
};
