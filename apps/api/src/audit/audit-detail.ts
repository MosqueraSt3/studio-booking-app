// The only values copied to the log. Everything else (names, phones, notes…) is recorded by field name alone,
// so personal data never reaches it. Add a key here only if it cannot identify a client.
const SAFE_VALUES = [
  'price',
  'retouchPrice',
  'priceCharged',
  'depositAmount',
  'fineAmount',
  'commissionPct',
  'isPartner',
  'isActive',
  'savingsPct',
  'reinvestmentPct',
  'suppliesPct',
  'suppliesBalance',
  'suppliesDeductions',
  'ownerDeductions',
  'ownerCarryForward',
  'staffPaid',
  'ownerWithdrawn',
  // balance sheet: which month, and pocket movements (amounts only, never the note)
  'amount',
  'isEquipment',
  'year',
  'month',
];

export interface AuditDetail {
  fields?: string[];
  values?: Record<string, number | boolean>;
  from?: string;
  to?: string;
}

/** What changed, from the request body: the field names, plus the new value of prices and percentages. */
export const changeDetail = (body: unknown): AuditDetail | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;
  const entries = Object.entries(body).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return undefined;

  const values: Record<string, number | boolean> = {};
  for (const [key, value] of entries) {
    if (SAFE_VALUES.includes(key) && (typeof value === 'number' || typeof value === 'boolean')) values[key] = value;
  }
  return {
    fields: entries.map(([key]) => key.slice(0, 40)).slice(0, 30),
    ...(Object.keys(values).length > 0 && { values }),
  };
};
