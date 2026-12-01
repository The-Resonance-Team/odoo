-- Slice S23, addon `l10n_co`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "PartnerL10nCo" (
    "partner_id" BIGINT NOT NULL,
    "l10n_co_dian_id_code" TEXT,
    "l10n_co_dian_id_value" TEXT,

    CONSTRAINT "PartnerL10nCo_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nCo" ADD CONSTRAINT "PartnerL10nCo_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

