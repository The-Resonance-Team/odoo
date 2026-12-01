-- Slice S22, addon `l10n_de`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nDe" (
    "company_id" BIGINT NOT NULL,
    "l10n_de_stnr" TEXT,
    "l10n_de_widnr" TEXT,

    CONSTRAINT "CompanyL10nDe_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nDe" ADD CONSTRAINT "CompanyL10nDe_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

