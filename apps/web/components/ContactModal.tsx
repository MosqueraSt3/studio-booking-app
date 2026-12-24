'use client';

import { useState } from 'react';
import { contactsApi, type ContactSetup, type ContactType } from '@/lib/api';
import { fillTemplate, whatsappLink } from '@/lib/whatsapp';

export const CONTACT_LABELS: Record<ContactType, string> = {
  REMINDER: 'Recordatorio de retoque',
  PERMISSION: 'Pedir permiso para promociones',
  OFFER: 'Promoción',
};

const CONTACT_HINTS: Record<ContactType, string> = {
  REMINDER: 'Sin ofertas: solo le recuerda su retoque.',
  PERMISSION: 'Se le pregunta una sola vez. Si responde SÍ, regístralo en su ficha.',
  OFFER: 'Si responde NO, retira su autorización en su ficha.',
};

/** Ley 2300: promotions and permission requests only within the hours; a reminder only warns. */
const NEEDS_HOURS: ContactType[] = ['PERMISSION', 'OFFER'];
const CONTACT_GAP_DAYS = 7;

export interface ContactClient {
  id: string;
  name: string;
  phone: string;
  promotions: boolean;
  consentForm: string | null;
  lastServices: string[];
  lastContactAt: string | null;
  permissionAskedAt: string | null;
}

/** Same rule as the API (contact-rules.ts), which has the last word. */
const allowedTypes = (c: ContactClient): ContactType[] => [
  ...(c.consentForm || c.promotions ? (['REMINDER'] as const) : []),
  ...(c.promotions ? (['OFFER'] as const) : c.permissionAskedAt ? [] : (['PERMISSION'] as const)),
];

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });

export const ContactModal = ({
  client,
  setup,
  onClose,
  onSent,
}: {
  client: ContactClient;
  setup: ContactSetup;
  onClose: () => void;
  onSent: () => void;
}) => {
  const types = allowedTypes(client);
  const [type, setType] = useState<ContactType | null>(types[0] ?? null);
  const fill = (t: ContactType) => fillTemplate(setup.templates[t] ?? '', client.name, client.lastServices.join(' y '));
  const [text, setText] = useState(type ? fill(type) : '');

  const choose = (t: ContactType) => {
    setType(t);
    setText(fill(t));
  };

  const recent =
    client.lastContactAt && Date.now() - new Date(client.lastContactAt).getTime() < CONTACT_GAP_DAYS * 86_400_000;
  const outOfHours = !setup.window.open;
  const unfinished = /\[[^\]]*\]/.test(text);
  const blocked = !type || (outOfHours && NEEDS_HOURS.includes(type)) || unfinished;

  const send = () => {
    if (!type) return;
    // The chat opens in another tab; the record is kept here, and a failure is shown by ErrorNotice
    void contactsApi.record(client.id, type).then(onSent);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-brand-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-brand-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold text-brand-black">Escribir a {client.name}</h2>
          {client.lastContactAt && (
            <p className="text-sm text-brand-black/60">Último mensaje: {fmtDay(client.lastContactAt)}</p>
          )}
        </div>

        {types.length === 0 ? (
          <p className="text-sm text-brand-black/70">
            Ya se le pidió permiso el {client.permissionAskedAt ? fmtDay(client.permissionAskedAt) : '—'} y no lo ha dado, ni
            hay consentimiento firmado registrado. No se le puede escribir por ahora.
          </p>
        ) : (
          <>
            <div className="space-y-2" role="radiogroup" aria-label="Tipo de mensaje">
              {types.map((t) => (
                <label key={t} className="flex items-start gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="contact-type"
                    checked={type === t}
                    onChange={() => choose(t)}
                    className="mt-1 accent-brand-brown"
                  />
                  <span>
                    <span className="font-medium text-brand-black">{CONTACT_LABELS[t]}</span>
                    <span className="block text-xs text-brand-black/60">{CONTACT_HINTS[t]}</span>
                  </span>
                </label>
              ))}
            </div>

            <div>
              <label htmlFor="contact-text" className="block text-xs font-semibold text-brand-brown/70 uppercase tracking-wider mb-1.5">
                Mensaje
              </label>
              <textarea
                id="contact-text"
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
              />
              <p className="text-xs text-brand-black/50 mt-1">Puedes ajustarlo solo para este envío.</p>
            </div>

            {recent && (
              <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">
                Ya se le escribió esta semana. Mejor espera unos días para no insistir.
              </p>
            )}
            {outOfHours && type && (
              <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">
                {setup.window.reason}.{' '}
                {NEEDS_HOURS.includes(type)
                  ? 'La ley no permite enviar promociones ni pedir permiso en este horario.'
                  : 'Si puedes, envíalo dentro del horario.'}
              </p>
            )}
            {unfinished && (
              <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">
                Completa el texto entre corchetes antes de enviarlo.
              </p>
            )}

            {blocked ? (
              <button disabled className="block w-full rounded-lg py-2.5 text-sm font-medium bg-brand-brown text-brand-white opacity-40">
                Abrir WhatsApp
              </button>
            ) : (
              <a
                href={whatsappLink(client.phone, text)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={send}
                className="block w-full text-center rounded-lg py-2.5 text-sm font-medium bg-brand-brown text-brand-white hover:brightness-90"
              >
                Abrir WhatsApp
              </a>
            )}
          </>
        )}

        <button onClick={onClose} className="block w-full text-center text-sm text-brand-black/60 py-1">
          Cancelar
        </button>
      </div>
    </div>
  );
};

/** ADMIN: the studio's text for each kind of message. */
export const TemplatesModal = ({
  setup,
  onClose,
  onSaved,
}: {
  setup: ContactSetup;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [texts, setTexts] = useState(setup.templates);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      for (const t of Object.keys(texts) as ContactType[]) {
        if (texts[t] !== setup.templates[t]) await contactsApi.updateTemplate(t, texts[t]);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron guardar los mensajes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-brand-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-brand-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold text-brand-black">Mensajes de WhatsApp</h2>
          <p className="text-sm text-brand-black/60">
            {'{nombre}'} se cambia por el nombre de la clienta y {'{servicio}'} por su último servicio.
          </p>
        </div>
        {(['REMINDER', 'PERMISSION', 'OFFER'] as const).map((t) => (
          <div key={t}>
            <label htmlFor={`template-${t}`} className="block text-sm font-medium text-brand-black mb-1">
              {CONTACT_LABELS[t]}
            </label>
            <textarea
              id={`template-${t}`}
              rows={4}
              maxLength={1000}
              value={texts[t] ?? ''}
              onChange={(e) => setTexts({ ...texts, [t]: e.target.value })}
              className="w-full border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
            {t === 'OFFER' && !/\bNO\b/.test(texts.OFFER ?? '') && (
              <p className="text-xs text-brand-brown mt-1">Incluye cómo dejar de recibirlos, por ejemplo: responde NO.</p>
            )}
          </div>
        ))}
        {error && <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-brand-black/70 border border-brand-brown/20 rounded-lg">
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="px-4 py-2 text-sm bg-brand-brown text-brand-white rounded-lg hover:brightness-90 disabled:opacity-50"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
};
