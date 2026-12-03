-- Slice S24, addon `l10n_ph`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PartnerL10nPh" (
    "partner_id" BIGINT NOT NULL,
    "l10n_ph_branch_code" TEXT,
    "l10n_ph_entity_type" TEXT,

    CONSTRAINT "PartnerL10nPh_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nPh" (
    "company_id" BIGINT NOT NULL,
    "l10n_ph_is_vat_registered" BOOLEAN,
    "l10n_ph_rdo" TEXT,

    CONSTRAINT "CompanyL10nPh_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nPh" ADD CONSTRAINT "PartnerL10nPh_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPh" ADD CONSTRAINT "CompanyL10nPh_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PartnerL10nPh" ADD CONSTRAINT "PartnerL10nPh_l10n_ph_entity_type_check" CHECK ("l10n_ph_entity_type" IS NULL OR "l10n_ph_entity_type" IN ('individual', 'corporation'));
