-- Source: odoo-old/addons/stock/models/{stock_location,stock_lot}.py and a
-- fresh isolated Odoo 20 `stock` profile on Docker PostgreSQL 17.12.
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- stock-ref-pg17.txt (42 installed addons, not stock-only). Additive only.
-- Named UNIQUE and CHECK constraints reuse source semantics. No trigram
-- index is created: the captured profile has only plpgsql and no btree
-- trigram index on stock_lot.name, so no extension permission is changed.

BEGIN;
-- CreateTable
CREATE TABLE "StockLocation" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "complete_name" TEXT,
    "active" BOOLEAN,
    "usage" TEXT NOT NULL,
    "location_id" BIGINT,
    "parent_path" TEXT,
    "company_id" BIGINT,
    "barcode" TEXT,
    "cyclic_inventory_frequency" INTEGER,
    "last_inventory_date" DATE,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "ref" TEXT,
    "product_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "location_id" BIGINT,
    "note" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLotPartner" (
    "stock_lot_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "StockLotPartner_pkey" PRIMARY KEY ("stock_lot_id","res_partner_id")
);

-- CreateIndex
CREATE INDEX "stock_location__company_id_index" ON "StockLocation"("company_id");

-- CreateIndex
CREATE INDEX "stock_location__location_id_index" ON "StockLocation"("location_id");

-- CreateIndex
CREATE INDEX "stock_location__parent_path_index" ON "StockLocation"("parent_path");

-- CreateIndex
CREATE INDEX "stock_location__usage_index" ON "StockLocation"("usage");

-- CreateIndex
CREATE INDEX "stock_location_parent_path_id_idx" ON "StockLocation"("parent_path", "id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_location_barcode_company_uniq" ON "StockLocation"("barcode", "company_id");

-- CreateIndex
CREATE INDEX "stock_lot__company_id_index" ON "StockLot"("company_id");

-- CreateIndex
CREATE INDEX "stock_lot__product_id_index" ON "StockLot"("product_id");

-- CreateIndex
CREATE INDEX "res_partner_stock_lot_rel_res_partner_id_stock_lot_id_idx" ON "StockLotPartner"("res_partner_id", "stock_lot_id");

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLotPartner" ADD CONSTRAINT "StockLotPartner_stock_lot_id_fkey" FOREIGN KEY ("stock_lot_id") REFERENCES "StockLot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "StockLotPartner" ADD CONSTRAINT "StockLotPartner_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Source SQL constraints (not inferred from ORM defaults or Python validation).
ALTER TABLE "StockLocation" ADD CONSTRAINT "stock_location_barcode_company_uniq"
  UNIQUE USING INDEX "stock_location_barcode_company_uniq";
ALTER TABLE "StockLocation" ADD CONSTRAINT "stock_location_inventory_freq_nonneg"
  CHECK ("cyclic_inventory_frequency" >= 0);

COMMIT;
