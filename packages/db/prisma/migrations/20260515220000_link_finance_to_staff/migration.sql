-- DropForeignKey
ALTER TABLE "daily_incomes" DROP CONSTRAINT "daily_incomes_collaborator_id_fkey";

-- DropIndex
DROP INDEX "daily_incomes_report_id_collaborator_id_date_key";

-- AlterTable
ALTER TABLE "daily_incomes" DROP COLUMN "collaborator_id",
ADD COLUMN     "staff_id" UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000';

-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "commission_pct" DECIMAL(5,2),
ADD COLUMN     "is_partner" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "financial_collaborators";

-- CreateIndex
CREATE UNIQUE INDEX "daily_incomes_report_id_staff_id_date_key" ON "daily_incomes"("report_id", "staff_id", "date");

-- AddForeignKey
ALTER TABLE "daily_incomes" ADD CONSTRAINT "daily_incomes_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
