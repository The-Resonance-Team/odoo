-- Slice S24, addon `l10n_lk`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PartnerL10nLk" (
    "partner_id" BIGINT NOT NULL,
    "l10n_lk_vat_registered" BOOLEAN,

    CONSTRAINT "PartnerL10nLk_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nLk" ADD CONSTRAINT "PartnerL10nLk_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

