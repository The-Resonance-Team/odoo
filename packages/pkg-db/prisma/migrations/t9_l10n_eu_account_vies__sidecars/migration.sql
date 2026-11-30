-- Slice S10, addon `l10n_eu_account_vies`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "PartnerL10nEuAccountVies" (
    "partner_id" BIGINT NOT NULL,
    "vies_valid" BOOLEAN,

    CONSTRAINT "PartnerL10nEuAccountVies_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nEuAccountVies" ADD CONSTRAINT "PartnerL10nEuAccountVies_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

