-- Slice S23, addon `l10n_cl`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "CountryL10nCl" (
    "country_id" BIGINT NOT NULL,
    "l10n_cl_customs_abbreviation" TEXT,
    "l10n_cl_customs_code" TEXT,
    "l10n_cl_customs_name" TEXT,

    CONSTRAINT "CountryL10nCl_pkey" PRIMARY KEY ("country_id")
);


-- CreateTable
CREATE TABLE "CurrencyL10nCl" (
    "currency_id" BIGINT NOT NULL,
    "l10n_cl_currency_code" JSONB,
    "l10n_cl_short_name" JSONB,

    CONSTRAINT "CurrencyL10nCl_pkey" PRIMARY KEY ("currency_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nCl" (
    "partner_id" BIGINT NOT NULL,
    "l10n_cl_activity_description" TEXT,
    "l10n_cl_sii_taxpayer_type" TEXT,

    CONSTRAINT "PartnerL10nCl_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nCl" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_cl_sii_code" TEXT,

    CONSTRAINT "UnitOfMeasureL10nCl_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "L10nLatamDocumentTypeL10nCl" (
    "l10n_latam_document_type_id" BIGINT NOT NULL,
    "l10n_cl_active" BOOLEAN,

    CONSTRAINT "L10nLatamDocumentTypeL10nCl_pkey" PRIMARY KEY ("l10n_latam_document_type_id")
);


-- CreateIndex
CREATE INDEX "PartnerL10nCl_l10n_cl_sii_taxpayer_type_idx" ON "PartnerL10nCl"("l10n_cl_sii_taxpayer_type");


-- AddForeignKey
ALTER TABLE "CountryL10nCl" ADD CONSTRAINT "CountryL10nCl_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CurrencyL10nCl" ADD CONSTRAINT "CurrencyL10nCl_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nCl" ADD CONSTRAINT "PartnerL10nCl_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nCl" ADD CONSTRAINT "UnitOfMeasureL10nCl_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamDocumentTypeL10nCl" ADD CONSTRAINT "L10nLatamDocumentTypeL10nCl_l10n_latam_document_type_id_fkey" FOREIGN KEY ("l10n_latam_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CurrencyL10nCl" ADD CONSTRAINT "CurrencyL10nCl_l10n_cl_currency_code_object_check" CHECK ("l10n_cl_currency_code" IS NULL OR jsonb_typeof("l10n_cl_currency_code") = 'object');
ALTER TABLE "CurrencyL10nCl" ADD CONSTRAINT "CurrencyL10nCl_l10n_cl_short_name_object_check" CHECK ("l10n_cl_short_name" IS NULL OR jsonb_typeof("l10n_cl_short_name") = 'object');
ALTER TABLE "PartnerL10nCl" ADD CONSTRAINT "PartnerL10nCl_l10n_cl_sii_taxpayer_type_check" CHECK ("l10n_cl_sii_taxpayer_type" IS NULL OR "l10n_cl_sii_taxpayer_type" IN ('1', '2', '3', '4'));
