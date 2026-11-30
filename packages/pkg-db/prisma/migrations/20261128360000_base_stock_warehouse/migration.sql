-- Source: odoo-old/addons/stock/models/{stock_warehouse,
-- stock_storage_category,stock_location}.py and a fresh isolated Odoo 20
-- `stock` profile on Docker PostgreSQL 17.12.
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- wh-ref-pg17.txt (43 installed addons, not stock-only). Additive only:
-- existing StockLocation rows gain two nullable FKs with SQL NULL, never
-- guessed legacy values. Named UNIQUE/CHECK constraints reuse source names.

BEGIN;
-- AlterTable
ALTER TABLE "StockLocation" ADD COLUMN     "storage_category_id" BIGINT,
ADD COLUMN     "warehouse_id" BIGINT;

-- CreateTable
CREATE TABLE "StockWarehouse" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "view_location_id" BIGINT NOT NULL,
    "lot_stock_id" BIGINT NOT NULL,
    "wh_input_stock_loc_id" BIGINT,
    "wh_qc_stock_loc_id" BIGINT,
    "wh_output_stock_loc_id" BIGINT,
    "wh_pack_stock_loc_id" BIGINT,
    "reception_steps" TEXT NOT NULL,
    "delivery_steps" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockWarehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockStorageCategory" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "allow_new_product" TEXT NOT NULL,
    "max_weight" DECIMAL,
    "company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockStorageCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_warehouse__view_location_id_index" ON "StockWarehouse"("view_location_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_warehouse_warehouse_name_uniq" ON "StockWarehouse"("name", "company_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_warehouse_warehouse_code_uniq" ON "StockWarehouse"("code", "company_id");

-- CreateIndex
CREATE INDEX "stock_location__storage_category_id_index" ON "StockLocation"("storage_category_id") WHERE (storage_category_id IS NOT NULL);

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_storage_category_id_fkey" FOREIGN KEY ("storage_category_id") REFERENCES "StockStorageCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_view_location_id_fkey" FOREIGN KEY ("view_location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_lot_stock_id_fkey" FOREIGN KEY ("lot_stock_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_wh_input_stock_loc_id_fkey" FOREIGN KEY ("wh_input_stock_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_wh_qc_stock_loc_id_fkey" FOREIGN KEY ("wh_qc_stock_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_wh_output_stock_loc_id_fkey" FOREIGN KEY ("wh_output_stock_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_wh_pack_stock_loc_id_fkey" FOREIGN KEY ("wh_pack_stock_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockStorageCategory" ADD CONSTRAINT "StockStorageCategory_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- Source SQL constraints, built from the compatible generated indexes.
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "stock_warehouse_warehouse_name_uniq"
  UNIQUE USING INDEX "stock_warehouse_warehouse_name_uniq";
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "stock_warehouse_warehouse_code_uniq"
  UNIQUE USING INDEX "stock_warehouse_warehouse_code_uniq";
ALTER TABLE "StockStorageCategory" ADD CONSTRAINT "stock_storage_category_positive_max_weight"
  CHECK ("max_weight" >= 0);

COMMIT;
