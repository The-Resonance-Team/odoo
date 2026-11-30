-- Slice S5, addon `purchase`: purchasing.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "acknowledged" BOOLEAN,
    "amount_tax" DECIMAL,
    "amount_total" DECIMAL,
    "amount_total_cc" DECIMAL,
    "amount_untaxed" DECIMAL,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "currency_rate" DECIMAL,
    "date_approve" TIMESTAMPTZ(6),
    "date_calendar_start" TIMESTAMPTZ(6),
    "date_order" TIMESTAMPTZ(6) NOT NULL,
    "date_planned" TIMESTAMPTZ(6),
    "dest_address_id" BIGINT,
    "document_tax_mode" TEXT NOT NULL,
    "incoterm_id" BIGINT,
    "incoterm_location" TEXT,
    "invoice_count" INTEGER,
    "invoice_status" TEXT,
    "locked" BOOLEAN,
    "name" TEXT NOT NULL,
    "note" TEXT,
    "origin" TEXT,
    "partner_id" BIGINT NOT NULL,
    "partner_ref" TEXT,
    "payment_term_id" BIGINT,
    "priority" TEXT,
    "receipt_reminder_email" BOOLEAN,
    "receipt_status" TEXT,
    "reminder_date_before_receipt" INTEGER,
    "state" TEXT,
    "user_id" BIGINT,
    "access_token" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "date_planned" TIMESTAMPTZ(6),
    "discount" DECIMAL,
    "display_type" TEXT,
    "is_downpayment" BOOLEAN,
    "name" TEXT,
    "non_deductible_tax" DOUBLE PRECISION,
    "order_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "price_subtotal" DECIMAL,
    "price_tax" DOUBLE PRECISION,
    "price_total" DECIMAL,
    "price_unit" DECIMAL NOT NULL,
    "price_unit_product_uom" DECIMAL,
    "product_id" BIGINT,
    "product_qty" DECIMAL NOT NULL,
    "product_uom_qty" DOUBLE PRECISION,
    "qty_invoiced" DECIMAL,
    "qty_received" DECIMAL,
    "qty_received_manual" DECIMAL,
    "qty_received_method" TEXT,
    "qty_to_invoice" DECIMAL,
    "qty_to_invoice_raw" DECIMAL,
    "sequence" INTEGER,
    "technical_price_unit" DOUBLE PRECISION,
    "uom_id" BIGINT,
    "analytic_distribution" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PurchaseOrderLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMovePurchaseOrder" (
    "purchase_order_id" BIGINT NOT NULL,
    "account_move_id" BIGINT NOT NULL,

    CONSTRAINT "AccountMovePurchaseOrder_pkey" PRIMARY KEY ("purchase_order_id","account_move_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateAttributeValuePurchaseOrderLine" (
    "purchase_order_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "ProductTemplateAttributeValuePurchaseOrderLine_pkey" PRIMARY KEY ("purchase_order_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "PurchaseOrderLineAccrualMove" (
    "order_line_id" BIGINT NOT NULL,
    "move_id" BIGINT NOT NULL,

    CONSTRAINT "PurchaseOrderLineAccrualMove_pkey" PRIMARY KEY ("order_line_id","move_id")
);


-- CreateTable
CREATE TABLE "ProductCategoryPurchase" (
    "product_category_id" BIGINT NOT NULL,
    "property_account_billed_not_received_id" JSONB,
    "property_account_bills_to_receive_id" JSONB,

    CONSTRAINT "ProductCategoryPurchase_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateTable
CREATE TABLE "ProductTemplatePurchase" (
    "product_template_id" BIGINT NOT NULL,
    "purchase_line_warn_msg" TEXT,
    "purchase_method" TEXT,

    CONSTRAINT "ProductTemplatePurchase_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyPurchase" (
    "company_id" BIGINT NOT NULL,
    "po_double_validation" TEXT,
    "po_double_validation_amount" DECIMAL,
    "po_lock" TEXT,

    CONSTRAINT "CompanyPurchase_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerPurchase" (
    "partner_id" BIGINT NOT NULL,
    "buyer_id" BIGINT,
    "property_purchase_currency_id" JSONB,
    "purchase_incoterm_id" BIGINT,
    "purchase_incoterm_location" TEXT,
    "purchase_warn_msg" TEXT,
    "receipt_reminder_email" JSONB,
    "reminder_date_before_receipt" JSONB,

    CONSTRAINT "PartnerPurchase_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLinePurchase" (
    "account_move_line_id" BIGINT NOT NULL,
    "is_downpayment" BOOLEAN,
    "purchase_line_id" BIGINT,

    CONSTRAINT "AccountMoveLinePurchase_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateIndex
CREATE INDEX "PurchaseOrder_company_id_idx" ON "PurchaseOrder"("company_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_currency_id_idx" ON "PurchaseOrder"("currency_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_date_approve_idx" ON "PurchaseOrder"("date_approve");


-- CreateIndex
CREATE INDEX "PurchaseOrder_date_order_idx" ON "PurchaseOrder"("date_order");


-- CreateIndex
CREATE INDEX "PurchaseOrder_date_planned_idx" ON "PurchaseOrder"("date_planned");


-- CreateIndex
CREATE INDEX "PurchaseOrder_dest_address_id_idx" ON "PurchaseOrder"("dest_address_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_incoterm_id_idx" ON "PurchaseOrder"("incoterm_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_partner_id_idx" ON "PurchaseOrder"("partner_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_payment_term_id_idx" ON "PurchaseOrder"("payment_term_id");


-- CreateIndex
CREATE INDEX "PurchaseOrder_priority_idx" ON "PurchaseOrder"("priority");


-- CreateIndex
CREATE INDEX "PurchaseOrder_state_idx" ON "PurchaseOrder"("state");


-- CreateIndex
CREATE INDEX "PurchaseOrder_user_id_idx" ON "PurchaseOrder"("user_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_company_id_idx" ON "PurchaseOrderLine"("company_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_date_planned_idx" ON "PurchaseOrderLine"("date_planned");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_order_id_idx" ON "PurchaseOrderLine"("order_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_partner_id_idx" ON "PurchaseOrderLine"("partner_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_product_id_idx" ON "PurchaseOrderLine"("product_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLine_uom_id_idx" ON "PurchaseOrderLine"("uom_id");


-- CreateIndex
CREATE INDEX "AccountMovePurchaseOrder_account_move_id_purchase_order_id_idx" ON "AccountMovePurchaseOrder"("account_move_id", "purchase_order_id");


-- CreateIndex
CREATE INDEX "ProductTemplateAttributeValuePurchaseOrderLine_product_temp_idx" ON "ProductTemplateAttributeValuePurchaseOrderLine"("product_template_attribute_value_id", "purchase_order_line_id");


-- CreateIndex
CREATE INDEX "PurchaseOrderLineAccrualMove_move_id_order_line_id_idx" ON "PurchaseOrderLineAccrualMove"("move_id", "order_line_id");


-- CreateIndex
CREATE INDEX "PartnerPurchase_buyer_id_idx" ON "PartnerPurchase"("buyer_id");


-- CreateIndex
CREATE INDEX "PartnerPurchase_purchase_incoterm_id_idx" ON "PartnerPurchase"("purchase_incoterm_id");


-- CreateIndex
CREATE INDEX "AccountMoveLinePurchase_purchase_line_id_idx" ON "AccountMoveLinePurchase"("purchase_line_id");


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_dest_address_id_fkey" FOREIGN KEY ("dest_address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_incoterm_id_fkey" FOREIGN KEY ("incoterm_id") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "AccountPaymentTerm"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePurchaseOrder" ADD CONSTRAINT "AccountMovePurchaseOrder_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMovePurchaseOrder" ADD CONSTRAINT "AccountMovePurchaseOrder_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValuePurchaseOrderLine" ADD CONSTRAINT "ProductTemplateAttributeValuePurchaseOrderLine_purchase_or_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateAttributeValuePurchaseOrderLine" ADD CONSTRAINT "ProductTemplateAttributeValuePurchaseOrderLine_product_tem_fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLineAccrualMove" ADD CONSTRAINT "PurchaseOrderLineAccrualMove_order_line_id_fkey" FOREIGN KEY ("order_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PurchaseOrderLineAccrualMove" ADD CONSTRAINT "PurchaseOrderLineAccrualMove_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryPurchase" ADD CONSTRAINT "ProductCategoryPurchase_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplatePurchase" ADD CONSTRAINT "ProductTemplatePurchase_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyPurchase" ADD CONSTRAINT "CompanyPurchase_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPurchase" ADD CONSTRAINT "PartnerPurchase_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPurchase" ADD CONSTRAINT "PartnerPurchase_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerPurchase" ADD CONSTRAINT "PartnerPurchase_purchase_incoterm_id_fkey" FOREIGN KEY ("purchase_incoterm_id") REFERENCES "AccountIncoterms"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLinePurchase" ADD CONSTRAINT "AccountMoveLinePurchase_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLinePurchase" ADD CONSTRAINT "AccountMoveLinePurchase_purchase_line_id_fkey" FOREIGN KEY ("purchase_line_id") REFERENCES "PurchaseOrderLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_document_tax_mode_check" CHECK ("document_tax_mode" IS NULL OR "document_tax_mode" IN ('tax_excluded', 'tax_included'));
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_invoice_status_check" CHECK ("invoice_status" IS NULL OR "invoice_status" IN ('no', 'to invoice', 'invoiced'));
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_priority_check" CHECK ("priority" IS NULL OR "priority" IN ('0', '1'));
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_receipt_status_check" CHECK ("receipt_status" IS NULL OR "receipt_status" IN ('pending', 'partial', 'full'));
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'sent', 'to approve', 'purchase', 'cancel'));
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_display_type_check" CHECK ("display_type" IS NULL OR "display_type" IN ('line_section', 'line_subsection', 'line_note'));
ALTER TABLE "ProductTemplatePurchase" ADD CONSTRAINT "ProductTemplatePurchase_purchase_method_check" CHECK ("purchase_method" IS NULL OR "purchase_method" IN ('purchase', 'receive'));
ALTER TABLE "CompanyPurchase" ADD CONSTRAINT "CompanyPurchase_po_double_validation_check" CHECK ("po_double_validation" IS NULL OR "po_double_validation" IN ('one_step', 'two_step'));
ALTER TABLE "CompanyPurchase" ADD CONSTRAINT "CompanyPurchase_po_lock_check" CHECK ("po_lock" IS NULL OR "po_lock" IN ('edit', 'lock'));
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "purchase_order_line__accountable_required_fields" CHECK (display_type IS NOT NULL OR is_downpayment OR (product_id IS NOT NULL AND uom_id IS NOT NULL AND date_planned IS NOT NULL));
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "purchase_order_line__non_accountable_null_fields" CHECK (display_type IS NULL OR (product_id IS NULL AND price_unit = 0 AND product_uom_qty = 0 AND uom_id IS NULL AND date_planned IS NULL));
