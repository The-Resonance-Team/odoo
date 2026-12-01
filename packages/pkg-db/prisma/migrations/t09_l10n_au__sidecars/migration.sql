-- Slice S10, addon `l10n_au`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nAu" (
    "company_id" BIGINT NOT NULL,
    "l10n_au_is_gst_registered" BOOLEAN,
    "l10n_au_trading_name" TEXT,

    CONSTRAINT "CompanyL10nAu_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nAu" ADD CONSTRAINT "CompanyL10nAu_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

