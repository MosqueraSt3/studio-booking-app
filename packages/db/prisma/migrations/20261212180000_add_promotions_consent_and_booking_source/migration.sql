-- Ley 1581: separate, optional authorisation for promotions, and the signed paper consent version.
CREATE TYPE "ConsentSource" AS ENUM ('CONSENTIMIENTO_FISICO', 'WHATSAPP', 'ENCUESTA');

-- How the client heard of the studio, per booking.
CREATE TYPE "BookingSource" AS ENUM ('INSTAGRAM_VIDEO', 'INSTAGRAM_OTHER', 'WHATSAPP_STATUS', 'REFERRAL', 'GOOGLE', 'WALK_IN', 'RETURNING', 'OTHER');

ALTER TABLE "users"
  ADD COLUMN "promotions_consent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "promotions_consent_at" TIMESTAMP(3),
  ADD COLUMN "promotions_consent_source" "ConsentSource",
  ADD COLUMN "promotions_revoked_at" TIMESTAMP(3),
  ADD COLUMN "consent_form_version" TEXT,
  ADD COLUMN "consent_form_signed_at" DATE;

ALTER TABLE "bookings"
  ADD COLUMN "source" "BookingSource",
  ADD COLUMN "source_code" TEXT;
