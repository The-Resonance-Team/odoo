-- Slice S1, addon `base_address_extended`: cities, partner street parts and country city enforcement.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "City" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "country_id" BIGINT NOT NULL,
    "region_id" BIGINT,
    "zipcode" TEXT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerAddressDetail" (
    "partner_id" BIGINT NOT NULL,
    "city_id" BIGINT,
    "street_name" TEXT,
    "street_number" TEXT,
    "street_number_2" TEXT,

    CONSTRAINT "PartnerAddressDetail_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "CountryAddressSetting" (
    "country_id" BIGINT NOT NULL,
    "enforce_cities" BOOLEAN,

    CONSTRAINT "CountryAddressSetting_pkey" PRIMARY KEY ("country_id")
);


-- CreateIndex
CREATE INDEX "City_country_id_idx" ON "City"("country_id");


-- CreateIndex
CREATE INDEX "PartnerAddressDetail_city_id_idx" ON "PartnerAddressDetail"("city_id");


-- AddForeignKey
ALTER TABLE "City" ADD CONSTRAINT "City_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "City" ADD CONSTRAINT "City_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerAddressDetail" ADD CONSTRAINT "PartnerAddressDetail_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerAddressDetail" ADD CONSTRAINT "PartnerAddressDetail_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CountryAddressSetting" ADD CONSTRAINT "CountryAddressSetting_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "City" ADD CONSTRAINT "City_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
