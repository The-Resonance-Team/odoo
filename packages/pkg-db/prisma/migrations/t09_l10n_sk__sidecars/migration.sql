-- Slice S10, addon `l10n_sk`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nSk" (
    "company_id" BIGINT NOT NULL,
    "income_tax_id" TEXT,
    "trade_registry" TEXT,

    CONSTRAINT "CompanyL10nSk_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nSk" (
    "partner_id" BIGINT NOT NULL,
    "additional_identifiers" JSONB,

    CONSTRAINT "PartnerL10nSk_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nSk" ADD CONSTRAINT "CompanyL10nSk_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nSk" ADD CONSTRAINT "PartnerL10nSk_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

