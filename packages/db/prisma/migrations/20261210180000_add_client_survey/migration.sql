-- Client satisfaction survey: a secret link per completed booking, one review per booking,
-- and the moment the client accepted the data-use authorisation (Ley 1581 de 2012).

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "survey_token" TEXT;

-- AlterTable
ALTER TABLE "reviews" ADD COLUMN "consent_at" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "bookings_survey_token_key" ON "bookings"("survey_token");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_booking_id_key" ON "reviews"("booking_id");
