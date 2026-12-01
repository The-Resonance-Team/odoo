-- Slice S22, addon `l10n_es_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "PosOrderL10nEsPos" (
    "pos_order_id" BIGINT NOT NULL,
    "is_l10n_es_simplified_invoice" BOOLEAN,

    CONSTRAINT "PosOrderL10nEsPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosConfigL10nEsPos" (
    "pos_config_id" BIGINT NOT NULL,
    "l10n_es_simplified_invoice_journal_id" BIGINT,

    CONSTRAINT "PosConfigL10nEsPos_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateIndex
CREATE INDEX "PosConfigL10nEsPos_l10n_es_simplified_invoice_journal_id_idx" ON "PosConfigL10nEsPos"("l10n_es_simplified_invoice_journal_id");


-- AddForeignKey
ALTER TABLE "PosOrderL10nEsPos" ADD CONSTRAINT "PosOrderL10nEsPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigL10nEsPos" ADD CONSTRAINT "PosConfigL10nEsPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigL10nEsPos" ADD CONSTRAINT "PosConfigL10nEsPos_l10n_es_simplified_invoice_journal_id_fkey" FOREIGN KEY ("l10n_es_simplified_invoice_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

