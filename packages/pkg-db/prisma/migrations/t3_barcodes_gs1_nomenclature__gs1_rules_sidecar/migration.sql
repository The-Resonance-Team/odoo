-- Slice S3, addon `barcodes_gs1_nomenclature`: gs1 rules sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S3".

-- CreateTable
CREATE TABLE "BarcodeNomenclatureGs1" (
    "barcode_nomenclature_id" BIGINT NOT NULL,
    "gs1_separator_fnc_1" TEXT,
    "is_gs1_nomenclature" BOOLEAN,

    CONSTRAINT "BarcodeNomenclatureGs1_pkey" PRIMARY KEY ("barcode_nomenclature_id")
);


-- CreateTable
CREATE TABLE "BarcodeRuleGs1" (
    "barcode_rule_id" BIGINT NOT NULL,
    "associated_uom_id" BIGINT,
    "gs1_content_type" TEXT,
    "gs1_decimal_usage" BOOLEAN,

    CONSTRAINT "BarcodeRuleGs1_pkey" PRIMARY KEY ("barcode_rule_id")
);


-- CreateIndex
CREATE INDEX "BarcodeRuleGs1_associated_uom_id_idx" ON "BarcodeRuleGs1"("associated_uom_id");


-- AddForeignKey
ALTER TABLE "BarcodeNomenclatureGs1" ADD CONSTRAINT "BarcodeNomenclatureGs1_barcode_nomenclature_id_fkey" FOREIGN KEY ("barcode_nomenclature_id") REFERENCES "BarcodeNomenclature"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BarcodeRuleGs1" ADD CONSTRAINT "BarcodeRuleGs1_barcode_rule_id_fkey" FOREIGN KEY ("barcode_rule_id") REFERENCES "BarcodeRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BarcodeRuleGs1" ADD CONSTRAINT "BarcodeRuleGs1_associated_uom_id_fkey" FOREIGN KEY ("associated_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "BarcodeRuleGs1" ADD CONSTRAINT "BarcodeRuleGs1_gs1_content_type_check" CHECK (gs1_content_type IS NULL OR gs1_content_type IN ('date', 'measure', 'identifier', 'alpha'));
