-- Slice S5, addon `stock`: inventory.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- AlterTable
ALTER TABLE "StockLocation" ADD COLUMN     "next_inventory_date" DATE,
ADD COLUMN     "removal_strategy_id" BIGINT,
ADD COLUMN     "replenish_location" BOOLEAN;


-- AlterTable
ALTER TABLE "StockLot" ADD COLUMN     "lot_properties" JSONB;


-- AlterTable
ALTER TABLE "StockMove" ADD COLUMN     "delay_alert_date" TIMESTAMPTZ(6),
ADD COLUMN     "description_picking_manual" TEXT,
ADD COLUMN     "forecasted_location_id" BIGINT,
ADD COLUMN     "inventory_name" TEXT,
ADD COLUMN     "next_serial" TEXT,
ADD COLUMN     "next_serial_count" INTEGER,
ADD COLUMN     "orderpoint_id" BIGINT,
ADD COLUMN     "packaging_uom_id" BIGINT,
ADD COLUMN     "packaging_uom_qty" DOUBLE PRECISION,
ADD COLUMN     "price_unit" DOUBLE PRECISION,
ADD COLUMN     "propagate_cancel" BOOLEAN,
ADD COLUMN     "reservation_date" DATE,
ADD COLUMN     "restrict_partner_id" BIGINT,
ADD COLUMN     "rule_id" BIGINT,
ADD COLUMN     "should_replenish_scrapped" BOOLEAN;


-- AlterTable
ALTER TABLE "StockMoveLine" ADD COLUMN     "package_history_id" BIGINT;


-- AlterTable
ALTER TABLE "StockPicking" ADD COLUMN     "batch_id" BIGINT,
ADD COLUMN     "has_deadline_issue" BOOLEAN,
ADD COLUMN     "picking_properties" JSONB;


-- AlterTable
ALTER TABLE "StockPickingType" ADD COLUMN     "auto_batch" BOOLEAN,
ADD COLUMN     "auto_print_delivery_slip" BOOLEAN,
ADD COLUMN     "auto_print_lot_labels" BOOLEAN,
ADD COLUMN     "auto_print_package_label" BOOLEAN,
ADD COLUMN     "auto_print_packages" BOOLEAN,
ADD COLUMN     "auto_print_product_labels" BOOLEAN,
ADD COLUMN     "auto_print_reception_report" BOOLEAN,
ADD COLUMN     "auto_print_reception_report_labels" BOOLEAN,
ADD COLUMN     "auto_print_return_slip" BOOLEAN,
ADD COLUMN     "auto_show_allocation_report" BOOLEAN,
ADD COLUMN     "batch_auto_confirm" BOOLEAN,
ADD COLUMN     "batch_group_by_dest_loc" BOOLEAN,
ADD COLUMN     "batch_group_by_destination" BOOLEAN,
ADD COLUMN     "batch_group_by_partner" BOOLEAN,
ADD COLUMN     "batch_group_by_src_loc" BOOLEAN,
ADD COLUMN     "batch_max_lines" INTEGER,
ADD COLUMN     "batch_max_pickings" INTEGER,
ADD COLUMN     "batch_properties_definition" JSONB,
ADD COLUMN     "lot_label_format" TEXT,
ADD COLUMN     "package_label_to_print" TEXT,
ADD COLUMN     "picking_properties_definition" JSONB,
ADD COLUMN     "print_label" BOOLEAN,
ADD COLUMN     "product_label_format" TEXT,
ADD COLUMN     "reservation_days_before" INTEGER,
ADD COLUMN     "reservation_days_before_priority" INTEGER,
ADD COLUMN     "set_package_type" BOOLEAN,
ADD COLUMN     "show_entire_packs" BOOLEAN,
ADD COLUMN     "use_create_lots" BOOLEAN,
ADD COLUMN     "use_existing_lots" BOOLEAN,
ADD COLUMN     "wave_date_granularity" TEXT,
ADD COLUMN     "wave_group_by_category" BOOLEAN,
ADD COLUMN     "wave_group_by_date" BOOLEAN,
ADD COLUMN     "wave_group_by_location" BOOLEAN,
ADD COLUMN     "wave_group_by_product" BOOLEAN;


