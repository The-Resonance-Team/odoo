-- Slice S24, addon `l10n_my_ubl_pint`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PartnerL10nMyUblPint" (
    "partner_id" BIGINT NOT NULL,
    "sst_registration_number" TEXT,
    "ttx_registration_number" TEXT,

    CONSTRAINT "PartnerL10nMyUblPint_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nMyUblPint" ADD CONSTRAINT "PartnerL10nMyUblPint_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

