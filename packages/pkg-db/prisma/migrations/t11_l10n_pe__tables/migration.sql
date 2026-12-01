-- Slice S23, addon `l10n_pe`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_pe_res_city_district" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "city_id" BIGINT,
    "code" TEXT,
    "name" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pe_res_city_district_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerL10nPe" (
    "partner_id" BIGINT NOT NULL,
    "l10n_pe_district" BIGINT,
    "l10n_pe_sunat_id_code" TEXT,
    "l10n_pe_sunat_id_value" TEXT,

    CONSTRAINT "PartnerL10nPe_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CityL10nPe" (
    "city_id" BIGINT NOT NULL,
    "l10n_pe_code" TEXT,

    CONSTRAINT "CityL10nPe_pkey" PRIMARY KEY ("city_id")
);


-- CreateIndex
CREATE INDEX "l10n_pe_res_city_district_city_id_idx" ON "l10n_pe_res_city_district"("city_id");


-- CreateIndex
CREATE INDEX "PartnerL10nPe_l10n_pe_district_idx" ON "PartnerL10nPe"("l10n_pe_district");


-- AddForeignKey
ALTER TABLE "l10n_pe_res_city_district" ADD CONSTRAINT "l10n_pe_res_city_district_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPe" ADD CONSTRAINT "PartnerL10nPe_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPe" ADD CONSTRAINT "PartnerL10nPe_l10n_pe_district_fkey" FOREIGN KEY ("l10n_pe_district") REFERENCES "l10n_pe_res_city_district"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CityL10nPe" ADD CONSTRAINT "CityL10nPe_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_pe_res_city_district" ADD CONSTRAINT "l10n_pe_res_city_district_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
