-- CreateEnum
CREATE TYPE "Pocket" AS ENUM ('SAVINGS', 'REINVESTMENT', 'SUPPLIES', 'SALARY', 'AVAILABLE');

-- CreateEnum
CREATE TYPE "PocketMovementKind" AS ENUM ('OPENING', 'IN', 'OUT');

-- AlterTable
ALTER TABLE "report_configs" ADD COLUMN     "owner_withdrawn" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "staff_paid" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "pocket_movements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "date" DATE NOT NULL,
    "pocket" "Pocket" NOT NULL,
    "kind" "PocketMovementKind" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "note" TEXT,
    "is_equipment" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pocket_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pocket_movements_date_idx" ON "pocket_movements"("date");
