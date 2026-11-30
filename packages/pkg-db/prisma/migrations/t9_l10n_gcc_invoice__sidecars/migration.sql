-- Slice S10, addon `l10n_gcc_invoice`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nGccInvoice" (
    "company_id" BIGINT NOT NULL,
    "l10n_gcc_dual_language_invoice" BOOLEAN,

    CONSTRAINT "CompanyL10nGccInvoice_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nGccInvoice" ADD CONSTRAINT "CompanyL10nGccInvoice_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

