-- Slice S22, addon `l10n_es`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nEs" (
    "company_id" BIGINT NOT NULL,
    "l10n_es_simplified_invoice_limit" DOUBLE PRECISION,
    "l10n_es_special_vat_regime" TEXT,

    CONSTRAINT "CompanyL10nEs_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEs" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_es_invoice_type" TEXT,
    "l10n_es_regime_code" TEXT,
    "l10n_es_regime_code_additional" TEXT,

    CONSTRAINT "AccountMoveL10nEs_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nEs" ADD CONSTRAINT "CompanyL10nEs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEs" ADD CONSTRAINT "AccountMoveL10nEs_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CompanyL10nEs" ADD CONSTRAINT "CompanyL10nEs_l10n_es_special_vat_regime_check" CHECK ("l10n_es_special_vat_regime" IS NULL OR "l10n_es_special_vat_regime" IN ('cash_basis', 'equivalence_surcharge', 'reagyp', 'simplified'));
