interface ClientProfileFields {
  phone: string | null;
  birthDate: string | null;
  favoriteColor: string | null;
}

// birthDate comes from a DATE column serialized as UTC midnight; read UTC parts so the
// day doesn't shift back in UTC-5.
const parseBirthDate = (birthDate: string) => {
  const d = new Date(birthDate);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
};

export const calcAge = (birthDate: string | null): number | null => {
  if (!birthDate) return null;
  const { year, month, day } = parseBirthDate(birthDate);
  const today = new Date();
  let age = today.getFullYear() - year;
  if (today.getMonth() < month || (today.getMonth() === month && today.getDate() < day)) age--;
  return age;
};

export const formatBirthDate = (birthDate: string | null): string => {
  if (!birthDate) return '—';
  const { year, month, day } = parseBirthDate(birthDate);
  return new Date(year, month, day).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

// "YYYY-MM-DD" for <input type="date">
export const toDateInputValue = (birthDate: string | null): string =>
  birthDate ? birthDate.slice(0, 10) : '';

export const missingProfileFields = (client: ClientProfileFields): string[] => {
  const missing: string[] = [];
  if (!client.phone) missing.push('teléfono');
  if (!client.birthDate) missing.push('fecha de nacimiento');
  if (!client.favoriteColor) missing.push('color favorito');
  return missing;
};
