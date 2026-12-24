'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { surveyApi, type PublicSurvey } from '@/lib/api';

const RATING_LABELS = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'];

// Google's write-a-review link for the studio's profile; without it the button is hidden.
// Shown to every client whatever the rating: asking only happy clients (review gating) breaks Google's policy.
const GOOGLE_REVIEW_URL = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL?.startsWith('https://')
  ? process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL
  : undefined;

const PRIVACY_POLICY_URL = 'https://nataliavasquez.com/privacidad/';

const fmtDay = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

const SurveyForm = ({ token }: { token: string }) => {
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [consent, setConsent] = useState(false);
  const [promotions, setPromotions] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    surveyApi
      .describe(token)
      .then(setSurvey)
      .catch(() => setNotFound(true));
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating || !consent) return;
    setSending(true);
    setError('');
    try {
      await surveyApi.submit(token, { rating, comment: comment.trim() || undefined, consent, promotions });
      setSurvey((s) => (s ? { ...s, state: 'answered' } : s));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar tu respuesta');
    } finally {
      setSending(false);
    }
  };

  const message = (title: string, text: string) => (
    <div className="text-center space-y-2">
      <p className="text-lg font-semibold text-brand-brown">{title}</p>
      <p className="text-sm text-brand-black/60">{text}</p>
    </div>
  );

  return (
    <main className="min-h-screen bg-brand-cream/50 flex items-center justify-center px-4 py-10">
      <div className="bg-brand-white rounded-2xl border border-brand-brown/10 p-6 sm:p-8 w-full max-w-md">
        <Image
          src="/brand/logo-full-brown.png"
          alt="Natalia Vasquez Studio"
          width={180}
          height={111}
          className="mx-auto mb-6"
          priority
        />

        {notFound &&
          message('Encuesta no encontrada', 'Revisa que el enlace esté completo o escríbenos por WhatsApp.')}

        {!notFound && !survey && <p className="text-sm text-center text-brand-black/50">Cargando…</p>}

        {survey?.state === 'answered' && (
          <div className="space-y-6">
            {message('¡Gracias por tu opinión!', 'Nos ayuda a cuidar cada detalle de tu próxima cita.')}
            {GOOGLE_REVIEW_URL && (
              <div className="border-t border-brand-brown/10 pt-5 text-center space-y-3">
                <p className="text-sm text-brand-black/70">¿Nos ayudas con una reseña en Google? Toma un minuto.</p>
                <a
                  href={GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block bg-brand-brown text-brand-white rounded-lg px-5 py-2.5 text-sm font-medium hover:brightness-90 transition"
                >
                  Dejar reseña en Google
                </a>
              </div>
            )}
          </div>
        )}

        {survey?.state === 'expired' &&
          message('Esta encuesta ya cerró', 'Si quieres contarnos algo, escríbenos por WhatsApp.')}

        {survey?.state === 'open' && (
          <form onSubmit={submit} className="space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-semibold text-brand-black">¿Cómo te fue en tu cita?</h1>
              <p className="text-sm text-brand-black/60 mt-1">
                {survey.serviceName} · {fmtDay(survey.date)}
              </p>
            </div>

            <fieldset>
              <legend className="sr-only">Calificación de 1 a 5</legend>
              <div className="flex justify-center gap-2" role="radiogroup">
                {RATING_LABELS.map((label, i) => {
                  const value = i + 1;
                  const active = value <= rating;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} de 5: ${label}`}
                      onClick={() => setRating(value)}
                      className={`h-12 w-12 rounded-full text-2xl leading-none border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-brown ${
                        active
                          ? 'bg-brand-brown text-brand-cream border-brand-brown'
                          : 'bg-brand-white text-brand-brown/40 border-brand-brown/20 hover:border-brand-brown/50'
                      }`}
                    >
                      ★
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-sm text-brand-brown mt-2 h-5">
                {rating ? RATING_LABELS[rating - 1] : ''}
              </p>
            </fieldset>

            <div>
              <label htmlFor="comment" className="block text-sm font-medium text-brand-black mb-1">
                ¿Algo que quieras contarnos? <span className="text-brand-black/40 font-normal">(opcional)</span>
              </label>
              <textarea
                id="comment"
                rows={4}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full border border-brand-brown/20 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
                placeholder="Lo que más te gustó, o lo que podemos mejorar"
              />
              <p className="text-xs text-brand-black/40 mt-1">Por favor no escribas nombres ni números de teléfono.</p>
            </div>

            <label className="flex items-start gap-2 text-xs text-brand-black/70">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-brand-brown"
                required
              />
              <span>
                Autorizo a Natalia Vásquez Studio a guardar y usar mi calificación y mi comentario para mejorar
                sus servicios, conforme a la Ley 1581 de 2012. No se publicarán ni se compartirán con mi nombre.
                Puedo consultarlos o pedir que se eliminen escribiendo al estudio.
              </span>
            </label>

            {/* Its own optional yes: the survey is sent the same without it */}
            <label className="flex items-start gap-2 text-xs text-brand-black/70">
              <input
                type="checkbox"
                checked={promotions}
                onChange={(e) => setPromotions(e.target.checked)}
                className="mt-0.5 accent-brand-brown"
              />
              <span>
                <span className="font-medium">Opcional:</span> quiero recibir por WhatsApp recordatorios, novedades y
                promociones del estudio. Puedo retirar este permiso cuando quiera, escribiendo al estudio.
              </span>
            </label>

            <p className="text-xs text-brand-black/60">
              Conoce nuestra{' '}
              <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className="text-brand-brown underline">
                política de tratamiento de datos
              </a>
              .
            </p>

            {error && <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">{error}</p>}

            <button
              type="submit"
              disabled={!rating || !consent || sending}
              className="w-full bg-brand-brown text-brand-white rounded-lg py-2.5 text-sm font-medium hover:brightness-90 disabled:opacity-40 transition"
            >
              {sending ? 'Enviando…' : 'Enviar'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
};

export default SurveyForm;
