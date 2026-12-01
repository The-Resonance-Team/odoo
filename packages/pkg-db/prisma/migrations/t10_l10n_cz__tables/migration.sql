-- Slice S22, addon `l10n_cz`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_cz_tax_office" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" INTEGER NOT NULL,
    "name" JSONB,
    "region" JSONB NOT NULL,
    "workplace_code" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_cz_tax_office_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nCz" (
    "company_id" BIGINT NOT NULL,
    "l10n_cz_economic_activity_code" TEXT,
    "l10n_cz_person_authorized" BIGINT,
    "l10n_cz_relationship_person_authorized" TEXT,
    "l10n_cz_tax_office_id" BIGINT,
    "trade_registry" TEXT,

    CONSTRAINT "CompanyL10nCz_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_cz_tax_office__workplace_code_unique" ON "l10n_cz_tax_office"("workplace_code");


-- CreateIndex
CREATE INDEX "CompanyL10nCz_l10n_cz_person_authorized_idx" ON "CompanyL10nCz"("l10n_cz_person_authorized");


-- CreateIndex
CREATE INDEX "CompanyL10nCz_l10n_cz_tax_office_id_idx" ON "CompanyL10nCz"("l10n_cz_tax_office_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nCz" ADD CONSTRAINT "CompanyL10nCz_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nCz" ADD CONSTRAINT "CompanyL10nCz_l10n_cz_person_authorized_fkey" FOREIGN KEY ("l10n_cz_person_authorized") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nCz" ADD CONSTRAINT "CompanyL10nCz_l10n_cz_tax_office_id_fkey" FOREIGN KEY ("l10n_cz_tax_office_id") REFERENCES "l10n_cz_tax_office"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_cz_tax_office" ADD CONSTRAINT "l10n_cz_tax_office_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "l10n_cz_tax_office" ADD CONSTRAINT "l10n_cz_tax_office_region_object_check" CHECK ("region" IS NULL OR jsonb_typeof("region") = 'object');
ALTER TABLE "CompanyL10nCz" ADD CONSTRAINT "CompanyL10nCz_l10n_cz_economic_activity_code_check" CHECK ("l10n_cz_economic_activity_code" IS NULL OR "l10n_cz_economic_activity_code" IN ('10000', '11000', '11100', '11200', '11300', '11400', '11500', '11600', '11900', '12000', '12100', '12200', '12300', '12400', '12500', '12600', '12700', '12800', '12900', '13000', '14000', '14100', '14200', '14300', '14400', '14500', '14600', '14700', '14900', '14910', '14920', '14930', '14990', '15000', '16000', '16100', '16200', '16300', '16400', '17000', '20000', '21000', '22000', '23000', '24000', '30000', '31000', '31100', '31200', '32000'));
