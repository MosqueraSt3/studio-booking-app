'use client';

import { localDay } from '@/lib/dates';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { financeApi, staffApi, type StaffMember, type FinancialReport } from '@/lib/api';
import Link from 'next/link';

// ── Helpers ───────────────────────────────────────────────────────────────────

const COP = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function datesForPeriod(year: number, month: number, period: number): Date[] {
  const start = period === 1 ? 1 : 16;
  const end = period === 1 ? 15 : new Date(year, month, 0).getDate();
  const dates: Date[] = [];
  for (let d = start; d <= end; d++) {
    dates.push(new Date(year, month - 1, d));
  }
  return dates;
}

function toDateKey(d: Date) {
  return localDay(d);
}

// ── Income Table ──────────────────────────────────────────────────────────────

function IncomeTable({
  dates,
  staff,
  entries,
  onChange,
}: {
  dates: Date[];
  staff: StaffMember[];
  entries: Record<string, Record<string, number>>;
  onChange: (date: string, staffId: string, amount: number) => void;
}) {
  const colTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const s of staff) {
      totals[s.id] = dates.reduce((acc, d) => acc + (entries[toDateKey(d)]?.[s.id] ?? 0), 0);
    }
    return totals;
  }, [dates, staff, entries]);

  const rowTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const d of dates) {
      const key = toDateKey(d);
      totals[key] = staff.reduce((acc, s) => acc + (entries[key]?.[s.id] ?? 0), 0);
    }
    return totals;
  }, [dates, staff, entries]);

  const grandTotal = Object.values(colTotals).reduce((s, v) => s + v, 0);

  if (staff.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-gray-400">
        No hay staff activo.{' '}
        <Link href="/staff" className="text-brand-brown hover:underline">
          Configura el staff aquí
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="text-left py-2 pr-3 text-xs text-gray-400 font-medium w-20">Fecha</th>
            {staff.map((s) => (
              <th key={s.id} className="text-right py-2 px-2 text-xs font-medium text-gray-600">
                {s.user.fullName.split(' ')[0]}
                {s.isPartner && (
                  <span className="ml-1 text-brand-brown/60">·</span>
                )}
              </th>
            ))}
            <th className="text-right py-2 pl-2 text-xs font-medium text-gray-400">Total</th>
          </tr>
        </thead>
        <tbody>
          {dates.map((d) => {
            const key = toDateKey(d);
            const rowTotal = rowTotals[key] ?? 0;
            return (
              <tr key={key} className="border-b border-gray-50 hover:bg-gray-50/50">
                <td className="py-1.5 pr-3 text-xs text-gray-500 whitespace-nowrap">
                  {DAYS_ES[d.getDay()]} {d.getDate()}
                </td>
                {staff.map((s) => (
                  <td key={s.id} className="py-1.5 px-1">
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      className="w-full text-right bg-transparent border-0 text-sm text-gray-800 focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-brown/40 rounded px-1 py-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      value={entries[key]?.[s.id] ?? ''}
                      placeholder="0"
                      onChange={(e) => onChange(key, s.id, Number(e.target.value) || 0)}
                    />
                  </td>
                ))}
                <td className="py-1.5 pl-2 text-right text-xs text-gray-500 whitespace-nowrap">
                  {rowTotal > 0 ? COP(rowTotal) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-gray-200 bg-gray-50">
            <td className="py-2 pr-3 text-xs font-semibold text-gray-700">Total</td>
            {staff.map((s) => (
              <td key={s.id} className="py-2 px-2 text-right text-xs font-semibold text-gray-900">
                {COP(colTotals[s.id] ?? 0)}
              </td>
            ))}
            <td className="py-2 pl-2 text-right text-xs font-bold text-brand-brown">{COP(grandTotal)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// ── Expenses Section ──────────────────────────────────────────────────────────

function ExpensesSection({
  expenses,
  onAdd,
  onRemove,
  onUpdate,
}: {
  expenses: Array<{ id: string; name: string; amount: number }>;
  onAdd: (name: string, amount: number) => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, name: string, amount: number) => void;
}) {
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const handleAdd = () => {
    if (!newName.trim() || !(Number(newAmount) > 0)) return;
    onAdd(newName.trim(), Number(newAmount));
    setNewName('');
    setNewAmount('');
  };

  const startEdit = (e: { id: string; name: string; amount: number }) => {
    setEditId(e.id);
    setEditName(e.name);
    setEditAmount(String(e.amount));
  };

  const confirmEdit = () => {
    if (editId && editName.trim() && Number(editAmount) >= 0) {
      onUpdate(editId, editName, Number(editAmount));
      setEditId(null);
    }
  };

  const total = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div>
      <div className="space-y-1.5 mb-3">
        {expenses.length === 0 && (
          <p className="text-xs text-gray-400 py-2">Sin gastos fijos aún</p>
        )}
        {expenses.map((e) => (
          <div key={e.id} className="flex items-center gap-2">
            {editId === e.id ? (
              <>
                <input
                  className="flex-1 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-brand-brown/60"
                  value={editName}
                  onChange={(ev) => setEditName(ev.target.value)}
                />
                <input
                  type="number"
                  className="w-28 border border-gray-200 rounded px-2 py-1 text-sm text-right focus:outline-none focus:ring-1 focus:ring-brand-brown/60"
                  value={editAmount}
                  onChange={(ev) => setEditAmount(ev.target.value)}
                />
                <button onClick={confirmEdit} className="text-xs text-green-600 hover:text-green-700 font-medium">OK</button>
                <button onClick={() => setEditId(null)} className="text-xs text-gray-400 hover:text-gray-600">✕</button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm text-gray-700">{e.name}</span>
                <span className="text-sm text-gray-900 font-medium">{COP(e.amount)}</span>
                <button onClick={() => startEdit(e)} className="text-xs text-gray-400 hover:text-blue-500">✎</button>
                <button onClick={() => onRemove(e.id)} className="text-xs text-gray-300 hover:text-red-500">✕</button>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-brand-brown/60"
          placeholder="Concepto (ej: Arriendo)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
        <input
          type="number"
          className="w-28 border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-right focus:outline-none focus:ring-1 focus:ring-brand-brown/60"
          placeholder="Valor"
          value={newAmount}
          onChange={(e) => setNewAmount(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
        <button
          onClick={handleAdd}
          disabled={!newName.trim() || !newAmount}
          className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm px-3 py-1.5 rounded-lg disabled:opacity-40 transition-colors"
        >
          + Agregar
        </button>
      </div>

      {expenses.length > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-100 flex justify-between text-xs font-semibold text-gray-700">
          <span>Total gastos</span>
          <span>{COP(total)}</span>
        </div>
      )}
    </div>
  );
}

// ── Summary Panel ─────────────────────────────────────────────────────────────

function SummaryPanel({ s }: { s: FinancialReport['summary'] }) {
  if (s.totalBruto === 0) {
    return (
      <div className="text-center py-6 text-gray-400 text-sm">
        Ingresa datos para ver el resumen
      </div>
    );
  }

  const Row = ({
    label,
    value,
    sub,
    bold,
    color,
  }: {
    label: string;
    value: number;
    sub?: string;
    bold?: boolean;
    color?: string;
  }) => (
    <div className={`flex justify-between items-baseline py-1 ${bold ? 'border-t border-gray-100 mt-1 pt-2' : ''}`}>
      <div>
        <span className={`text-sm ${bold ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>{label}</span>
        {sub && <span className="ml-1 text-xs text-gray-400">{sub}</span>}
      </div>
      <span className={`text-sm font-medium ${color ?? (bold ? 'text-gray-900' : 'text-gray-800')}`}>
        {COP(value)}
      </span>
    </div>
  );

  return (
    <div className="space-y-0.5">
      <div className="bg-gray-50 rounded-lg p-3 mb-3">
        {s.staffTotals.map((c) => (
          <Row key={c.id} label={c.name} value={c.total} />
        ))}
        <Row label="Total bruto" value={s.totalBruto} bold />
      </div>

      {s.staffPayments.map((p) => (
        <Row
          key={p.id}
          label={`Pago ${p.name}`}
          sub={`(${p.commissionPct}%)`}
          value={-p.payment}
          color="text-red-600"
        />
      ))}
      {s.totalExpenses > 0 && (
        <Row label="Gastos fijos" value={-s.totalExpenses} color="text-red-600" />
      )}
      <Row label="Total neto" value={s.totalNeto} bold color="text-brand-brown" />

      <div className="mt-3 pt-3 border-t border-gray-100 space-y-0.5">
        <Row label="Ahorro" sub={`${s.savingsPct}%`} value={s.savings} color="text-emerald-600" />
        <Row label="Reinversión" sub={`${s.reinvestmentPct}%`} value={s.reinvestment} color="text-blue-600" />
        <div>
          <Row label="Insumos" sub={`${s.suppliesPct}%`} value={s.suppliesAllocation} color="text-amber-600" />
          {s.suppliesBalance !== 0 && (
            <div className="flex justify-between pl-4 text-xs text-gray-400 -mt-0.5">
              <span>+ Saldo anterior</span><span>{COP(s.suppliesBalance)}</span>
            </div>
          )}
          {s.suppliesDeductions !== 0 && (
            <div className="flex justify-between pl-4 text-xs text-gray-400 -mt-0.5">
              <span>− Deducciones</span><span>{COP(s.suppliesDeductions)}</span>
            </div>
          )}
          {(s.suppliesBalance !== 0 || s.suppliesDeductions !== 0) && (
            <div className="flex justify-between pl-4 text-xs font-medium text-amber-700">
              <span>Saldo insumos</span><span>{COP(s.suppliesFinal)}</span>
            </div>
          )}
        </div>
        <div>
          <Row label="Para los socios" sub={`${s.ownerPct}%`} value={s.ownerSalaryBase} bold color="text-brand-brown" />
          {s.ownerDeductions !== 0 && (
            <div className="flex justify-between pl-4 text-xs text-gray-400 -mt-0.5">
              <span>− Deducciones</span><span>{COP(s.ownerDeductions)}</span>
            </div>
          )}
          {s.ownerCarryForward !== 0 && (
            <div className="flex justify-between pl-4 text-xs text-gray-400 -mt-0.5">
              <span>+ Saldo anterior</span><span>{COP(s.ownerCarryForward)}</span>
            </div>
          )}
          {(s.ownerDeductions !== 0 || s.ownerCarryForward !== 0) && (
            <div className="flex justify-between pl-4 text-sm font-bold text-brand-brown">
              <span>Para los socios, neto</span><span>{COP(s.ownerSalaryNet)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Config Panel ──────────────────────────────────────────────────────────────

/** Outside ConfigPanel: defined inside, React would build a new input on each keystroke and it would lose focus. */
function ConfigField({
  label,
  value,
  isPercentage = false,
  onChange,
}: {
  label: string;
  value: number;
  isPercentage?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center justify-between text-sm text-brand-black/70">
      {label}
      <span className="flex items-center gap-1">
        <input
          type="number"
          min="0"
          max={isPercentage ? 100 : undefined}
          step={isPercentage ? 1 : 1000}
          className={`${isPercentage ? 'w-16' : 'w-32'} border border-brand-brown/20 rounded px-2 py-1 text-sm text-brand-black text-right focus:outline-none focus:ring-1 focus:ring-brand-brown/60`}
          value={value || ''}
          placeholder="0"
          onChange={(e) => onChange(Number(e.target.value) || 0)}
        />
        {isPercentage && <span className="text-brand-black/50">%</span>}
      </span>
    </label>
  );
}

function ConfigPanel({
  config,
  onChange,
}: {
  config: {
    savingsPct: number;
    reinvestmentPct: number;
    suppliesPct: number;
    suppliesBalance: number;
    suppliesDeductions: number;
    ownerDeductions: number;
    ownerCarryForward: number;
    staffPaid: boolean;
    ownerWithdrawn: number;
  };
  onChange: (key: string, value: number | boolean) => void;
}) {
  const ownerPct = Math.max(0, 100 - config.savingsPct - config.reinvestmentPct - config.suppliesPct);

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Distribución del neto</p>
        <ConfigField label="Ahorro" isPercentage value={config.savingsPct} onChange={(v) => onChange('savingsPct', v)} />
        <ConfigField label="Reinversión" isPercentage value={config.reinvestmentPct} onChange={(v) => onChange('reinvestmentPct', v)} />
        <ConfigField label="Insumos" isPercentage value={config.suppliesPct} onChange={(v) => onChange('suppliesPct', v)} />
        <div className="flex items-center justify-between opacity-60">
          <span className="text-sm text-gray-600">Socios (lo que queda)</span>
          <span className="text-sm font-medium text-gray-800">{ownerPct}%</span>
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-gray-100">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Insumos</p>
        <ConfigField label="Saldo anterior" value={config.suppliesBalance} onChange={(v) => onChange('suppliesBalance', v)} />
        <ConfigField label="Deducciones" value={config.suppliesDeductions} onChange={(v) => onChange('suppliesDeductions', v)} />
      </div>

      <div className="space-y-2 pt-2 border-t border-gray-100">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Socios</p>
        <ConfigField label="Deducciones" value={config.ownerDeductions} onChange={(v) => onChange('ownerDeductions', v)} />
        <ConfigField label="Saldo anterior" value={config.ownerCarryForward} onChange={(v) => onChange('ownerCarryForward', v)} />
      </div>

      <div className="space-y-2 pt-2 border-t border-brand-brown/10">
        <p className="text-xs font-medium text-brand-black/50 uppercase tracking-wide">Pagos hechos</p>
        <label className="flex items-center justify-between text-sm text-brand-black/70">
          Pagos al equipo ya hechos
          <input
            type="checkbox"
            checked={config.staffPaid}
            onChange={(e) => onChange('staffPaid', e.target.checked)}
            className="w-4 h-4 accent-brand-brown"
          />
        </label>
        <ConfigField label="Retirado por los socios" value={config.ownerWithdrawn} onChange={(v) => onChange('ownerWithdrawn', v)} />
        <p className="text-xs text-brand-black/50">Con esto el balance sabe qué sigue en los bolsillos y qué se debe.</p>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function FinancesPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [period, setPeriod] = useState<1 | 2>(now.getDate() <= 15 ? 1 : 2);

  const [activeStaff, setActiveStaff] = useState<StaffMember[]>([]);
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [entries, setEntries] = useState<Record<string, Record<string, number>>>({});
  const [expenses, setExpenses] = useState<Array<{ id: string; name: string; amount: number }>>([]);
  const [config, setConfig] = useState({
    savingsPct: 10,
    reinvestmentPct: 10,
    suppliesPct: 24,
    suppliesBalance: 0,
    suppliesDeductions: 0,
    ownerDeductions: 0,
    ownerCarryForward: 0,
    staffPaid: false,
    ownerWithdrawn: 0,
  });
  const [notes, setNotes] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loadingFromBookings, setLoadingFromBookings] = useState(false);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);


  const dates = useMemo(() => datesForPeriod(year, month, period), [year, month, period]);

  const syncFromReport = useCallback((r: FinancialReport) => {
    const entryMap: Record<string, Record<string, number>> = {};
    for (const e of r.entries) {
      const key = e.date.slice(0, 10);
      if (!entryMap[key]) entryMap[key] = {};
      entryMap[key][e.staffId] = Number(e.amount);
    }
    setEntries(entryMap);
    setExpenses(r.expenses.map((e) => ({ id: e.id, name: e.name, amount: Number(e.amount) })));
    const cfg = r.config;
    setConfig({
      savingsPct: Number(cfg?.savingsPct ?? 10),
      reinvestmentPct: Number(cfg?.reinvestmentPct ?? 10),
      suppliesPct: Number(cfg?.suppliesPct ?? (r.period === 1 ? 24 : 15)),
      suppliesBalance: Number(cfg?.suppliesBalance ?? 0),
      suppliesDeductions: Number(cfg?.suppliesDeductions ?? 0),
      ownerDeductions: Number(cfg?.ownerDeductions ?? 0),
      ownerCarryForward: Number(cfg?.ownerCarryForward ?? 0),
      staffPaid: cfg?.staffPaid ?? false,
      ownerWithdrawn: Number(cfg?.ownerWithdrawn ?? 0),
    });
    setNotes(r.notes ?? '');
    setDirty(false);
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setDirty(false);
    try {
      const [allStaff, r] = await Promise.all([
        staffApi.list(),
        financeApi.ensureReport(year, month, period),
      ]);
      // Only show active staff in finance tables
      setActiveStaff(allStaff.filter((s) => s.isActive));
      setReport(r);
      syncFromReport(r);
    } finally {
      setLoading(false);
    }
  }, [year, month, period, syncFromReport]);

  useEffect(() => {
    setBookingsLoaded(false);
    loadReport();
  }, [loadReport]);

  const handleLoadFromBookings = async () => {
    setLoadingFromBookings(true);
    try {
      const preview = await financeApi.bookingsPreview(year, month, period);
      setEntries((prev) => {
        const merged = { ...prev };
        for (const [date, staffMap] of Object.entries(preview)) {
          merged[date] = { ...(merged[date] ?? {}), ...staffMap };
        }
        return merged;
      });
      setDirty(true);
      setBookingsLoaded(true);
    } finally {
      setLoadingFromBookings(false);
    }
  };

  const navigate = (dir: -1 | 1) => {
    let m = month + dir;
    let y = year;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    setMonth(m);
    setYear(y);
  };

  const handleEntryChange = (date: string, staffId: string, amount: number) => {
    setEntries((prev) => ({ ...prev, [date]: { ...(prev[date] ?? {}), [staffId]: amount } }));
    setDirty(true);
  };

  const handleAddExpense = (name: string, amount: number) => {
    setExpenses((prev) => [...prev, { id: `new_${Date.now()}`, name, amount }]);
    setDirty(true);
  };

  const handleRemoveExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    setDirty(true);
  };

  const handleUpdateExpense = (id: string, name: string, amount: number) => {
    setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, name, amount } : e)));
    setDirty(true);
  };

  const handleConfigChange = (key: string, value: number | boolean) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!report) return;
    setSaving(true);
    try {
      const entryList: Array<{ staffId: string; date: string; amount: number }> = [];
      for (const [date, staffEntries] of Object.entries(entries)) {
        for (const [staffId, amount] of Object.entries(staffEntries)) {
          // A 0 must replace an amount saved before; otherwise the old one would come back
          const wasSaved = report.entries.some((e) => e.staffId === staffId && e.date.slice(0, 10) === date);
          if (amount > 0 || wasSaved) entryList.push({ staffId, date, amount });
        }
      }

      await Promise.all([
        financeApi.upsertEntries(report.id, entryList),
        financeApi.replaceExpenses(report.id, expenses.map(({ name, amount }) => ({ name, amount }))),
        financeApi.updateConfig(report.id, config),
        notes !== (report.notes ?? '') ? financeApi.updateNotes(report.id, notes) : Promise.resolve(null),
      ]);

      const updated = await financeApi.ensureReport(year, month, period);
      setReport(updated);
      syncFromReport(updated);
    } finally {
      setSaving(false);
    }
  };

  // Client-side summary (same formula as server, gives real-time preview)
  const summary = useMemo<FinancialReport['summary']>(() => {
    const staffMap = new Map<string, { id: string; name: string; isPartner: boolean; commissionPct: number; total: number }>();

    for (const s of activeStaff) {
      const total = dates.reduce((acc, d) => acc + (entries[toDateKey(d)]?.[s.id] ?? 0), 0);
      staffMap.set(s.id, {
        id: s.id,
        name: s.user.fullName,
        isPartner: s.isPartner,
        commissionPct: Number(s.commissionPct ?? 0),
        total,
      });
    }

    const staffTotals = [...staffMap.values()];
    const totalBruto = staffTotals.reduce((s, c) => s + c.total, 0);

    const staffPayments = staffTotals
      .filter((c) => !c.isPartner)
      .map((c) => ({ ...c, payment: Math.round(c.total * (c.commissionPct / 100)) }));

    const totalStaffPayments = staffPayments.reduce((s, c) => s + c.payment, 0);
    const totalAfterPayments = totalBruto - totalStaffPayments;
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const totalNeto = totalAfterPayments - totalExpenses;

    const ownerPct = Math.max(0, 100 - config.savingsPct - config.reinvestmentPct - config.suppliesPct);
    const savings = Math.round(totalNeto * (config.savingsPct / 100));
    const reinvestment = Math.round(totalNeto * (config.reinvestmentPct / 100));
    const suppliesAllocation = Math.round(totalNeto * (config.suppliesPct / 100));
    const ownerSalaryBase = Math.round(totalNeto * (ownerPct / 100));
    const suppliesFinal = config.suppliesBalance + suppliesAllocation - config.suppliesDeductions;
    const ownerSalaryNet = ownerSalaryBase - config.ownerDeductions + config.ownerCarryForward;

    return {
      staffTotals,
      totalBruto,
      staffPayments,
      totalStaffPayments,
      totalAfterPayments,
      totalExpenses,
      totalNeto,
      savingsPct: config.savingsPct,
      savings,
      reinvestmentPct: config.reinvestmentPct,
      reinvestment,
      suppliesPct: config.suppliesPct,
      ownerPct,
      suppliesAllocation,
      suppliesBalance: config.suppliesBalance,
      suppliesDeductions: config.suppliesDeductions,
      suppliesFinal,
      ownerSalaryBase,
      ownerDeductions: config.ownerDeductions,
      ownerCarryForward: config.ownerCarryForward,
      ownerSalaryNet,
    };
  }, [activeStaff, dates, entries, expenses, config]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Finanzas</h1>
          <p className="text-sm text-gray-400">Reporte quincenal de ingresos y distribución</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-brand-cream/60 rounded-lg p-0.5">
            <span className="px-4 py-1.5 rounded-md text-sm font-medium bg-white text-brand-brown shadow-sm">
              Quincenal
            </span>
            <Link href="/finances/annual" className="px-4 py-1.5 rounded-md text-sm font-medium text-gray-500 hover:text-gray-700">
              Anual
            </Link>
            <Link href="/finances/balance" className="px-4 py-1.5 rounded-md text-sm font-medium text-brand-black/60 hover:text-brand-black">
              Balance
            </Link>
          </div>
          <Link
            href="/staff"
            className="text-sm text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            Gestionar equipo
          </Link>
          {dirty && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="fixed bottom-20 inset-x-4 z-30 shadow-lg py-3 md:static md:shadow-none md:py-1.5 bg-brand-brown text-white text-sm px-4 rounded-lg hover:brightness-90 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          )}
        </div>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-gray-700 px-1">‹</button>
          <span className="text-sm font-semibold text-gray-800 min-w-[110px] text-center">
            {MONTHS[month - 1]} {year}
          </span>
          <button onClick={() => navigate(1)} className="text-gray-400 hover:text-gray-700 px-1">›</button>
        </div>

        <div className="flex bg-gray-100 rounded-lg p-0.5">
          {([1, 2] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                period === p ? 'bg-white text-brand-brown shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {p === 1 ? '1ª quincena' : '2ª quincena'}
              <span className="ml-1 text-xs opacity-60">{p === 1 ? '1–15' : '16–fin'}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* LEFT */}
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <span className="w-5 h-5 bg-emerald-100 text-emerald-600 rounded flex items-center justify-center text-xs">↓</span>
                  Ingresos diarios
                </h2>
                <button
                  onClick={handleLoadFromBookings}
                  disabled={loadingFromBookings}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-brand-brown/40 hover:text-brand-brown disabled:opacity-50 transition-colors"
                >
                  {loadingFromBookings ? (
                    <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  )}
                  {bookingsLoaded ? 'Recargado' : 'Cargar desde citas'}
                </button>
              </div>
              <IncomeTable
                dates={dates}
                staff={activeStaff}
                entries={entries}
                onChange={handleEntryChange}
              />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <span className="w-5 h-5 bg-red-100 text-red-500 rounded flex items-center justify-center text-xs">↑</span>
                Gastos fijos
              </h2>
              <ExpensesSection
                expenses={expenses}
                onAdd={handleAddExpense}
                onRemove={handleRemoveExpense}
                onUpdate={handleUpdateExpense}
              />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-3">Notas</h2>
              <textarea
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-brand-brown/60 resize-none"
                placeholder="Ej: Me debe $40.000 de la quincena anterior…"
                value={notes}
                onChange={(e) => { setNotes(e.target.value); setDirty(true); }}
              />
            </div>
          </div>

          {/* RIGHT */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Configuración</h2>
              <ConfigPanel config={config} onChange={handleConfigChange} />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <span className="w-5 h-5 bg-brand-cream text-brand-brown rounded flex items-center justify-center text-xs">$</span>
                Resumen
              </h2>
              <SummaryPanel s={summary} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
