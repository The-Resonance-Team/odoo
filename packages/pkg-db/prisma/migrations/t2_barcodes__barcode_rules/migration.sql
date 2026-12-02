-- Slice S3, addon `barcodes`: barcode rules.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S3".

-- CreateTable
CREATE TABLE "BarcodeNomenclature" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "upc_ean_conv" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "BarcodeNomenclature_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "BarcodeRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "alias" TEXT NOT NULL,
    "barcode_nomenclature_id" BIGINT,
    "encoding" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "sequence" INTEGER,
    "type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "BarcodeRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyBarcodes" (
    "company_id" BIGINT NOT NULL,
    "nomenclature_id" BIGINT,

    CONSTRAINT "CompanyBarcodes_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "BarcodeRule_barcode_nomenclature_id_idx" ON "BarcodeRule"("barcode_nomenclature_id");


-- CreateIndex
CREATE INDEX "CompanyBarcodes_nomenclature_id_idx" ON "CompanyBarcodes"("nomenclature_id");


-- AddForeignKey
ALTER TABLE "BarcodeRule" ADD CONSTRAINT "BarcodeRule_barcode_nomenclature_id_fkey" FOREIGN KEY ("barcode_nomenclature_id") REFERENCES "BarcodeNomenclature"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyBarcodes" ADD CONSTRAINT "CompanyBarcodes_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyBarcodes" ADD CONSTRAINT "CompanyBarcodes_nomenclature_id_fkey" FOREIGN KEY ("nomenclature_id") REFERENCES "BarcodeNomenclature"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "BarcodeNomenclature" ADD CONSTRAINT "barcode_nomenclature_upc_ean_conv_check" CHECK (upc_ean_conv IN ('none', 'ean2upc', 'upc2ean', 'always'));
