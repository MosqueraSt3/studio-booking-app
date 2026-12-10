-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "deposit_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "is_retouch" BOOLEAN NOT NULL DEFAULT false;
