export type CsvValue = string | number | boolean | null | undefined;

// Excel executes cells starting with these as formulas (CSV injection)
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const escapeCell = (value: CsvValue): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  const text = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * RFC 4180 CSV: comma separator, dot decimals, header row, UTF-8 with BOM
 * (the BOM makes Excel read accents correctly; pandas/R/BigQuery ignore it).
 */
export const toCsv = <K extends string>(columns: readonly K[], rows: Array<Record<K, CsvValue>>) =>
  '﻿' +
  [columns.join(','), ...rows.map((row) => columns.map((c) => escapeCell(row[c])).join(','))].join('\r\n') +
  '\r\n';
