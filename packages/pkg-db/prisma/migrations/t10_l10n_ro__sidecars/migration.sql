-- Slice S22, addon `l10n_ro`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PartnerL10nRo" (
    "partner_id" BIGINT NOT NULL,
    "nrc" TEXT,

    CONSTRAINT "PartnerL10nRo_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nRo" ADD CONSTRAINT "PartnerL10nRo_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

