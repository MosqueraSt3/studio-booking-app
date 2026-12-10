-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "fine_amount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "daily_incomes" ALTER COLUMN "staff_id" DROP DEFAULT;
