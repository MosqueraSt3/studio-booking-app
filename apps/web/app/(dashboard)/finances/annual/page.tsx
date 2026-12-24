'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { financeApi, type AnnualOverview, type AnnualMonth, type FinanceTotals } from '@/lib/api';
import { ExportMenu, type ExportOption } from '@/components/ExportMenu';

// ── Helpers ───────────────────────────────────────────────────────────────────

const COP = (n: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const COMPACT = (n: number) =>
  new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const QUARTER_MONTHS = ['Ene – Mar', 'Abr – Jun', 'Jul – Sep', 'Oct – Dic'];

type Scope = 'year' | 1 | 2 | 3 | 4;

const FINANCE_EXPORTS: ExportOption[] = [
  { dataset: 'finance-monthly', label: 'Resumen mensual', description: 'Una fila por mes: bruto, pagos, gastos, neto, márgenes' },
  { dataset: 'finance-quincenas', label: 'Quincenas', description: 'Una fila por quincena con configuración y distribución' },
  { dataset: 'finance-daily-income', label: 'Ingresos diarios', description: 'Una fila por día y profesional' },
  { dataset: 'finance-expenses', label: 'Gastos', description: 'Una fila por gasto registrado' },
];

const scopeRange = (year: number, scope: Scope) => {
  if (scope === 'year') return { from: `${year}-01-01`, to: `${year}-12-31` };
  const startMonth = (scope - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const lastDay = new Date(year, endMonth, 0).getDate();
  return {
    from: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    to: `${year}-${String(endMonth).padStart(2, '0')}-${lastDay}`,
  };
};

const monthRow = (m: AnnualMonth) => ({
  ...m,
  label: MONTHS[m.month - 1],
  sub: m.periods.length === 1 ? `solo ${m.periods[0]}ª quincena` : undefined,
  empty: m.periods.length === 0,
});

const pctLabel = (n: number) => `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`;

// Segment colors of the monthly composition bar — one hue, stepped by lightness
const SEGMENTS = [
  { key: 'totalNeto', label: 'Neto', className: 'bg-brand-brown' },
  { key: 'totalStaffPayments', label: 'Pagos al equipo', className: 'bg-brand-brown/45' },
  { key: 'totalExpenses', label: 'Gastos fijos', className: 'bg-brand-brown/20' },
] as const;

// ── Growth badge ──────────────────────────────────────────────────────────────

const Growth = ({ value, suffix }: { value: number | null; suffix?: string }) => {
  if (value === null) return <span className="text-brand-black/30">—</span>;
  const up = value >= 0;
  return (
    <span className={`whitespace-nowrap ${up ? 'text-emerald-700' : 'text-red-600'}`}>
      {up ? '▲' : '▼'} {pctLabel(Math.abs(value))}
      {suffix && <span className="ml-1 text-brand-black/40">{suffix}</span>}
    </span>
  );
};

// ── KPI tiles ─────────────────────────────────────────────────────────────────

const KpiTile = ({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) => (
  <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-4">
    <p className="text-xs font-medium text-brand-black/50 uppercase tracking-wider mb-1.5">{label}</p>
    <p className="text-xl font-bold text-brand-black">{value}</p>
    {sub && <div className="text-xs text-brand-black/50 mt-1">{sub}</div>}
  </div>
);

const KpiRow = ({
  totals,
  yoy,
  avgMonthly,
}: {
  totals: FinanceTotals;
  yoy: number | null;
  avgMonthly: number;
}) => (
  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
    <KpiTile label="Total bruto" value={COP(totals.totalBruto)} sub={<Growth value={yoy} suffix="vs año anterior" />} />
    <KpiTile
      label="Pagos al equipo"
      value={COP(totals.totalStaffPayments)}
      sub={`${pctLabel(totals.staffPaymentsPct)} del bruto`}
    />
    <KpiTile
      label="Gastos fijos"
      value={COP(totals.totalExpenses)}
      sub={`${pctLabel(totals.expensesPct)} del bruto`}
    />
    <KpiTile
      label="Total neto"
      value={COP(totals.totalNeto)}
      sub={`Margen ${pctLabel(totals.netMarginPct)}`}
    />
    <KpiTile label="Promedio mensual" value={COP(avgMonthly)} sub="bruto por mes con datos" />
  </div>
);

// ── Monthly composition chart ─────────────────────────────────────────────────

const MonthlyChart = ({ months }: { months: AnnualMonth[] }) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(
    ...months.map((m) => Math.max(m.totalBruto, m.totalStaffPayments + m.totalExpenses)),
    1,
  );
  const hovered = months.find((m) => m.month === hover) ?? null;

  return (
    <div>
      <div className="flex items-center gap-4 mb-3 text-xs text-brand-black/60">
        {SEGMENTS.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-sm ${s.className}`} />
            {s.label}
          </span>
        ))}
      </div>

      <div className="relative">
        <div className="flex items-end gap-2 h-48 border-b border-brand-brown/20">
          {months.map((m) => {
            const hasData = m.periods.length > 0;
            return (
              <div
                key={m.month}
                className="flex-1 h-full flex flex-col justify-end items-center cursor-default"
                onMouseEnter={() => setHover(m.month)}
                onMouseLeave={() => setHover(null)}
              >
                {hasData && m.totalBruto > 0 && (
                  <span className="text-[10px] text-brand-black/50 mb-1">{COMPACT(m.totalBruto)}</span>
                )}
                <div
                  className={`w-full max-w-[44px] flex flex-col-reverse gap-[2px] transition-opacity ${
                    hover !== null && hover !== m.month ? 'opacity-50' : ''
                  }`}
                >
                  {SEGMENTS.map((s, i) => {
                    const value = Math.max(0, m[s.key]);
                    if (value === 0) return null;
                    const isTop = SEGMENTS.slice(i + 1).every((n) => Math.max(0, m[n.key]) === 0);
                    return (
                      <div
                        key={s.key}
                        className={`w-full ${s.className} ${isTop ? 'rounded-t' : ''}`}
                        style={{ height: `${(value / max) * 168}px` }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {hovered && (
          <div className="absolute top-0 right-0 bg-brand-white border border-brand-brown/20 rounded-lg shadow-sm p-3 text-xs min-w-[190px] pointer-events-none">
            <p className="font-semibold text-brand-black mb-1.5">{MONTHS[hovered.month - 1]}</p>
            {hovered.periods.length === 0 ? (
              <p className="text-brand-black/50">Sin reportes</p>
            ) : (
              <div className="space-y-0.5 text-brand-black/70">
                <div className="flex justify-between gap-4"><span>Bruto</span><span className="font-medium text-brand-black">{COP(hovered.totalBruto)}</span></div>
                <div className="flex justify-between gap-4"><span>Pagos al equipo</span><span>{COP(hovered.totalStaffPayments)}</span></div>
                <div className="flex justify-between gap-4"><span>Gastos fijos</span><span>{COP(hovered.totalExpenses)}</span></div>
                <div className="flex justify-between gap-4"><span>Neto</span><span className={`font-medium ${hovered.totalNeto < 0 ? 'text-red-600' : 'text-brand-brown'}`}>{COP(hovered.totalNeto)}</span></div>
                <div className="flex justify-between gap-4"><span>Margen</span><span>{pctLabel(hovered.netMarginPct)}</span></div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2 mt-1.5">
        {months.map((m) => (
          <span key={m.month} className="flex-1 text-center text-[11px] text-brand-black/50">
            {MONTHS[m.month - 1].slice(0, 3)}
          </span>
        ))}
      </div>
    </div>
  );
};

// ── Monthly table ─────────────────────────────────────────────────────────────

type TableRow = FinanceTotals & {
  label: string;
  sub?: string;
  isSubtotal?: boolean;
  empty?: boolean;
  momGrowthPct?: number | null;
  yoyGrowthPct: number | null;
};

const MonthlyTable = ({ rows }: { rows: TableRow[] }) => {
  const money = (n: number, empty?: boolean, negative?: boolean) =>
    empty ? <span className="text-brand-black/25">—</span> : (
      <span className={negative && n < 0 ? 'text-red-600' : ''}>{COP(n)}</span>
    );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-brand-brown/15 text-xs text-brand-black/50">
            <th className="text-left py-2 pr-3 font-medium">Periodo</th>
            <th className="text-right py-2 px-2 font-medium">Bruto</th>
            <th className="text-right py-2 px-2 font-medium">vs mes ant.</th>
            <th className="text-right py-2 px-2 font-medium">vs año ant.</th>
            <th className="text-right py-2 px-2 font-medium">Pagos al equipo</th>
            <th className="text-right py-2 px-2 font-medium">% equipo</th>
            <th className="text-right py-2 px-2 font-medium">Gastos</th>
            <th className="text-right py-2 px-2 font-medium">% gastos</th>
            <th className="text-right py-2 px-2 font-medium">Neto</th>
            <th className="text-right py-2 px-2 font-medium">Margen</th>
            <th className="text-right py-2 px-2 font-medium">Ahorro</th>
            <th className="text-right py-2 px-2 font-medium">Reinversión</th>
            <th className="text-right py-2 px-2 font-medium">Insumos</th>
            <th className="text-right py-2 pl-2 font-medium">Socios, neto</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.label}
              className={
                r.isSubtotal
                  ? 'bg-brand-cream/50 border-b border-brand-brown/15 font-semibold text-brand-black'
                  : 'border-b border-brand-brown/5 text-brand-black/80 hover:bg-brand-cream/20'
              }
            >
              <td className="py-2 pr-3 whitespace-nowrap">
                {r.label}
                {r.sub && <span className="ml-1.5 text-xs font-normal text-brand-black/40">{r.sub}</span>}
              </td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.totalBruto, r.empty)}</td>
              <td className="py-2 px-2 text-right text-xs">
                {r.isSubtotal || r.empty ? <span className="text-brand-black/25">—</span> : <Growth value={r.momGrowthPct ?? null} />}
              </td>
              <td className="py-2 px-2 text-right text-xs">
                {r.empty ? <span className="text-brand-black/25">—</span> : <Growth value={r.yoyGrowthPct} />}
              </td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.totalStaffPayments, r.empty)}</td>
              <td className="py-2 px-2 text-right text-xs text-brand-black/60">{r.empty ? '—' : pctLabel(r.staffPaymentsPct)}</td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.totalExpenses, r.empty)}</td>
              <td className="py-2 px-2 text-right text-xs text-brand-black/60">{r.empty ? '—' : pctLabel(r.expensesPct)}</td>
              <td className="py-2 px-2 text-right whitespace-nowrap font-medium text-brand-brown">{money(r.totalNeto, r.empty, true)}</td>
              <td className="py-2 px-2 text-right text-xs text-brand-black/60">{r.empty ? '—' : pctLabel(r.netMarginPct)}</td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.savings, r.empty)}</td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.reinvestment, r.empty)}</td>
              <td className="py-2 px-2 text-right whitespace-nowrap">{money(r.suppliesAllocation, r.empty)}</td>
              <td className="py-2 pl-2 text-right whitespace-nowrap">{money(r.ownerSalaryNet, r.empty, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── Quarter cards ─────────────────────────────────────────────────────────────

const QuarterCards = ({
  quarters,
  onSelect,
}: {
  quarters: AnnualOverview['quarters'];
  onSelect: (q: 1 | 2 | 3 | 4) => void;
}) => {
  const best = Math.max(...quarters.map((q) => q.totalBruto));
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {quarters.map((q) => (
        <button
          key={q.quarter}
          onClick={() => onSelect(q.quarter as 1 | 2 | 3 | 4)}
          className="text-left bg-brand-white rounded-xl border border-brand-brown/15 p-4 hover:border-brand-brown/40 transition-colors"
        >
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-sm font-semibold text-brand-black">T{q.quarter}</span>
            <span className="text-xs text-brand-black/40">{QUARTER_MONTHS[q.quarter - 1]}</span>
          </div>
          {q.monthsWithData === 0 ? (
            <p className="text-xs text-brand-black/40 py-3">Sin datos</p>
          ) : (
            <>
              <p className="text-lg font-bold text-brand-black">{COP(q.totalBruto)}</p>
              <div className="h-1.5 bg-brand-cream rounded-full mt-2 mb-2 overflow-hidden">
                <div
                  className="h-full bg-brand-brown rounded-full"
                  style={{ width: `${best > 0 ? (q.totalBruto / best) * 100 : 0}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-brand-black/60">
                <span>Neto {COP(q.totalNeto)}</span>
                <span>{pctLabel(q.netMarginPct)}</span>
              </div>
              <div className="text-xs mt-1">
                <Growth value={q.yoyGrowthPct} suffix="vs año ant." />
              </div>
            </>
          )}
        </button>
      ))}
    </div>
  );
};

