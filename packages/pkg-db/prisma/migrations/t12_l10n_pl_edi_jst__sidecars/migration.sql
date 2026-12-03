-- Slice S22, addon `l10n_pl_edi_jst`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PartnerL10nPlEdiJst" (
    "partner_id" BIGINT NOT NULL,
    "l10n_pl_parent_lgu" BIGINT,

    CONSTRAINT "PartnerL10nPlEdiJst_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "PartnerL10nPlEdiJst_l10n_pl_parent_lgu_idx" ON "PartnerL10nPlEdiJst"("l10n_pl_parent_lgu");


-- AddForeignKey
ALTER TABLE "PartnerL10nPlEdiJst" ADD CONSTRAINT "PartnerL10nPlEdiJst_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nPlEdiJst" ADD CONSTRAINT "PartnerL10nPlEdiJst_l10n_pl_parent_lgu_fkey" FOREIGN KEY ("l10n_pl_parent_lgu") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

