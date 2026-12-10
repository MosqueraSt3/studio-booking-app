'use client';

import { useEffect, useState } from 'react';
import { surveyApi, type BookingSummary, type SurveyLink } from '@/lib/api';

interface Props {
  booking: BookingSummary;
  onClose: () => void;
}

// Colombian mobile numbers are stored without country code
const whatsappUrl = (phone: string, name: string, url: string) => {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('3')) digits = `57${digits}`;
  const text = encodeURIComponent(
    `Hola ${name.split(' ')[0]}! Gracias por venir a Natalia Vásquez Studio. ` +
      `¿Nos cuentas cómo te fue? Es solo un minuto: ${url}`,
  );
  return `https://wa.me/${digits}?text=${text}`;
};

const fmtDay = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });

const SurveyModal = ({ booking, onClose }: Props) => {
  const [link, setLink] = useState<SurveyLink | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    surveyApi
      .link(booking.id)
      .then(setLink)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo crear la encuesta'));
  }, [booking.id]);

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link.url);
    setCopied(true);
  };

  const action =
    'block w-full text-center rounded-lg py-2.5 text-sm font-medium transition hover:brightness-95';

  return (
    <div className="fixed inset-0 bg-brand-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-brand-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold text-brand-black">Encuesta de satisfacción</h2>
          <p className="text-sm text-brand-black/60">
            {booking.client.fullName} · {booking.service.name}
          </p>
        </div>

        {error && <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">{error}</p>}
        {!link && !error && <p className="text-sm text-brand-black/50">Preparando enlace…</p>}

        {link?.state === 'answered' && (
          <p className="text-sm text-brand-black">
            Ya respondió: <span className="font-semibold text-brand-brown">{link.rating} de 5 ★</span>
          </p>
        )}
        {link?.state === 'expired' && (
          <p className="text-sm text-brand-black/60">La encuesta cerró el {fmtDay(link.openUntil)} sin respuesta.</p>
        )}

        {link?.state === 'open' && (
          <div className="space-y-2">
            {booking.client.phone ? (
              <a
                href={whatsappUrl(booking.client.phone, booking.client.fullName, link.url)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${action} bg-brand-brown text-brand-white`}
              >
                Enviar por WhatsApp
              </a>
            ) : (
              <p className="text-xs text-brand-black/50">La clienta no tiene teléfono registrado.</p>
            )}
            <button onClick={copy} className={`${action} border border-brand-brown/20 text-brand-brown`}>
              {copied ? 'Enlace copiado' : 'Copiar enlace'}
            </button>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`${action} border border-brand-brown/20 text-brand-brown`}
            >
              Abrir aquí para que la llene en el estudio
            </a>
            <p className="text-xs text-brand-black/40">Abierta hasta el {fmtDay(link.openUntil)}.</p>
          </div>
        )}

        <button onClick={onClose} className="w-full text-sm text-brand-black/50 hover:text-brand-black py-1">
          Cerrar
        </button>
      </div>
    </div>
  );
};

export default SurveyModal;
