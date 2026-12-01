-- Slice S14, addon `purchase_requisition`: requisitions.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "purchase_requisition" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "date_end" DATE,
    "date_start" DATE,
    "description" TEXT,
    "name" TEXT NOT NULL,
    "reference" TEXT,
    "requisition_type" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "user_id" BIGINT,
    "vendor_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "purchase_requisition_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "purchase_requisition_line" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "display_type" TEXT,
    "name" TEXT,
    "price_subtotal" DECIMAL,
    "price_unit" DECIMAL,
    "product_description_variants" TEXT,
    "product_id" BIGINT,
    "product_qty" DECIMAL,
    "requisition_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "uom_id" BIGINT,
    "analytic_distribution" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "purchase_requisition_line_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderPurchaseRequisition" (
    "purchase_order_id" BIGINT NOT NULL,
    "requisition_id" BIGINT,

    CONSTRAINT "PurchaseOrderPurchaseRequisition_pkey" PRIMARY KEY ("purchase_order_id")
);


-- CreateTable
CREATE TABLE "ProductSupplierInfoPurchaseRequisition" (
    "product_supplier_info_id" BIGINT NOT NULL,
    "purchase_requisition_line_id" BIGINT,

    CONSTRAINT "ProductSupplierInfoPurchaseRequisition_pkey" PRIMARY KEY ("product_supplier_info_id")
);


-- CreateIndex
CREATE INDEX "purchase_requisition_company_id_idx" ON "purchase_requisition"("company_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_currency_id_idx" ON "purchase_requisition"("currency_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_user_id_idx" ON "purchase_requisition"("user_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_vendor_id_idx" ON "purchase_requisition"("vendor_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_line_company_id_idx" ON "purchase_requisition_line"("company_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_line_product_id_idx" ON "purchase_requisition_line"("product_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_line_requisition_id_idx" ON "purchase_requisition_line"("requisition_id");


-- CreateIndex
CREATE INDEX "purchase_requisition_line_uom_id_idx" ON "purchase_requisition_line"("uom_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderPurchaseRequisition_requisition_id_idx" ON "PurchaseOrderPurchaseRequisition"("requisition_id");


-- CreateIndex
CREATE INDEX "ProductSupplierInfoPurchaseRequisition_purchase_requisition_idx" ON "ProductSupplierInfoPurchaseRequisition"("purchase_requisition_line_id");


-- AddForeignKey
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition_line" ADD CONSTRAINT "purchase_requisition_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition_line" ADD CONSTRAINT "purchase_requisition_line_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition_line" ADD CONSTRAINT "purchase_requisition_line_requisition_id_fkey" FOREIGN KEY ("requisition_id") REFERENCES "purchase_requisition"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "purchase_requisition_line" ADD CONSTRAINT "purchase_requisition_line_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseRequisition" ADD CONSTRAINT "PurchaseOrderPurchaseRequisition_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderPurchaseRequisition" ADD CONSTRAINT "PurchaseOrderPurchaseRequisition_requisition_id_fkey" FOREIGN KEY ("requisition_id") REFERENCES "purchase_requisition"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductSupplierInfoPurchaseRequisition" ADD CONSTRAINT "ProductSupplierInfoPurchaseRequisition_product_supplier_in_fkey" FOREIGN KEY ("product_supplier_info_id") REFERENCES "ProductSupplierInfo"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductSupplierInfoPurchaseRequisition" ADD CONSTRAINT "ProductSupplierInfoPurchaseRequisition_purchase_requisitio_fkey" FOREIGN KEY ("purchase_requisition_line_id") REFERENCES "purchase_requisition_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_requisition_type_check" CHECK ("requisition_type" IS NULL OR "requisition_type" IN ('blanket_order', 'purchase_template'));
ALTER TABLE "purchase_requisition" ADD CONSTRAINT "purchase_requisition_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'confirmed', 'done', 'cancel'));
ALTER TABLE "purchase_requisition_line" ADD CONSTRAINT "purchase_requisition_line_display_type_check" CHECK ("display_type" IS NULL OR "display_type" IN ('line_section', 'line_subsection', 'line_note'));
