-- Slice S22, addon `l10n_es_stock`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_es_deca_picking_attachment_rel" (
    "picking_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "l10n_es_deca_picking_attachment_rel_pkey" PRIMARY KEY ("picking_id","attachment_id")
);


-- CreateIndex
CREATE INDEX "l10n_es_deca_picking_attachment_rel_attachment_id_picking_i_idx" ON "l10n_es_deca_picking_attachment_rel"("attachment_id", "picking_id");


-- AddForeignKey
ALTER TABLE "l10n_es_deca_picking_attachment_rel" ADD CONSTRAINT "l10n_es_deca_picking_attachment_rel_picking_id_fkey" FOREIGN KEY ("picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_deca_picking_attachment_rel" ADD CONSTRAINT "l10n_es_deca_picking_attachment_rel_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

