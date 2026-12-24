'use client';

import { useEffect, useRef, useState } from 'react';
import { exportsApi, type ExportDataset } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export interface ExportOption {
  dataset: ExportDataset;
  label: string;
  description: string;
}

export const ExportMenu = ({ options, from, to }: { options: ExportOption[]; from: string; to: string }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ExportDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const download = async (dataset: ExportDataset) => {
    setBusy(dataset);
    setError(null);
    try {
      await exportsApi.downloadCsv(dataset, from, to);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo exportar');
    } finally {
      setBusy(null);
    }
  };

  // CSV exports carry client phones and emails: only the owner can download them (#33).
  if (user?.role !== 'ADMIN') return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-brand-brown/20 text-brand-black/70 hover:border-brand-brown/40 hover:text-brand-brown transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" />
        </svg>
        Exportar CSV
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-brand-white border border-brand-brown/15 rounded-xl shadow-lg z-20 p-2">
          <p className="px-2 pt-1 pb-2 text-xs text-brand-black/50">
            Rango: {from} → {to}
          </p>
          {options.map((o) => (
            <button
              key={o.dataset}
              onClick={() => download(o.dataset)}
              disabled={busy !== null}
              className="w-full text-left px-2 py-2 rounded-lg hover:bg-brand-cream/40 disabled:opacity-50 transition-colors"
            >
              <span className="flex items-center justify-between text-sm font-medium text-brand-black">
                {o.label}
                {busy === o.dataset && (
                  <span className="w-3.5 h-3.5 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
                )}
              </span>
              <span className="block text-xs text-brand-black/50 mt-0.5">{o.description}</span>
            </button>
          ))}
          {error && <p className="px-2 pt-2 text-xs text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
};
