-- Slice S24, addon `l10n_in_ewaybill_irn`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "L10nInEwaybillL10nInEwaybillIrn" (
    "l10n_in_ewaybill_id" BIGINT NOT NULL,
    "is_sent_through_irn" BOOLEAN,

    CONSTRAINT "L10nInEwaybillL10nInEwaybillIrn_pkey" PRIMARY KEY ("l10n_in_ewaybill_id")
);


-- AddForeignKey
ALTER TABLE "L10nInEwaybillL10nInEwaybillIrn" ADD CONSTRAINT "L10nInEwaybillL10nInEwaybillIrn_l10n_in_ewaybill_id_fkey" FOREIGN KEY ("l10n_in_ewaybill_id") REFERENCES "l10n_in_ewaybill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

