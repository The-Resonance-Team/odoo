-- Slice S7, addon `hr_address_extended`: address sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrVersionHrAddressExtended" (
    "hr_version_id" BIGINT NOT NULL,
    "private_city_id" BIGINT,

    CONSTRAINT "HrVersionHrAddressExtended_pkey" PRIMARY KEY ("hr_version_id")
);


-- CreateIndex
CREATE INDEX "HrVersionHrAddressExtended_private_city_id_idx" ON "HrVersionHrAddressExtended"("private_city_id");


-- AddForeignKey
ALTER TABLE "HrVersionHrAddressExtended" ADD CONSTRAINT "HrVersionHrAddressExtended_hr_version_id_fkey" FOREIGN KEY ("hr_version_id") REFERENCES "HrVersion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrVersionHrAddressExtended" ADD CONSTRAINT "HrVersionHrAddressExtended_private_city_id_fkey" FOREIGN KEY ("private_city_id") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

