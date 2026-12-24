// Colombian mobile numbers are stored without country code
export const whatsappLink = (phone: string, text: string) => {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('3')) digits = `57${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
};

/** Puts the client's first name and her last service into a message template. */
export const fillTemplate = (body: string, name: string, service: string) =>
  body.replaceAll('{nombre}', name.split(' ')[0]).replaceAll('{servicio}', service);
