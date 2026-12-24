import { ConsentSource } from '@studio/types';

/** What is stored when a client authorises promotions: the yes, and when and how she gave it, as proof (Ley 1581). */
export const promotionsGrant = (source: ConsentSource) => ({
  promotionsConsent: true,
  promotionsConsentAt: new Date(),
  promotionsConsentSource: source,
  promotionsRevokedAt: null,
});
