-- Source: odoo-old/addons/stock/models/{stock_package,stock_package_type,
-- stock_quant}.py and a fresh isolated Odoo 20 `stock` profile on Docker
-- PostgreSQL 17.12 (43 installed addons, not stock-only).
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- quant-ref-pg17.txt. Additive only; no prior row changes. Quant numerics
-- are unbounded DECIMAL like source numeric, and no unique quant key or
-- nonnegative CHECK is added: Odoo permits duplicates and negatives.

BEGIN;
-- CreateTable
CREATE TABLE "StockPackageType" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "sequence_id" BIGINT,
    "barcode" TEXT,
    "package_use" TEXT NOT NULL,
    "height" DOUBLE PRECISION,
    "width" DOUBLE PRECISION,
    "packaging_length" DOUBLE PRECISION,
    "base_weight" DOUBLE PRECISION,
    "max_weight" DOUBLE PRECISION,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockPackageType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockPackage" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "complete_name" TEXT,
    "parent_path" TEXT,
    "pack_date" DATE,
    "shipping_weight" DOUBLE PRECISION,
    "package_type_id" BIGINT,
    "location_id" BIGINT,
    "company_id" BIGINT,
    "parent_package_id" BIGINT,
    "package_dest_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockQuant" (
    "id" BIGSERIAL NOT NULL,
    "product_id" BIGINT NOT NULL,
    "location_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "lot_id" BIGINT,
    "package_id" BIGINT,
    "owner_id" BIGINT,
    "user_id" BIGINT,
    "quantity" DECIMAL,
    "reserved_quantity" DECIMAL NOT NULL,
    "inventory_quantity" DECIMAL,
    "inventory_diff_quantity" DECIMAL,
    "inventory_quantity_set" BOOLEAN,
    "in_date" TIMESTAMP(6) NOT NULL,
    "inventory_date" DATE,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockQuant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_package_type__company_id_index" ON "StockPackageType"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_package_type_barcode_uniq" ON "StockPackageType"("barcode");

-- CreateIndex
CREATE INDEX "stock_package__company_id_index" ON "StockPackage"("company_id");

-- CreateIndex
CREATE INDEX "stock_package__location_id_index" ON "StockPackage"("location_id");

-- CreateIndex
CREATE INDEX "stock_package__package_dest_id_index" ON "StockPackage"("package_dest_id") WHERE (package_dest_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_package__package_type_id_index" ON "StockPackage"("package_type_id");

-- CreateIndex
CREATE INDEX "stock_package__parent_package_id_index" ON "StockPackage"("parent_package_id") WHERE (parent_package_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_package__parent_path_index" ON "StockPackage"("parent_path");

-- CreateIndex
CREATE INDEX "stock_quant__company_id_index" ON "StockQuant"("company_id") WHERE (company_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_quant__location_id_index" ON "StockQuant"("location_id");

-- CreateIndex
CREATE INDEX "stock_quant__lot_id_index" ON "StockQuant"("lot_id");

-- CreateIndex
CREATE INDEX "stock_quant__owner_id_index" ON "StockQuant"("owner_id") WHERE (owner_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "stock_quant__package_id_index" ON "StockQuant"("package_id");

-- CreateIndex
CREATE INDEX "stock_quant__product_id_index" ON "StockQuant"("product_id");

-- AddForeignKey
ALTER TABLE "StockPackageType" ADD CONSTRAINT "StockPackageType_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackageType" ADD CONSTRAINT "StockPackageType_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackage" ADD CONSTRAINT "StockPackage_package_type_id_fkey" FOREIGN KEY ("package_type_id") REFERENCES "StockPackageType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackage" ADD CONSTRAINT "StockPackage_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackage" ADD CONSTRAINT "StockPackage_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackage" ADD CONSTRAINT "StockPackage_parent_package_id_fkey" FOREIGN KEY ("parent_package_id") REFERENCES "StockPackage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockPackage" ADD CONSTRAINT "StockPackage_package_dest_id_fkey" FOREIGN KEY ("package_dest_id") REFERENCES "StockPackage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "StockLot"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "StockPackage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockQuant" ADD CONSTRAINT "StockQuant_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- Source SQL constraints, built from the compatible generated index.
ALTER TABLE "StockPackageType" ADD CONSTRAINT "stock_package_type_barcode_uniq"
  UNIQUE USING INDEX "stock_package_type_barcode_uniq";
ALTER TABLE "StockPackageType" ADD CONSTRAINT "stock_package_type_positive_height"
  CHECK ("height" >= 0.0::double precision);
ALTER TABLE "StockPackageType" ADD CONSTRAINT "stock_package_type_positive_width"
  CHECK ("width" >= 0.0::double precision);
ALTER TABLE "StockPackageType" ADD CONSTRAINT "stock_package_type_positive_length"
  CHECK ("packaging_length" >= 0.0::double precision);
ALTER TABLE "StockPackageType" ADD CONSTRAINT "stock_package_type_positive_max_weight"
  CHECK ("max_weight" >= 0.0::double precision);

COMMIT;