-- AlterTable
ALTER TABLE "StockWarehouse" ADD COLUMN     "delivery_route_id" BIGINT,
ADD COLUMN     "in_type_id" BIGINT,
ADD COLUMN     "int_type_id" BIGINT,
ADD COLUMN     "mto_pull_id" BIGINT,
ADD COLUMN     "out_type_id" BIGINT,
ADD COLUMN     "pack_type_id" BIGINT,
ADD COLUMN     "pick_type_id" BIGINT,
ADD COLUMN     "qc_type_id" BIGINT,
ADD COLUMN     "reception_route_id" BIGINT,
ADD COLUMN     "store_type_id" BIGINT,
ADD COLUMN     "xdock_type_id" BIGINT;


-- CreateTable
CREATE TABLE "DigestDigestStock" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_stock_delivery_count" BOOLEAN,
    "kpi_stock_receipt_count" BOOLEAN,

    CONSTRAINT "DigestDigestStock_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "ProductCategoryStock" (
    "product_category_id" BIGINT NOT NULL,
    "packaging_reserve_method" TEXT,
    "removal_strategy_id" BIGINT,

    CONSTRAINT "ProductCategoryStock_pkey" PRIMARY KEY ("product_category_id")
);


-- CreateTable
CREATE TABLE "ProductVariantStock" (
    "product_variant_id" BIGINT NOT NULL,
    "lot_properties_definition" JSONB,

    CONSTRAINT "ProductVariantStock_pkey" PRIMARY KEY ("product_variant_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateStock" (
    "product_template_id" BIGINT NOT NULL,
    "description_picking" JSONB,
    "description_pickingin" JSONB,
    "description_pickingout" JSONB,
    "lot_sequence_id" BIGINT,
    "property_stock_inventory" JSONB,
    "property_stock_production" JSONB,
    "responsible_id" JSONB,
    "tracking" TEXT,

    CONSTRAINT "ProductTemplateStock_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "CompanyStock" (
    "company_id" BIGINT NOT NULL,
    "annual_inventory_day" INTEGER,
    "annual_inventory_month" TEXT,
    "horizon_days" INTEGER NOT NULL,
    "internal_transit_location_id" BIGINT,
    "picking_policy" TEXT NOT NULL,
    "stock_confirmation_type" TEXT,
    "stock_mail_confirmation_template_id" BIGINT,
    "stock_move_email_validation" BOOLEAN,
    "stock_text_confirmation" BOOLEAN,

    CONSTRAINT "CompanyStock_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerStock" (
    "partner_id" BIGINT NOT NULL,
    "picking_warn_msg" TEXT,
    "property_stock_customer" JSONB,
    "property_stock_supplier" JSONB,

    CONSTRAINT "PartnerStock_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureStock" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "package_type_id" BIGINT,

    CONSTRAINT "UnitOfMeasureStock_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "ProductRemoval" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "method" JSONB NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProductRemoval_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockPackageHistory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "location_dest_id" BIGINT,
    "location_id" BIGINT,
    "outermost_dest_id" BIGINT,
    "package_id" BIGINT NOT NULL,
    "package_name" TEXT NOT NULL,
    "parent_dest_id" BIGINT,
    "parent_dest_name" TEXT,
    "parent_orig_id" BIGINT,
    "parent_orig_name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockPackageHistory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockPickingBatch" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "description" TEXT,
    "is_wave" BOOLEAN,
    "name" TEXT NOT NULL,
    "picking_type_id" BIGINT,
    "priority" TEXT,
    "properties" JSONB,
    "scheduled_date" TIMESTAMPTZ(6),
    "state" TEXT NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockPickingBatch_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockPutawayRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "category_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "location_in_id" BIGINT NOT NULL,
    "location_out_id" BIGINT NOT NULL,
    "product_id" BIGINT,
    "sequence" INTEGER,
    "storage_category_id" BIGINT,
    "sublocation" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockPutawayRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockReference" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockReference_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockRoute" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "name" JSONB NOT NULL,
    "package_type_selectable" BOOLEAN,
    "product_categ_selectable" BOOLEAN,
    "product_selectable" BOOLEAN,
    "sequence" INTEGER,
    "supplied_wh_id" BIGINT,
    "supplier_wh_id" BIGINT,
    "warehouse_selectable" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockRoute_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action" TEXT NOT NULL,
    "active" BOOLEAN,
    "auto" TEXT NOT NULL,
    "company_id" BIGINT,
    "delay" INTEGER,
    "location_dest_from_rule" BOOLEAN,
    "location_dest_id" BIGINT NOT NULL,
    "location_src_id" BIGINT,
    "name" JSONB NOT NULL,
    "partner_address_id" BIGINT,
    "picking_type_id" BIGINT NOT NULL,
    "procure_method" TEXT NOT NULL,
    "propagate_cancel" BOOLEAN,
    "propagate_carrier" BOOLEAN,
    "push_domain" TEXT,
    "route_id" BIGINT NOT NULL,
    "route_sequence" INTEGER,
    "sequence" INTEGER,
    "warehouse_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockScrapReasonTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockScrapReasonTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockStorageCategoryCapacity" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "package_type_id" BIGINT,
    "product_id" BIGINT,
    "quantity" DOUBLE PRECISION NOT NULL,
    "storage_category_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockStorageCategoryCapacity_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "StockWarehouseOrderpoint" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "daily_demand" DECIMAL NOT NULL,
    "deadline_date" DATE,
    "location_id" BIGINT NOT NULL,
    "min_max_based_on" TEXT NOT NULL,
    "min_max_based_on_factor" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "product_max_qty" DECIMAL NOT NULL,
    "product_min_qty" DECIMAL NOT NULL,
    "qty_to_order_computed" DECIMAL,
    "qty_to_order_manual" DECIMAL,
    "replenishment_uom_id" BIGINT,
    "route_id" BIGINT,
    "snoozed_until" DATE,
    "trigger" TEXT NOT NULL,
    "warehouse_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "StockWarehouseOrderpoint_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PickingTypeFavoriteUser" (
    "picking_type_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "PickingTypeFavoriteUser_pkey" PRIMARY KEY ("picking_type_id","user_id")
);


-- CreateTable
CREATE TABLE "ProductCategoryStockPickingType" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "product_category_id" BIGINT NOT NULL,

    CONSTRAINT "ProductCategoryStockPickingType_pkey" PRIMARY KEY ("stock_picking_type_id","product_category_id")
);


-- CreateTable
CREATE TABLE "StockLocationStockPickingType" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "stock_location_id" BIGINT NOT NULL,

    CONSTRAINT "StockLocationStockPickingType_pkey" PRIMARY KEY ("stock_picking_type_id","stock_location_id")
);


-- CreateTable
CREATE TABLE "StockMoveStockScrapReasonTag" (
    "stock_move_id" BIGINT NOT NULL,
    "stock_scrap_reason_tag_id" BIGINT NOT NULL,

    CONSTRAINT "StockMoveStockScrapReasonTag_pkey" PRIMARY KEY ("stock_move_id","stock_scrap_reason_tag_id")
);


-- CreateTable
CREATE TABLE "StockPackageHistoryStockPicking" (
    "stock_package_history_id" BIGINT NOT NULL,
    "stock_picking_id" BIGINT NOT NULL,

    CONSTRAINT "StockPackageHistoryStockPicking_pkey" PRIMARY KEY ("stock_package_history_id","stock_picking_id")
);


-- CreateTable
CREATE TABLE "StockPackageTypeStockPutawayRule" (
    "stock_putaway_rule_id" BIGINT NOT NULL,
    "stock_package_type_id" BIGINT NOT NULL,

    CONSTRAINT "StockPackageTypeStockPutawayRule_pkey" PRIMARY KEY ("stock_putaway_rule_id","stock_package_type_id")
);


-- CreateTable
CREATE TABLE "StockPackageTypeStockRoute" (
    "stock_package_type_id" BIGINT NOT NULL,
    "stock_route_id" BIGINT NOT NULL,

    CONSTRAINT "StockPackageTypeStockRoute_pkey" PRIMARY KEY ("stock_package_type_id","stock_route_id")
);


-- CreateTable
CREATE TABLE "StockReferenceMove" (
    "move_id" BIGINT NOT NULL,
    "reference_id" BIGINT NOT NULL,

    CONSTRAINT "StockReferenceMove_pkey" PRIMARY KEY ("move_id","reference_id")
);


-- CreateTable
CREATE TABLE "StockRouteCateg" (
    "route_id" BIGINT NOT NULL,
    "categ_id" BIGINT NOT NULL,

    CONSTRAINT "StockRouteCateg_pkey" PRIMARY KEY ("route_id","categ_id")
);


-- CreateTable
CREATE TABLE "StockRouteMove" (
    "move_id" BIGINT NOT NULL,
    "route_id" BIGINT NOT NULL,

    CONSTRAINT "StockRouteMove_pkey" PRIMARY KEY ("move_id","route_id")
);


-- CreateTable
CREATE TABLE "StockRouteProduct" (
    "route_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,

    CONSTRAINT "StockRouteProduct_pkey" PRIMARY KEY ("route_id","product_id")
);


-- CreateTable
CREATE TABLE "StockRouteWarehouse" (
    "route_id" BIGINT NOT NULL,
    "warehouse_id" BIGINT NOT NULL,

    CONSTRAINT "StockRouteWarehouse_pkey" PRIMARY KEY ("route_id","warehouse_id")
);


-- CreateTable
CREATE TABLE "StockWhResupplyTable" (
    "supplied_wh_id" BIGINT NOT NULL,
    "supplier_wh_id" BIGINT NOT NULL,

    CONSTRAINT "StockWhResupplyTable_pkey" PRIMARY KEY ("supplied_wh_id","supplier_wh_id")
);


-- CreateTable
CREATE TABLE "TemplateAttributeValueStockMove" (
    "move_id" BIGINT NOT NULL,
    "template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "TemplateAttributeValueStockMove_pkey" PRIMARY KEY ("move_id","template_attribute_value_id")
);


-- CreateIndex
CREATE INDEX "ProductCategoryStock_removal_strategy_id_idx" ON "ProductCategoryStock"("removal_strategy_id");


-- CreateIndex
CREATE INDEX "ProductTemplateStock_lot_sequence_id_idx" ON "ProductTemplateStock"("lot_sequence_id");


-- CreateIndex
CREATE INDEX "CompanyStock_internal_transit_location_id_idx" ON "CompanyStock"("internal_transit_location_id");


-- CreateIndex
CREATE INDEX "CompanyStock_stock_mail_confirmation_template_id_idx" ON "CompanyStock"("stock_mail_confirmation_template_id");


-- CreateIndex
CREATE INDEX "UnitOfMeasureStock_package_type_id_idx" ON "UnitOfMeasureStock"("package_type_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_company_id_idx" ON "StockPackageHistory"("company_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_location_dest_id_idx" ON "StockPackageHistory"("location_dest_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_location_id_idx" ON "StockPackageHistory"("location_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_outermost_dest_id_idx" ON "StockPackageHistory"("outermost_dest_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_package_id_idx" ON "StockPackageHistory"("package_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_parent_dest_id_idx" ON "StockPackageHistory"("parent_dest_id");


-- CreateIndex
CREATE INDEX "StockPackageHistory_parent_orig_id_idx" ON "StockPackageHistory"("parent_orig_id");


-- CreateIndex
CREATE INDEX "StockPickingBatch_company_id_idx" ON "StockPickingBatch"("company_id");


-- CreateIndex
CREATE INDEX "StockPickingBatch_picking_type_id_idx" ON "StockPickingBatch"("picking_type_id");


-- CreateIndex
CREATE INDEX "StockPickingBatch_state_idx" ON "StockPickingBatch"("state");


-- CreateIndex
CREATE INDEX "StockPickingBatch_user_id_idx" ON "StockPickingBatch"("user_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_category_id_idx" ON "StockPutawayRule"("category_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_company_id_idx" ON "StockPutawayRule"("company_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_location_in_id_idx" ON "StockPutawayRule"("location_in_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_location_out_id_idx" ON "StockPutawayRule"("location_out_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_product_id_idx" ON "StockPutawayRule"("product_id");


-- CreateIndex
CREATE INDEX "StockPutawayRule_storage_category_id_idx" ON "StockPutawayRule"("storage_category_id");


-- CreateIndex
CREATE INDEX "StockRoute_company_id_idx" ON "StockRoute"("company_id");


-- CreateIndex
CREATE INDEX "StockRoute_supplied_wh_id_idx" ON "StockRoute"("supplied_wh_id");


-- CreateIndex
CREATE INDEX "StockRoute_supplier_wh_id_idx" ON "StockRoute"("supplier_wh_id");


-- CreateIndex
CREATE INDEX "StockRule_action_idx" ON "StockRule"("action");


-- CreateIndex
CREATE INDEX "StockRule_company_id_idx" ON "StockRule"("company_id");


-- CreateIndex
CREATE INDEX "StockRule_location_dest_id_idx" ON "StockRule"("location_dest_id");


-- CreateIndex
CREATE INDEX "StockRule_location_src_id_idx" ON "StockRule"("location_src_id");


-- CreateIndex
CREATE INDEX "StockRule_partner_address_id_idx" ON "StockRule"("partner_address_id");


-- CreateIndex
CREATE INDEX "StockRule_picking_type_id_idx" ON "StockRule"("picking_type_id");


-- CreateIndex
CREATE INDEX "StockRule_route_id_idx" ON "StockRule"("route_id");


-- CreateIndex
CREATE INDEX "StockRule_warehouse_id_idx" ON "StockRule"("warehouse_id");


-- CreateIndex
CREATE UNIQUE INDEX "stock_scrap_reason_tag__name_uniq" ON "StockScrapReasonTag"("name");


-- CreateIndex
CREATE INDEX "StockStorageCategoryCapacity_storage_category_id_idx" ON "StockStorageCategoryCapacity"("storage_category_id");


-- CreateIndex
CREATE UNIQUE INDEX "stock_storage_category_capacity__unique_product" ON "StockStorageCategoryCapacity"("product_id", "storage_category_id");


-- CreateIndex
CREATE UNIQUE INDEX "stock_storage_category_capacity__unique_package_type" ON "StockStorageCategoryCapacity"("package_type_id", "storage_category_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpoint_company_id_idx" ON "StockWarehouseOrderpoint"("company_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpoint_location_id_idx" ON "StockWarehouseOrderpoint"("location_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpoint_replenishment_uom_id_idx" ON "StockWarehouseOrderpoint"("replenishment_uom_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpoint_route_id_idx" ON "StockWarehouseOrderpoint"("route_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpoint_warehouse_id_idx" ON "StockWarehouseOrderpoint"("warehouse_id");


-- CreateIndex
CREATE UNIQUE INDEX "stock_warehouse_orderpoint__product_location_check" ON "StockWarehouseOrderpoint"("product_id", "location_id", "company_id");


-- CreateIndex
CREATE INDEX "PickingTypeFavoriteUser_user_id_picking_type_id_idx" ON "PickingTypeFavoriteUser"("user_id", "picking_type_id");


-- CreateIndex
CREATE INDEX "ProductCategoryStockPickingType_product_category_id_stock_p_idx" ON "ProductCategoryStockPickingType"("product_category_id", "stock_picking_type_id");


-- CreateIndex
CREATE INDEX "StockLocationStockPickingType_stock_location_id_stock_picki_idx" ON "StockLocationStockPickingType"("stock_location_id", "stock_picking_type_id");


-- CreateIndex
CREATE INDEX "StockMoveStockScrapReasonTag_stock_scrap_reason_tag_id_stoc_idx" ON "StockMoveStockScrapReasonTag"("stock_scrap_reason_tag_id", "stock_move_id");


-- CreateIndex
CREATE INDEX "StockPackageHistoryStockPicking_stock_picking_id_stock_pack_idx" ON "StockPackageHistoryStockPicking"("stock_picking_id", "stock_package_history_id");


-- CreateIndex
CREATE INDEX "StockPackageTypeStockPutawayRule_stock_package_type_id_stoc_idx" ON "StockPackageTypeStockPutawayRule"("stock_package_type_id", "stock_putaway_rule_id");


-- CreateIndex
CREATE INDEX "StockPackageTypeStockRoute_stock_route_id_stock_package_typ_idx" ON "StockPackageTypeStockRoute"("stock_route_id", "stock_package_type_id");


-- CreateIndex
CREATE INDEX "StockReferenceMove_reference_id_move_id_idx" ON "StockReferenceMove"("reference_id", "move_id");


-- CreateIndex
CREATE INDEX "StockRouteCateg_categ_id_route_id_idx" ON "StockRouteCateg"("categ_id", "route_id");


-- CreateIndex
CREATE INDEX "StockRouteMove_route_id_move_id_idx" ON "StockRouteMove"("route_id", "move_id");


-- CreateIndex
CREATE INDEX "StockRouteProduct_product_id_route_id_idx" ON "StockRouteProduct"("product_id", "route_id");


-- CreateIndex
CREATE INDEX "StockRouteWarehouse_warehouse_id_route_id_idx" ON "StockRouteWarehouse"("warehouse_id", "route_id");


-- CreateIndex
CREATE INDEX "StockWhResupplyTable_supplier_wh_id_supplied_wh_id_idx" ON "StockWhResupplyTable"("supplier_wh_id", "supplied_wh_id");


-- CreateIndex
CREATE INDEX "TemplateAttributeValueStockMove_template_attribute_value_id_idx" ON "TemplateAttributeValueStockMove"("template_attribute_value_id", "move_id");


-- CreateIndex
CREATE INDEX "StockLocation_removal_strategy_id_idx" ON "StockLocation"("removal_strategy_id");


-- CreateIndex
CREATE INDEX "StockMove_forecasted_location_id_idx" ON "StockMove"("forecasted_location_id");


-- CreateIndex
CREATE INDEX "StockMove_orderpoint_id_idx" ON "StockMove"("orderpoint_id");


-- CreateIndex
CREATE INDEX "StockMove_packaging_uom_id_idx" ON "StockMove"("packaging_uom_id");


-- CreateIndex
CREATE INDEX "StockMove_restrict_partner_id_idx" ON "StockMove"("restrict_partner_id");


-- CreateIndex
CREATE INDEX "StockMove_rule_id_idx" ON "StockMove"("rule_id");


-- CreateIndex
CREATE INDEX "StockMoveLine_package_history_id_idx" ON "StockMoveLine"("package_history_id");


-- CreateIndex
CREATE INDEX "StockPicking_batch_id_idx" ON "StockPicking"("batch_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_delivery_route_id_idx" ON "StockWarehouse"("delivery_route_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_in_type_id_idx" ON "StockWarehouse"("in_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_int_type_id_idx" ON "StockWarehouse"("int_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_mto_pull_id_idx" ON "StockWarehouse"("mto_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_out_type_id_idx" ON "StockWarehouse"("out_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_pack_type_id_idx" ON "StockWarehouse"("pack_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_pick_type_id_idx" ON "StockWarehouse"("pick_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_qc_type_id_idx" ON "StockWarehouse"("qc_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_reception_route_id_idx" ON "StockWarehouse"("reception_route_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_store_type_id_idx" ON "StockWarehouse"("store_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouse_xdock_type_id_idx" ON "StockWarehouse"("xdock_type_id");


-- AddForeignKey
ALTER TABLE "DigestDigestStock" ADD CONSTRAINT "DigestDigestStock_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryStock" ADD CONSTRAINT "ProductCategoryStock_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryStock" ADD CONSTRAINT "ProductCategoryStock_removal_strategy_id_fkey" FOREIGN KEY ("removal_strategy_id") REFERENCES "ProductRemoval"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductVariantStock" ADD CONSTRAINT "ProductVariantStock_product_variant_id_fkey" FOREIGN KEY ("product_variant_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_lot_sequence_id_fkey" FOREIGN KEY ("lot_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_internal_transit_location_id_fkey" FOREIGN KEY ("internal_transit_location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_stock_mail_confirmation_template_id_fkey" FOREIGN KEY ("stock_mail_confirmation_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerStock" ADD CONSTRAINT "PartnerStock_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureStock" ADD CONSTRAINT "UnitOfMeasureStock_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureStock" ADD CONSTRAINT "UnitOfMeasureStock_package_type_id_fkey" FOREIGN KEY ("package_type_id") REFERENCES "StockPackageType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_outermost_dest_id_fkey" FOREIGN KEY ("outermost_dest_id") REFERENCES "StockPackage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "StockPackage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_parent_dest_id_fkey" FOREIGN KEY ("parent_dest_id") REFERENCES "StockPackage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistory" ADD CONSTRAINT "StockPackageHistory_parent_orig_id_fkey" FOREIGN KEY ("parent_orig_id") REFERENCES "StockPackage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatch" ADD CONSTRAINT "StockPickingBatch_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatch" ADD CONSTRAINT "StockPickingBatch_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingBatch" ADD CONSTRAINT "StockPickingBatch_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_location_in_id_fkey" FOREIGN KEY ("location_in_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_location_out_id_fkey" FOREIGN KEY ("location_out_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_storage_category_id_fkey" FOREIGN KEY ("storage_category_id") REFERENCES "StockStorageCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRoute" ADD CONSTRAINT "StockRoute_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRoute" ADD CONSTRAINT "StockRoute_supplied_wh_id_fkey" FOREIGN KEY ("supplied_wh_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRoute" ADD CONSTRAINT "StockRoute_supplier_wh_id_fkey" FOREIGN KEY ("supplier_wh_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_location_src_id_fkey" FOREIGN KEY ("location_src_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_partner_address_id_fkey" FOREIGN KEY ("partner_address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockStorageCategoryCapacity" ADD CONSTRAINT "StockStorageCategoryCapacity_package_type_id_fkey" FOREIGN KEY ("package_type_id") REFERENCES "StockPackageType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockStorageCategoryCapacity" ADD CONSTRAINT "StockStorageCategoryCapacity_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockStorageCategoryCapacity" ADD CONSTRAINT "StockStorageCategoryCapacity_storage_category_id_fkey" FOREIGN KEY ("storage_category_id") REFERENCES "StockStorageCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_replenishment_uom_id_fkey" FOREIGN KEY ("replenishment_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PickingTypeFavoriteUser" ADD CONSTRAINT "PickingTypeFavoriteUser_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PickingTypeFavoriteUser" ADD CONSTRAINT "PickingTypeFavoriteUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryStockPickingType" ADD CONSTRAINT "ProductCategoryStockPickingType_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductCategoryStockPickingType" ADD CONSTRAINT "ProductCategoryStockPickingType_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLocationStockPickingType" ADD CONSTRAINT "StockLocationStockPickingType_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLocationStockPickingType" ADD CONSTRAINT "StockLocationStockPickingType_stock_location_id_fkey" FOREIGN KEY ("stock_location_id") REFERENCES "StockLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveStockScrapReasonTag" ADD CONSTRAINT "StockMoveStockScrapReasonTag_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveStockScrapReasonTag" ADD CONSTRAINT "StockMoveStockScrapReasonTag_stock_scrap_reason_tag_id_fkey" FOREIGN KEY ("stock_scrap_reason_tag_id") REFERENCES "StockScrapReasonTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistoryStockPicking" ADD CONSTRAINT "StockPackageHistoryStockPicking_stock_package_history_id_fkey" FOREIGN KEY ("stock_package_history_id") REFERENCES "StockPackageHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistoryStockPicking" ADD CONSTRAINT "StockPackageHistoryStockPicking_stock_picking_id_fkey" FOREIGN KEY ("stock_picking_id") REFERENCES "StockPicking"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageTypeStockPutawayRule" ADD CONSTRAINT "StockPackageTypeStockPutawayRule_stock_putaway_rule_id_fkey" FOREIGN KEY ("stock_putaway_rule_id") REFERENCES "StockPutawayRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageTypeStockPutawayRule" ADD CONSTRAINT "StockPackageTypeStockPutawayRule_stock_package_type_id_fkey" FOREIGN KEY ("stock_package_type_id") REFERENCES "StockPackageType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageTypeStockRoute" ADD CONSTRAINT "StockPackageTypeStockRoute_stock_package_type_id_fkey" FOREIGN KEY ("stock_package_type_id") REFERENCES "StockPackageType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageTypeStockRoute" ADD CONSTRAINT "StockPackageTypeStockRoute_stock_route_id_fkey" FOREIGN KEY ("stock_route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockReferenceMove" ADD CONSTRAINT "StockReferenceMove_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockReferenceMove" ADD CONSTRAINT "StockReferenceMove_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteCateg" ADD CONSTRAINT "StockRouteCateg_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteCateg" ADD CONSTRAINT "StockRouteCateg_categ_id_fkey" FOREIGN KEY ("categ_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteMove" ADD CONSTRAINT "StockRouteMove_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteMove" ADD CONSTRAINT "StockRouteMove_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteProduct" ADD CONSTRAINT "StockRouteProduct_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteProduct" ADD CONSTRAINT "StockRouteProduct_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteWarehouse" ADD CONSTRAINT "StockRouteWarehouse_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "StockRoute"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockRouteWarehouse" ADD CONSTRAINT "StockRouteWarehouse_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWhResupplyTable" ADD CONSTRAINT "StockWhResupplyTable_supplied_wh_id_fkey" FOREIGN KEY ("supplied_wh_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWhResupplyTable" ADD CONSTRAINT "StockWhResupplyTable_supplier_wh_id_fkey" FOREIGN KEY ("supplier_wh_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TemplateAttributeValueStockMove" ADD CONSTRAINT "TemplateAttributeValueStockMove_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TemplateAttributeValueStockMove" ADD CONSTRAINT "TemplateAttributeValueStockMove_template_attribute_value_i_fkey" FOREIGN KEY ("template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_removal_strategy_id_fkey" FOREIGN KEY ("removal_strategy_id") REFERENCES "ProductRemoval"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPicking" ADD CONSTRAINT "StockPicking_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "StockPickingBatch"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_forecasted_location_id_fkey" FOREIGN KEY ("forecasted_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_orderpoint_id_fkey" FOREIGN KEY ("orderpoint_id") REFERENCES "StockWarehouseOrderpoint"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_packaging_uom_id_fkey" FOREIGN KEY ("packaging_uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_restrict_partner_id_fkey" FOREIGN KEY ("restrict_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "StockRule"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveLine" ADD CONSTRAINT "StockMoveLine_package_history_id_fkey" FOREIGN KEY ("package_history_id") REFERENCES "StockPackageHistory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_delivery_route_id_fkey" FOREIGN KEY ("delivery_route_id") REFERENCES "StockRoute"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_in_type_id_fkey" FOREIGN KEY ("in_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_int_type_id_fkey" FOREIGN KEY ("int_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_mto_pull_id_fkey" FOREIGN KEY ("mto_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_out_type_id_fkey" FOREIGN KEY ("out_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_pack_type_id_fkey" FOREIGN KEY ("pack_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_pick_type_id_fkey" FOREIGN KEY ("pick_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_qc_type_id_fkey" FOREIGN KEY ("qc_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_reception_route_id_fkey" FOREIGN KEY ("reception_route_id") REFERENCES "StockRoute"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_store_type_id_fkey" FOREIGN KEY ("store_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouse" ADD CONSTRAINT "StockWarehouse_xdock_type_id_fkey" FOREIGN KEY ("xdock_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ProductRemoval" ADD CONSTRAINT "ProductRemoval_method_object_check" CHECK ("method" IS NULL OR jsonb_typeof("method") = 'object');
ALTER TABLE "ProductRemoval" ADD CONSTRAINT "ProductRemoval_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "StockPickingBatch" ADD CONSTRAINT "StockPickingBatch_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'in_progress', 'done', 'cancel'));
ALTER TABLE "StockPutawayRule" ADD CONSTRAINT "StockPutawayRule_sublocation_check" CHECK ("sublocation" IS NULL OR "sublocation" IN ('no', 'last_used', 'closest_location'));
ALTER TABLE "StockRoute" ADD CONSTRAINT "StockRoute_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_auto_check" CHECK ("auto" IS NULL OR "auto" IN ('manual', 'transparent'));
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "StockRule" ADD CONSTRAINT "StockRule_procure_method_check" CHECK ("procure_method" IS NULL OR "procure_method" IN ('make_to_stock', 'make_to_order', 'mts_else_mto'));
ALTER TABLE "StockScrapReasonTag" ADD CONSTRAINT "StockScrapReasonTag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_min_max_based_on_check" CHECK ("min_max_based_on" IS NULL OR "min_max_based_on" IN ('one_week', 'one_month', 'three_months', 'one_year', 'last_year', 'last_year_2', 'last_year_3', 'last_year_quarter', 'custom'));
ALTER TABLE "StockWarehouseOrderpoint" ADD CONSTRAINT "StockWarehouseOrderpoint_trigger_check" CHECK ("trigger" IS NULL OR "trigger" IN ('auto', 'manual'));
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_package_label_to_print_check" CHECK ("package_label_to_print" IS NULL OR "package_label_to_print" IN ('pdf', 'zpl'));
ALTER TABLE "StockPickingType" ADD CONSTRAINT "StockPickingType_wave_date_granularity_check" CHECK ("wave_date_granularity" IS NULL OR "wave_date_granularity" IN ('day', 'week'));
ALTER TABLE "ProductCategoryStock" ADD CONSTRAINT "ProductCategoryStock_packaging_reserve_method_check" CHECK ("packaging_reserve_method" IS NULL OR "packaging_reserve_method" IN ('full', 'partial'));
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_description_picking_object_check" CHECK ("description_picking" IS NULL OR jsonb_typeof("description_picking") = 'object');
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_description_pickingin_object_check" CHECK ("description_pickingin" IS NULL OR jsonb_typeof("description_pickingin") = 'object');
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_description_pickingout_object_check" CHECK ("description_pickingout" IS NULL OR jsonb_typeof("description_pickingout") = 'object');
ALTER TABLE "ProductTemplateStock" ADD CONSTRAINT "ProductTemplateStock_tracking_check" CHECK ("tracking" IS NULL OR "tracking" IN ('lot', 'serial'));
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_annual_inventory_month_check" CHECK ("annual_inventory_month" IS NULL OR "annual_inventory_month" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'));
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_picking_policy_check" CHECK ("picking_policy" IS NULL OR "picking_policy" IN ('direct', 'one'));
ALTER TABLE "CompanyStock" ADD CONSTRAINT "CompanyStock_stock_confirmation_type_check" CHECK ("stock_confirmation_type" IS NULL OR "stock_confirmation_type" IN ('sms'));
ALTER TABLE "StockStorageCategoryCapacity" ADD CONSTRAINT "stock_storage_category_capacity__positive_quantity" CHECK (quantity > 0);
