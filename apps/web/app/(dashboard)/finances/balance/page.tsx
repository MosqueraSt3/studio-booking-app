'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { financeApi, type BalanceLine, type BalanceSection, type BalanceTotals } from '@/lib/api';
import { useRemote } from '@/lib/use-remote';
import { LoadFailed } from '@/components/LoadFailed';
import { PocketsPanel } from '@/components/PocketsPanel';

// ── Helpers ───────────────────────────────────────────────────────────────────

const COP = (n: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const monthName = (p: { year: number; month: number }) => `${MONTHS[p.month - 1]} ${p.year}`;

const GROUPS: Array<{ section: BalanceSection; title: string; hint: string }> = [
  {
    section: 'CURRENT_ASSET',
    title: 'Plata, insumos y lo que le deben',
    hint: 'Efectivo, bancos y Nequi, insumos sin usar y lo que le deben al estudio.',
  },
  {
    section: 'FIXED_ASSET',
    title: 'Equipos y muebles',
    hint: 'Camillas, lámparas, sillas, máquinas. Escribe lo que valdrían hoy si se vendieran.',
  },
  {
    section: 'CURRENT_LIABILITY',
    title: 'Deudas de menos de un año',
    hint: 'Proveedores, comisiones e impuestos pendientes, tarjetas de crédito.',
  },
  {
    section: 'LONG_TERM_LIABILITY',
    title: 'Deudas de más de un año',
    hint: 'Préstamos: escribe lo que falta por pagar, no la cuota.',
  },
];

const sumOf = (lines: BalanceLine[], sections: BalanceSection[]) =>
  lines.filter((l) => sections.includes(l.section)).reduce((s, l) => s + (Number.isFinite(l.amount) ? l.amount : 0), 0);

const totalsOf = (lines: BalanceLine[]): BalanceTotals => {
  const currentAssets = sumOf(lines, ['CURRENT_ASSET']);
  const fixedAssets = sumOf(lines, ['FIXED_ASSET']);
  const currentLiabilities = sumOf(lines, ['CURRENT_LIABILITY']);
  const longTermLiabilities = sumOf(lines, ['LONG_TERM_LIABILITY']);
  const assets = currentAssets + fixedAssets;
  const liabilities = currentLiabilities + longTermLiabilities;
  return { currentAssets, fixedAssets, assets, currentLiabilities, longTermLiabilities, liabilities, equity: assets - liabilities };
};

type Row = BalanceLine & { key: string };
let nextKey = 0;
const withKeys = (lines: BalanceLine[]): Row[] => lines.map((l) => ({ ...l, key: `l${nextKey++}` }));
const signature = (rows: BalanceLine[], notes: string) =>
  JSON.stringify([rows.map(({ section, name, amount }) => [section, name, amount]), notes]);

// ── Pieces ────────────────────────────────────────────────────────────────────

const Tile = ({ label, value, sub, strong }: { label: string; value: string; sub?: React.ReactNode; strong?: boolean }) => (
  <div className={`rounded-xl border p-4 ${strong ? 'bg-brand-brown text-brand-white border-brand-brown' : 'bg-brand-white border-brand-brown/15'}`}>
    <p className={`text-xs font-medium uppercase tracking-wider mb-1.5 ${strong ? 'text-brand-white/70' : 'text-brand-black/50'}`}>{label}</p>
    <p className={`text-xl font-bold ${strong ? '' : 'text-brand-black'}`}>{value}</p>
    {sub && <div className={`text-xs mt-1 ${strong ? 'text-brand-white/70' : 'text-brand-black/50'}`}>{sub}</div>}
  </div>
);

const GroupEditor = ({
  title,
  hint,
  rows,
  auto,
  onChange,
  onRemove,
  onAdd,
}: {
  title: string;
  hint: string;
  rows: Row[];
  auto: BalanceLine[];
  onChange: (key: string, patch: Partial<BalanceLine>) => void;
  onRemove: (key: string) => void;
  onAdd: () => void;
}) => (
  <div>
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-sm font-semibold text-brand-black">{title}</h3>
      <span className="text-sm font-semibold text-brand-black whitespace-nowrap">{COP([...rows, ...auto].reduce((s, r) => s + (r.amount || 0), 0))}</span>
    </div>
    <p className="text-xs text-brand-black/50 mt-0.5 mb-2">{hint}</p>
    <div className="space-y-2">
      {auto.map((a) => (
        <div key={a.name} className="flex items-center justify-between gap-3 rounded-lg bg-brand-cream/50 px-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="text-brand-black">{a.name}</span>
            <span className="block text-xs text-brand-black/50">Calculado por la app</span>
          </span>
          <span className="font-semibold text-brand-black whitespace-nowrap">{COP(a.amount)}</span>
        </div>
      ))}
      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-1.5 sm:gap-2">
          <input
            value={r.name}
            onChange={(e) => onChange(r.key, { name: e.target.value })}
            placeholder="Nombre"
            aria-label="Nombre de la línea"
            maxLength={120}
            className="min-w-0 flex-1 border border-brand-brown/20 rounded-lg px-2 sm:px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown/30"
          />
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={r.amount || ''}
            onChange={(e) => onChange(r.key, { amount: Math.max(0, Number(e.target.value) || 0) })}
            placeholder="0"
            aria-label={`Valor de ${r.name || 'la línea'}`}
            className="w-28 sm:w-36 shrink-0 border border-brand-brown/20 rounded-lg px-2 sm:px-3 py-2 text-sm text-right focus:outline-none focus:ring-2 focus:ring-brand-brown/30"
          />
          <button
            onClick={() => onRemove(r.key)}
            aria-label={`Quitar ${r.name || 'la línea'}`}
            className="shrink-0 w-8 h-8 rounded-lg text-brand-black/40 hover:text-brand-black hover:bg-brand-cream"
          >
            ×
          </button>
        </div>
      ))}
    </div>
    <button onClick={onAdd} className="mt-2 text-sm text-brand-brown hover:underline">
      + Agregar línea
    </button>
  </div>
);

