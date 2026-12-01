-- Slice S22, addon `l10n_gr_edi_e_invoo_bridge`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nGrEdiEInvooBridge" (
    "company_id" BIGINT NOT NULL,
    "l10n_gr_edi_methodoos_api_token" TEXT,

    CONSTRAINT "CompanyL10nGrEdiEInvooBridge_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nGrEdiEInvooBridge" ADD CONSTRAINT "CompanyL10nGrEdiEInvooBridge_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

