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

/** Asked before erasing a client: what goes, what stays, and that there is no way back. */
export const deleteClientQuestion = (name: string, bookings: number) =>
  bookings > 0
    ? `¿Eliminar los datos de ${name}?\n\nSe borran su nombre, contacto, notas y comentarios. Sus citas e ingresos se conservan sin su nombre.\n\nNo se puede deshacer.`
    : `¿Eliminar a ${name}?\n\nNo tiene citas, así que se borra por completo. No se puede deshacer.`;