const Trend = ({ trend, current }: { trend: Array<BalanceTotals & { month: number }>; current: { month: number; equity: number } }) => {
  const points = Array.from({ length: 12 }, (_, i) => {
    if (i + 1 === current.month) return { month: i + 1, equity: current.equity };
    return { month: i + 1, equity: trend.find((t) => t.month === i + 1)?.equity ?? null };
  });
  const max = Math.max(...points.map((p) => Math.abs(p.equity ?? 0)), 1);
  return (
    <div className="flex items-end gap-1.5 h-32">
      {points.map((p) => (
        <div key={p.month} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
          {p.equity !== null && (
            <div
              title={COP(p.equity)}
              className={`w-full rounded-t ${p.equity < 0 ? 'bg-brand-black/30' : p.month === current.month ? 'bg-brand-brown' : 'bg-brand-brown/40'}`}
              style={{ height: `${Math.max(4, (Math.abs(p.equity) / max) * 100)}%` }}
            />
          )}
          <span className={`text-[10px] ${p.month === current.month ? 'font-semibold text-brand-brown' : 'text-brand-black/40'}`}>
            {SHORT_MONTHS[p.month - 1]}
          </span>
        </div>
      ))}
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default function FinancesBalancePage() {
  const today = new Date();
  const [period, setPeriod] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const load = useCallback(() => financeApi.balance(period.year, period.month), [period]);
  const { data, loading, failed, reload } = useRemote(load, null);

  const [rows, setRows] = useState<Row[]>([]);
  const [notes, setNotes] = useState('');
  const [baseline, setBaseline] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset the lines only for another month or after saving them: a change in the pockets reloads the data
  // too, and must not throw away what she was typing.
  const loadedFrom = useRef('');
  useEffect(() => {
    if (!data) return;
    const source = `${data.year}-${data.month}-${data.updatedAt ?? ''}`;
    if (source === loadedFrom.current) return;
    loadedFrom.current = source;
    setRows(withKeys(data.lines));
    setNotes(data.notes);
    setBaseline(signature(data.lines, data.notes));
  }, [data]);

  const totals = useMemo(() => totalsOf([...rows, ...(data?.autoLines ?? [])]), [rows, data]);
  const dirty = !!data && (!data.saved || signature(rows, notes) !== baseline);
  const ready = !!data && data.year === period.year && data.month === period.month;

  const move = (delta: number) =>
    setPeriod(({ year, month }) => {
      const m = month + delta;
      return m < 1 ? { year: year - 1, month: 12 } : m > 12 ? { year: year + 1, month: 1 } : { year, month: m };
    });

  const change = (key: string, patch: Partial<BalanceLine>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));
  const add = (section: BalanceSection) => setRows((prev) => [...prev, ...withKeys([{ section, name: '', amount: 0 }])]);

  const missingName = rows.some((r) => !r.name.trim());

  const save = async () => {
    if (!data || missingName) return;
    setSaving(true);
    try {
      const items = rows.map(({ section, name, amount }) => ({ section, name: name.trim(), amount }));
      await financeApi.saveBalance({ year: period.year, month: period.month, items, notes });
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const previousEquity = data?.previous?.totals.equity ?? null;
  const equityChange = previousEquity === null ? null : totals.equity - previousEquity;

  return (
    <div className="space-y-5 pb-20 md:pb-0">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-black">Finanzas</h1>
          <p className="text-sm text-brand-black/50">Balance general: lo que tiene y lo que debe el estudio</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex bg-brand-cream/60 rounded-lg p-0.5">
            <Link href="/finances" className="px-4 py-1.5 rounded-md text-sm font-medium text-brand-black/60 hover:text-brand-black">
              Quincenal
            </Link>
            <Link href="/finances/annual" className="px-4 py-1.5 rounded-md text-sm font-medium text-brand-black/60 hover:text-brand-black">
              Anual
            </Link>
            <span className="px-4 py-1.5 rounded-md text-sm font-medium bg-brand-white text-brand-brown shadow-sm">Balance</span>
          </div>
          {ready && dirty && (
            <button
              onClick={save}
              disabled={saving || missingName}
              className="fixed bottom-20 inset-x-4 z-30 shadow-lg py-3 md:static md:shadow-none md:py-1.5 bg-brand-brown text-brand-white text-sm px-4 rounded-lg hover:brightness-90 disabled:opacity-50"
            >
              {saving ? 'Guardando…' : missingName ? 'A una línea le falta el nombre' : 'Guardar balance'}
            </button>
          )}
        </div>
      </div>

      {/* Month */}
      <div className="flex items-center gap-2 bg-brand-white border border-brand-brown/15 rounded-xl px-3 py-2 w-fit">
        <button onClick={() => move(-1)} aria-label="Mes anterior" className="text-brand-black/40 hover:text-brand-black px-2">‹</button>
        <span className="text-sm font-semibold text-brand-black min-w-[150px] text-center">
          Cierre de {monthName(period)}
        </span>
        <button onClick={() => move(1)} aria-label="Mes siguiente" className="text-brand-black/40 hover:text-brand-black px-2">›</button>
      </div>

      {failed ? (
        <LoadFailed what="el balance" onRetry={reload} />
      ) : loading || !ready || !data ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {!data.saved && (
            <div className="bg-brand-cream text-brand-brown rounded-xl px-4 py-3 text-sm">
              {data.copiedFrom
                ? `Este mes aún no está guardado. Los valores son los del cierre de ${monthName(data.copiedFrom)}: actualízalos con lo que había el último día del mes y guarda.`
                : 'Aún no hay ningún balance. Escribe lo que tenía y lo que debía el estudio el último día del mes y guarda.'}
            </div>
          )}

          {/* Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Tile label="Lo que tiene (activos)" value={COP(totals.assets)} />
            <Tile label="Lo que debe (pasivos)" value={COP(totals.liabilities)} />
            <Tile
              strong
              label="Patrimonio"
              value={COP(totals.equity)}
              sub={
                equityChange === null
                  ? 'Lo que queda si se pagan todas las deudas'
                  : equityChange === 0
                    ? `Igual que en ${monthName(data.previous!)}`
                    : `${equityChange > 0 ? '▲' : '▼'} ${COP(Math.abs(equityChange))} frente a ${monthName(data.previous!)}`
              }
            />
          </div>

          {data.autoLines.length > 0 &&
            rows.some(
              (r) =>
                r.amount > 0 &&
                ((r.section === 'CURRENT_ASSET' && /banco|billetera|nequi|bolsillo/i.test(r.name)) ||
                  (r.section === 'CURRENT_LIABILITY' && /comisi|pagos al equipo/i.test(r.name))),
            ) && (
              <div role="alert" className="bg-brand-cream text-brand-brown rounded-xl px-4 py-3 text-sm">
                Los bolsillos ya cuentan la plata de la cuenta y los pagos al equipo sin hacer. Si también la escribes en las líneas
                de abajo, se cuenta dos veces: deja esas líneas en 0 o quítalas.
              </div>
            )}

          <PocketsPanel key={`${period.year}-${period.month}`} data={data} monthLabel={monthName(period)} onChanged={reload} />

          {/* Editors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[
              { title: 'Activos', total: totals.assets, groups: GROUPS.slice(0, 2) },
              { title: 'Pasivos', total: totals.liabilities, groups: GROUPS.slice(2) },
            ].map((side) => (
              <section key={side.title} className="bg-brand-white rounded-xl border border-brand-brown/15 p-5 space-y-6">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-semibold text-brand-black">{side.title}</h2>
                  <span className="font-bold text-brand-black">{COP(side.total)}</span>
                </div>
                {side.groups.map((g) => (
                  <GroupEditor
                    key={g.section}
                    title={g.title}
                    hint={g.hint}
                    rows={rows.filter((r) => r.section === g.section)}
                    auto={data.autoLines.filter((a) => a.section === g.section)}
                    onChange={change}
                    onRemove={remove}
                    onAdd={() => add(g.section)}
                  />
                ))}
              </section>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* App data */}
            <section className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
              <h2 className="font-semibold text-brand-black mb-1">Datos de las quincenas de {monthName(period)}</h2>
              <p className="text-xs text-brand-black/50 mb-4">Ayudan a llenar el balance; la app no los suma solos.</p>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-brand-black/70">Fondo de insumos al cierre</dt>
                  <dd className="font-semibold text-brand-black whitespace-nowrap">
                    {data.monthResult.suppliesFund === null ? '—' : COP(data.monthResult.suppliesFund)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-brand-black/70">Pagos al equipo del mes</dt>
                  <dd className="font-semibold text-brand-black whitespace-nowrap">{COP(data.monthResult.staffPayments)}</dd>
                </div>
                <p className="text-xs text-brand-black/50">Si no se han pagado, van en «Pagos al equipo por hacer».</p>
                <div className="flex justify-between gap-3 pt-3 border-t border-brand-brown/10">
                  <dt className="text-brand-black/70">Ganancia neta del mes</dt>
                  <dd className="font-semibold text-brand-black whitespace-nowrap">{COP(data.monthResult.net)}</dd>
                </div>
                {equityChange !== null && (
                  <p className="text-xs text-brand-black/50">
                    El patrimonio cambió {COP(equityChange)}. La diferencia con la ganancia suele ser lo que retiraron los socios
                    o lo que se aportó de afuera.
                  </p>
                )}
              </dl>
            </section>

            {/* Trend */}
            <section className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
              <h2 className="font-semibold text-brand-black mb-1">Patrimonio en {period.year}</h2>
              <p className="text-xs text-brand-black/50 mb-4">Solo los meses guardados.</p>
              <Trend trend={data.trend} current={{ month: period.month, equity: totals.equity }} />
            </section>
          </div>

          <section className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
            <label htmlFor="balance-notes" className="font-semibold text-brand-black">Notas</label>
            <textarea
              id="balance-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={5000}
              rows={3}
              placeholder="Por ejemplo: se compró una camilla nueva, se pagó la última cuota del préstamo…"
              className="mt-2 w-full border border-brand-brown/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown/30"
            />
          </section>
        </>
      )}
    </div>
  );
}
