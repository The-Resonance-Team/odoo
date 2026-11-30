-- Slice S10, addon `l10n_ca`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "PartnerL10nCa" (
    "partner_id" BIGINT NOT NULL,
    "l10n_ca_pst" TEXT,

    CONSTRAINT "PartnerL10nCa_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nCa" ADD CONSTRAINT "PartnerL10nCa_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

