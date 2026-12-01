-- Slice S23, addon `l10n_pa`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_pa_res_city_corregimiento" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "city_id" BIGINT NOT NULL,
    "l10n_pa_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pa_res_city_corregimiento_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerL10nPa" (
    "partner_id" BIGINT NOT NULL,
    "l10n_pa_corregimiento" BIGINT,
    "l10n_pa_dv" TEXT,

    CONSTRAINT "PartnerL10nPa_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CityL10nPa" (
    "city_id" BIGINT NOT NULL,
    "l10n_pa_code" TEXT,

    CONSTRAINT "CityL10nPa_pkey" PRIMARY KEY ("city_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_pa_res_city_corregimiento__name_city_uniq" ON "l10n_pa_res_city_corregimiento"("city_id", "name");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_pa_res_city_corregimiento__l10n_pa_code_uniq" ON "l10n_pa_res_city_corregimiento"("l10n_pa_code");


-- CreateIndex
CREATE INDEX "PartnerL10nPa_l10n_pa_corregimiento_idx" ON "PartnerL10nPa"("l10n_pa_corregimiento");


-- CreateIndex
CREATE UNIQUE INDEX "res_city__l10n_pa_code_uniq" ON "CityL10nPa"("l10n_pa_code");


-- AddForeignKey
ALTER TABLE "l10n_pa_res_city_corregimiento" ADD CONSTRAINT "l10n_pa_res_city_corregimiento_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPa" ADD CONSTRAINT "PartnerL10nPa_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPa" ADD CONSTRAINT "PartnerL10nPa_l10n_pa_corregimiento_fkey" FOREIGN KEY ("l10n_pa_corregimiento") REFERENCES "l10n_pa_res_city_corregimiento"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CityL10nPa" ADD CONSTRAINT "CityL10nPa_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

