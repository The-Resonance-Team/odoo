-- Slice S1, addon `base_geolocalize`: geocoding providers and partner geolocation sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "GeoProvider" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "tech_name" TEXT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GeoProvider_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PartnerGeolocation" (
    "partner_id" BIGINT NOT NULL,
    "date_localization" DATE,
    "should_be_geolocalized" BOOLEAN,

    CONSTRAINT "PartnerGeolocation_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerGeolocation" ADD CONSTRAINT "PartnerGeolocation_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

