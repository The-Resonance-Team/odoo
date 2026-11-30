-- Slice S10, addon `l10n_us`: county.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nUsResCounty" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "state_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nUsResCounty_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountL10nUs" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "l10n_us_bank_account_type" TEXT NOT NULL,

    CONSTRAINT "PartnerBankAccountL10nUs_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- CreateTable
CREATE TABLE "CityL10nUs" (
    "city_id" BIGINT NOT NULL,
    "l10n_us_county_id" BIGINT,

    CONSTRAINT "CityL10nUs_pkey" PRIMARY KEY ("city_id")
);


-- CreateIndex
CREATE INDEX "L10nUsResCounty_state_id_idx" ON "L10nUsResCounty"("state_id");


-- CreateIndex
CREATE INDEX "CityL10nUs_l10n_us_county_id_idx" ON "CityL10nUs"("l10n_us_county_id");


-- AddForeignKey
ALTER TABLE "L10nUsResCounty" ADD CONSTRAINT "L10nUsResCounty_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nUs" ADD CONSTRAINT "PartnerBankAccountL10nUs_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CityL10nUs" ADD CONSTRAINT "CityL10nUs_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CityL10nUs" ADD CONSTRAINT "CityL10nUs_l10n_us_county_id_fkey" FOREIGN KEY ("l10n_us_county_id") REFERENCES "L10nUsResCounty"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PartnerBankAccountL10nUs" ADD CONSTRAINT "PartnerBankAccountL10nUs_l10n_us_bank_account_type_check" CHECK ("l10n_us_bank_account_type" IS NULL OR "l10n_us_bank_account_type" IN ('checking', 'savings'));
