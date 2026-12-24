-- CreateEnum
CREATE TYPE "BalanceSection" AS ENUM ('CURRENT_ASSET', 'FIXED_ASSET', 'CURRENT_LIABILITY', 'LONG_TERM_LIABILITY');

-- CreateTable
CREATE TABLE "balance_sheets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "balance_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balance_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sheet_id" UUID NOT NULL,
    "section" "BalanceSection" NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "balance_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "balance_sheets_year_month_key" ON "balance_sheets"("year", "month");

-- CreateIndex
CREATE INDEX "balance_items_sheet_id_idx" ON "balance_items"("sheet_id");

-- AddForeignKey
ALTER TABLE "balance_items" ADD CONSTRAINT "balance_items_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "balance_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
