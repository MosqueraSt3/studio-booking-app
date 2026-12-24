'use client';

import { localDay } from '@/lib/dates';
import { useState } from 'react';
import { clientsApi, type ClientConsent } from '@/lib/api';
import {
  CONSENT_FORM_VERSIONS,
  CONSENT_SOURCE_LABELS,
  type ConsentSource,
} from '@/lib/consent-and-source';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-CO') : '');

interface Props {
  clientId: string;
  consent: ClientConsent;
  onSaved: () => void;
}

/**
 * Promotions authorisation (Ley 1581) and the signed paper consent version. Only the version and its
 * date are kept here: health answers stay on the signed paper form.
 */
export const ConsentCard = ({ clientId, consent, onSaved }: Props) => {
  const [version, setVersion] = useState(consent.consentFormVersion ?? '');
  const [signedAt, setSignedAt] = useState(consent.consentFormSignedAt?.slice(0, 10) ?? '');
  const [source, setSource] = useState<ConsentSource>('CONSENTIMIENTO_FISICO');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (body: Parameters<typeof clientsApi.updateConsent>[1]) => {
    setSaving(true);
    setError('');
    try {
      await clientsApi.updateConsent(clientId, body);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const formChanged =
    version !== (consent.consentFormVersion ?? '') || signedAt !== (consent.consentFormSignedAt?.slice(0, 10) ?? '');

  return (
    <div className="bg-brand-white rounded-xl border border-brand-brown/15 p-6 space-y-5">
      <h2 className="font-semibold text-brand-black">Consentimiento y autorizaciones</h2>

      <div>
        <p className="text-xs font-semibold text-brand-brown/70 uppercase tracking-wider mb-2">Consentimiento firmado</p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="consent-version" className="block text-xs text-brand-black/50 mb-1">
              Versión
            </label>
            <select
              id="consent-version"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="border border-brand-brown/30 rounded-lg px-3 py-2 text-sm bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-brown"
            >
              <option value="">Sin registrar</option>
              {CONSENT_FORM_VERSIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="consent-date" className="block text-xs text-brand-black/50 mb-1">
              Fecha de firma
            </label>
            <input
              id="consent-date"
              type="date"
              value={signedAt}
              max={localDay(new Date())}
              onChange={(e) => setSignedAt(e.target.value)}
              className="border border-brand-brown/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-brown"
            />
          </div>
          {formChanged && (
            <button
              onClick={() => save({ consentFormVersion: version || null, consentFormSignedAt: signedAt || null })}
              disabled={saving}
              className="px-4 py-2 text-sm bg-brand-brown text-brand-white rounded-lg hover:brightness-90 disabled:opacity-50"
            >
              Guardar
            </button>
          )}
        </div>
        {consent.consentFormVersion !== 'v02' && (
          <p className="text-xs text-brand-black/50 mt-2">
            Pídele la versión v02 en su próxima cita: es la que trae la casilla de promociones.
          </p>
        )}
      </div>

      <div className="border-t border-brand-brown/10 pt-5">
        <p className="text-xs font-semibold text-brand-brown/70 uppercase tracking-wider mb-2">Promociones</p>
        {consent.promotionsConsent ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-brand-black">
              <span className="inline-block w-2 h-2 rounded-full bg-brand-brown mr-2" />
              Autorizó el {fmt(consent.promotionsConsentAt)}
              {consent.promotionsConsentSource && (
                <span className="text-brand-black/50"> · {CONSENT_SOURCE_LABELS[consent.promotionsConsentSource]}</span>
              )}
            </p>
            <button
              onClick={() => save({ promotions: false })}
              disabled={saving}
              className="px-3 py-1.5 text-xs border border-brand-brown/30 text-brand-brown rounded-lg hover:bg-brand-cream/50 disabled:opacity-50"
            >
              Revocar (respondió NO)
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-brand-black/70">
              {consent.promotionsRevokedAt
                ? `Revocó la autorización el ${fmt(consent.promotionsRevokedAt)}.`
                : 'No ha autorizado promociones.'}{' '}
              Solo se le puede enviar el recordatorio de retoque o pedirle permiso.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="consent-source" className="block text-xs text-brand-black/50 mb-1">
                  Cómo autorizó
                </label>
                <select
                  id="consent-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value as ConsentSource)}
                  className="border border-brand-brown/30 rounded-lg px-3 py-2 text-sm bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-brown"
                >
                  {(Object.keys(CONSENT_SOURCE_LABELS) as ConsentSource[]).map((s) => (
                    <option key={s} value={s}>
                      {CONSENT_SOURCE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => save({ promotions: true, source })}
                disabled={saving}
                className="px-4 py-2 text-sm bg-brand-brown text-brand-white rounded-lg hover:brightness-90 disabled:opacity-50"
              >
                Registrar autorización
              </button>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-brand-brown bg-brand-cream/60 rounded-lg px-3 py-2">{error}</p>}
      <p className="text-xs text-brand-black/40">
        Las respuestas de salud se quedan en el consentimiento en papel; la app solo guarda la versión y la fecha.
      </p>
    </div>
  );
};
