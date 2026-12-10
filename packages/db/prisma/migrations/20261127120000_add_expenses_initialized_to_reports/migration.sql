-- AlterTable
ALTER TABLE "financial_reports" ADD COLUMN "expenses_initialized" BOOLEAN NOT NULL DEFAULT false;

-- Freeze past periods (everything before the 2nd fortnight of November 2026) and any period
-- that already has expenses, so the carry-over never touches them.
UPDATE "financial_reports" r
SET "expenses_initialized" = true
WHERE (r."year" * 100 + r."month") * 10 + r."period" < (2026 * 100 + 11) * 10 + 2
   OR EXISTS (SELECT 1 FROM "report_expenses" e WHERE e."report_id" = r."id");
