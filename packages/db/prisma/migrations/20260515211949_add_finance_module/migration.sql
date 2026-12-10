-- CreateTable
CREATE TABLE "financial_collaborators" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "commission_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "is_owner" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_collaborators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_incomes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "report_id" UUID NOT NULL,
    "collaborator_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "daily_incomes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "report_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "report_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "report_id" UUID NOT NULL,
    "savings_pct" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "reinvestment_pct" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "supplies_pct" DECIMAL(5,2) NOT NULL DEFAULT 24,
    "supplies_balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "supplies_deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "owner_deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "owner_carry_forward" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "report_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "financial_reports_year_month_period_key" ON "financial_reports"("year", "month", "period");

-- CreateIndex
CREATE UNIQUE INDEX "daily_incomes_report_id_collaborator_id_date_key" ON "daily_incomes"("report_id", "collaborator_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "report_configs_report_id_key" ON "report_configs"("report_id");

-- AddForeignKey
ALTER TABLE "daily_incomes" ADD CONSTRAINT "daily_incomes_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "financial_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_incomes" ADD CONSTRAINT "daily_incomes_collaborator_id_fkey" FOREIGN KEY ("collaborator_id") REFERENCES "financial_collaborators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_expenses" ADD CONSTRAINT "report_expenses_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "financial_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_configs" ADD CONSTRAINT "report_configs_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "financial_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
