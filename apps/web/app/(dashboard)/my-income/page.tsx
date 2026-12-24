'use client';

import { Fragment, useEffect, useState } from 'react';
import { financeApi, type MyIncome } from '@/lib/api';

// A professional's own income per fortnight and her commission. Nothing about the rest of the studio (#33).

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

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });

const Tile = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-4">
    <p className="text-xs font-medium text-brand-black/50 uppercase tracking-wider mb-1.5">{label}</p>
    <p className="text-xl font-bold text-brand-black">{value}</p>
    {sub && <p className="text-xs text-brand-black/50 mt-1">{sub}</p>}
  </div>
);

export default function MyIncomePage() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<MyIncome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    financeApi
      .myIncome(year)
      .then(setData)
      .catch(() => setError('No se pudieron cargar tus ingresos.'));
  }, [year]);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-black">Mis ingresos</h1>
          <p className="text-sm text-brand-black/50">Lo que registraste por quincena y tu pago según tu comisión.</p>
        </div>
        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="border border-brand-brown/20 rounded-lg px-3 py-2 text-sm bg-brand-white"
        >
          {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-brand-brown">{error}</p>}
      {!data && !error && <p className="text-sm text-brand-black/50">Cargando…</p>}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Tile label="Ingresos del año" value={COP(data.total)} />
            <Tile
              label="Comisión"
              value={data.isPartner ? 'Socia' : `${data.commissionPct}%`}
              sub={data.isPartner ? 'Las socias no reciben comisión' : undefined}
            />
            <Tile label="Pago del año" value={data.isPartner ? '—' : COP(data.totalPayment)} />
          </div>

          {data.periods.length === 0 ? (
            <p className="text-sm text-brand-black/50">No hay ingresos registrados a tu nombre en {year}.</p>
          ) : (
            <div className="bg-brand-white rounded-xl border border-brand-brown/15 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="text-brand-black/50 border-b border-brand-brown/10">
                  <tr>
                    <th className="text-left py-2 px-4 font-medium">Quincena</th>
                    <th className="text-right py-2 px-4 font-medium">Días</th>
                    <th className="text-right py-2 px-4 font-medium">Ingresos</th>
                    <th className="text-right py-2 px-4 font-medium">Tu pago</th>
                  </tr>
                </thead>
                <tbody>
                  {data.periods.map((p) => {
                    const key = `${p.month}-${p.period}`;
                    const isOpen = open === key;
                    return (
                      <Fragment key={key}>
                        <tr
                          className="border-b border-brand-brown/10 cursor-pointer hover:bg-brand-cream/40"
                          onClick={() => setOpen(isOpen ? null : key)}
                        >
                          <td className="py-2 px-4 text-brand-black">
                            {p.period}ª de {MONTHS[p.month - 1].toLowerCase()}
                          </td>
                          <td className="py-2 px-4 text-right text-brand-black/60">{p.days.length}</td>
                          <td className="py-2 px-4 text-right text-brand-black">{COP(p.total)}</td>
                          <td className="py-2 px-4 text-right font-medium text-brand-black">
                            {p.payment === null ? '—' : COP(p.payment)}
                          </td>
                        </tr>
                        {isOpen &&
                          p.days.map((d) => (
                            <tr key={d.date} className="bg-brand-cream/20 text-brand-black/60">
                              <td className="py-1.5 px-4 pl-8 capitalize">{dayLabel(d.date)}</td>
                              <td />
                              <td className="py-1.5 px-4 text-right">{COP(d.amount)}</td>
                              <td />
                            </tr>
                          ))}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