// ── Staff breakdown ───────────────────────────────────────────────────────────

const StaffBreakdown = ({ staff }: { staff: AnnualOverview['staff'] }) => {
  if (staff.length === 0) {
    return <p className="text-sm text-brand-black/40 py-4 text-center">Sin ingresos registrados</p>;
  }
  return (
    <div className="space-y-3">
      {staff.map((s) => (
        <div key={s.id}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-brand-black/80">
              {s.name}
              {s.isPartner && <span className="ml-1.5 text-xs text-brand-black/40">socia</span>}
            </span>
            <span className="font-medium text-brand-black">{COP(s.total)}</span>
          </div>
          <div className="h-1.5 bg-brand-cream rounded-full overflow-hidden">
            <div className="h-full bg-brand-brown rounded-full" style={{ width: `${s.sharePct}%` }} />
          </div>
          <div className="flex justify-between text-xs text-brand-black/50 mt-1">
            <span>{pctLabel(s.sharePct)} del bruto</span>
            {!s.isPartner && <span>Pagado {COP(s.payment)}</span>}
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Distribution ──────────────────────────────────────────────────────────────

const Distribution = ({ totals }: { totals: FinanceTotals }) => {
  const items = [
    { label: 'Ahorro', value: totals.savings },
    { label: 'Reinversión', value: totals.reinvestment },
    { label: 'Insumos', value: totals.suppliesAllocation },
    { label: 'Para los socios', value: totals.ownerSalaryBase },
  ];
  return (
    <div className="space-y-1.5">
      {items.map((i) => (
        <div key={i.label} className="flex justify-between text-sm">
          <span className="text-brand-black/70">{i.label}</span>
          <span className="font-medium text-brand-black">{COP(i.value)}</span>
        </div>
      ))}
      <div className="flex justify-between text-sm pt-2 mt-1 border-t border-brand-brown/15">
        <span className="font-semibold text-brand-black">Para los socios, neto</span>
        <span className="font-bold text-brand-brown">{COP(totals.ownerSalaryNet)}</span>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function FinancesAnnualPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [scope, setScope] = useState<Scope>('year');
  const [data, setData] = useState<AnnualOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    financeApi
      .annualOverview(year)
      .then(setData)
      .finally(() => setLoading(false));
  }, [year]);

  const view = useMemo(() => {
    if (!data) return null;
    if (scope === 'year') {
      const rows: TableRow[] = [];
      for (const q of data.quarters) {
        for (const m of data.months.filter((mm) => mm.quarter === q.quarter)) {
          rows.push(monthRow(m));
        }
        rows.push({ ...q, label: `Trimestre ${q.quarter}`, isSubtotal: true, empty: q.monthsWithData === 0 });
      }
      rows.push({ ...data.totals, label: `Total ${data.year}`, isSubtotal: true });
      return {
        months: data.months,
        rows,
        totals: data.totals,
        yoy: data.totals.yoyGrowthPct,
        avgMonthly: data.totals.avgMonthlyBruto,
      };
    }

    const q = data.quarters[scope - 1];
    const months = data.months.filter((m) => m.quarter === scope);
    const rows: TableRow[] = months.map((m) => (monthRow(m)));
    rows.push({ ...q, label: `Total T${scope}`, isSubtotal: true, empty: q.monthsWithData === 0 });
    return {
      months,
      rows,
      totals: q,
      yoy: q.yoyGrowthPct,
      avgMonthly: q.monthsWithData > 0 ? Math.round(q.totalBruto / q.monthsWithData) : 0,
    };
  }, [data, scope]);

  const scopes: Array<{ value: Scope; label: string }> = [
    { value: 'year', label: 'Año completo' },
    { value: 1, label: 'T1' },
    { value: 2, label: 'T2' },
    { value: 3, label: 'T3' },
    { value: 4, label: 'T4' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-black">Finanzas</h1>
          <p className="text-sm text-brand-black/50">Análisis anual y trimestral</p>
        </div>
        <div className="flex items-center gap-3">
          <ExportMenu options={FINANCE_EXPORTS} {...scopeRange(year, scope)} />
          <div className="flex bg-brand-cream/60 rounded-lg p-0.5">
            <Link href="/finances" className="px-4 py-1.5 rounded-md text-sm font-medium text-brand-black/60 hover:text-brand-black">
              Quincenal
            </Link>
            <span className="px-4 py-1.5 rounded-md text-sm font-medium bg-brand-white text-brand-brown shadow-sm">
              Anual
            </span>
            <Link href="/finances/balance" className="px-4 py-1.5 rounded-md text-sm font-medium text-brand-black/60 hover:text-brand-black">
              Balance
            </Link>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-brand-white border border-brand-brown/15 rounded-xl px-3 py-2">
          <button onClick={() => setYear((y) => y - 1)} className="text-brand-black/40 hover:text-brand-black px-1">‹</button>
          <span className="text-sm font-semibold text-brand-black min-w-[60px] text-center">{year}</span>
          <button onClick={() => setYear((y) => y + 1)} className="text-brand-black/40 hover:text-brand-black px-1">›</button>
        </div>

        <div className="flex bg-brand-cream/60 rounded-lg p-0.5">
          {scopes.map((s) => (
            <button
              key={s.value}
              onClick={() => setScope(s.value)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                scope === s.value ? 'bg-brand-white text-brand-brown shadow-sm' : 'text-brand-black/50 hover:text-brand-black'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !data || !view ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
        </div>
      ) : data.totals.monthsWithData === 0 ? (
        <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-10 text-center text-sm text-brand-black/50">
          No hay reportes financieros para {year}.{' '}
          <Link href="/finances" className="text-brand-brown hover:underline">Registrar en el reporte quincenal</Link>
        </div>
      ) : (
        <>
          <KpiRow totals={view.totals} yoy={view.yoy} avgMonthly={view.avgMonthly} />

          {scope === 'year' && <QuarterCards quarters={data.quarters} onSelect={setScope} />}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-brand-white rounded-xl border border-brand-brown/15 p-5">
              <h2 className="text-sm font-semibold text-brand-black mb-4">Composición del bruto por mes</h2>
              <MonthlyChart months={view.months} />
            </div>
            <div className="space-y-5">
              <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
                <h2 className="text-sm font-semibold text-brand-black mb-4">Distribución del neto</h2>
                <Distribution totals={view.totals} />
              </div>
              {scope === 'year' && (
                <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
                  <h2 className="text-sm font-semibold text-brand-black mb-4">Ingresos por profesional</h2>
                  <StaffBreakdown staff={data.staff} />
                </div>
              )}
            </div>
          </div>

          <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-5">
            <h2 className="text-sm font-semibold text-brand-black mb-4">Detalle mensual</h2>
            <MonthlyTable rows={view.rows} />
          </div>
        </>
      )}
    </div>
  );
}
