-- Slice S10, addon `l10n_fr`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nFr" (
    "company_id" BIGINT NOT NULL,
    "ape" TEXT,
    "l10n_fr_closing_sequence_id" BIGINT,

    CONSTRAINT "CompanyL10nFr_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nFr_l10n_fr_closing_sequence_id_idx" ON "CompanyL10nFr"("l10n_fr_closing_sequence_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nFr" ADD CONSTRAINT "CompanyL10nFr_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFr" ADD CONSTRAINT "CompanyL10nFr_l10n_fr_closing_sequence_id_fkey" FOREIGN KEY ("l10n_fr_closing_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

