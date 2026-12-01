-- Slice S22, addon `l10n_fr_pos_cert`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "account_sale_closing" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "cumulative_total" DECIMAL NOT NULL,
    "currency_id" BIGINT,
    "date_closing_start" TIMESTAMPTZ(6) NOT NULL,
    "date_closing_stop" TIMESTAMPTZ(6) NOT NULL,
    "frequency" TEXT NOT NULL,
    "last_order_hash" TEXT,
    "last_order_id" BIGINT,
    "name" TEXT NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "total_interval" DECIMAL NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_sale_closing_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nFrPosCert" (
    "company_id" BIGINT NOT NULL,
    "l10n_fr_pos_cert_sequence_id" BIGINT,

    CONSTRAINT "CompanyL10nFrPosCert_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nFrPosCert" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_fr_hash" TEXT,
    "l10n_fr_secure_sequence_number" INTEGER,
    "pos_version" TEXT,
    "previous_order_id" BIGINT,

    CONSTRAINT "PosOrderL10nFrPosCert_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateIndex
CREATE INDEX "account_sale_closing_company_id_idx" ON "account_sale_closing"("company_id");


-- CreateIndex
CREATE INDEX "account_sale_closing_currency_id_idx" ON "account_sale_closing"("currency_id");


-- CreateIndex
CREATE INDEX "account_sale_closing_last_order_id_idx" ON "account_sale_closing"("last_order_id");


-- CreateIndex
CREATE INDEX "CompanyL10nFrPosCert_l10n_fr_pos_cert_sequence_id_idx" ON "CompanyL10nFrPosCert"("l10n_fr_pos_cert_sequence_id");


-- CreateIndex
CREATE INDEX "PosOrderL10nFrPosCert_previous_order_id_idx" ON "PosOrderL10nFrPosCert"("previous_order_id");


-- AddForeignKey
ALTER TABLE "account_sale_closing" ADD CONSTRAINT "account_sale_closing_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_sale_closing" ADD CONSTRAINT "account_sale_closing_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_sale_closing" ADD CONSTRAINT "account_sale_closing_last_order_id_fkey" FOREIGN KEY ("last_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrPosCert" ADD CONSTRAINT "CompanyL10nFrPosCert_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrPosCert" ADD CONSTRAINT "CompanyL10nFrPosCert_l10n_fr_pos_cert_sequence_id_fkey" FOREIGN KEY ("l10n_fr_pos_cert_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nFrPosCert" ADD CONSTRAINT "PosOrderL10nFrPosCert_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nFrPosCert" ADD CONSTRAINT "PosOrderL10nFrPosCert_previous_order_id_fkey" FOREIGN KEY ("previous_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "account_sale_closing" ADD CONSTRAINT "account_sale_closing_frequency_check" CHECK ("frequency" IS NULL OR "frequency" IN ('daily', 'monthly', 'annually'));
