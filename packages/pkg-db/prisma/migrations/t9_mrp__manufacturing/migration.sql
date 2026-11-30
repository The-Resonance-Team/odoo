-- Slice S5, addon `mrp`: manufacturing.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "MrpBom" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allow_operation_dependencies" BOOLEAN,
    "batch_size" DECIMAL,
    "code" TEXT,
    "company_id" BIGINT,
    "continuous" BOOLEAN,
    "days_to_prepare_mo" INTEGER,
    "enable_batch_size" BOOLEAN,
    "note" TEXT,
    "picking_type_id" BIGINT,
    "produce_delay" INTEGER,
    "product_id" BIGINT,
    "product_qty" DECIMAL NOT NULL,
    "product_tmpl_id" BIGINT NOT NULL,
    "ready_to_produce" TEXT NOT NULL,
    "sequence" INTEGER,
    "type" TEXT NOT NULL,
    "uom_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpBom_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpBomByproduct" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bom_id" BIGINT,
    "company_id" BIGINT,
    "cost_share" DECIMAL,
    "operation_id" BIGINT,
    "product_id" BIGINT NOT NULL,
    "product_qty" DECIMAL NOT NULL,
    "sequence" INTEGER,
    "uom_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpBomByproduct_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpBomLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bom_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "operation_id" BIGINT,
    "product_id" BIGINT NOT NULL,
    "product_qty" DECIMAL NOT NULL,
    "product_tmpl_id" BIGINT,
    "sequence" INTEGER,
    "uom_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpBomLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpProduction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "allow_workorder_dependencies" BOOLEAN,
    "backorder_sequence" INTEGER,
    "bom_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "date_deadline" TIMESTAMPTZ(6),
    "date_finished" TIMESTAMPTZ(6),
    "date_start" TIMESTAMPTZ(6) NOT NULL,
    "duration" DOUBLE PRECISION,
    "duration_expected" DOUBLE PRECISION,
    "forecasted_location_id" BIGINT,
    "is_locked" BOOLEAN,
    "is_outdated_bom" BOOLEAN,
    "is_planned" BOOLEAN,
    "location_dest_id" BIGINT NOT NULL,
    "location_src_id" BIGINT NOT NULL,
    "name" TEXT,
    "note" TEXT,
    "orderpoint_id" BIGINT,
    "origin" TEXT,
    "picking_type_id" BIGINT NOT NULL,
    "previous_date_start" TIMESTAMPTZ(6),
    "priority" TEXT,
    "product_description_variants" TEXT,
    "product_id" BIGINT NOT NULL,
    "product_qty" DECIMAL NOT NULL,
    "product_uom_qty" DOUBLE PRECISION,
    "production_group_id" BIGINT,
    "production_location_id" BIGINT,
    "propagate_cancel" BOOLEAN,
    "qty_producing" DECIMAL,
    "reservation_state" TEXT,
    "state" TEXT,
    "uom_id" BIGINT NOT NULL,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpProduction_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpProductionGroup" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpProductionGroup_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpRoutingWorkcenter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "bom_id" BIGINT NOT NULL,
    "cost_mode" TEXT,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "time_cycle_manual" DOUBLE PRECISION,
    "time_mode" TEXT,
    "time_mode_batch" INTEGER,
    "workcenter_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpRoutingWorkcenter_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpUnbuild" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bom_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "location_dest_id" BIGINT NOT NULL,
    "location_id" BIGINT NOT NULL,
    "mo_id" BIGINT,
    "name" TEXT,
    "product_id" BIGINT NOT NULL,
    "product_qty" DECIMAL NOT NULL,
    "state" TEXT,
    "uom_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpUnbuild_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "barcode" TEXT,
    "code" TEXT,
    "color" INTEGER,
    "costs_hour" DOUBLE PRECISION,
    "name" TEXT,
    "note" TEXT,
    "oee_target" DOUBLE PRECISION,
    "resource_calendar_id" BIGINT,
    "sequence" INTEGER NOT NULL,
    "time_efficiency" DOUBLE PRECISION,
    "time_start" DOUBLE PRECISION,
    "time_stop" DOUBLE PRECISION,
    "working_state" TEXT,
    "resource_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "analytic_distribution" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenter_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterCapacity" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "capacity" DOUBLE PRECISION,
    "product_id" BIGINT,
    "time_start" DOUBLE PRECISION,
    "time_stop" DOUBLE PRECISION,
    "uom_id" BIGINT NOT NULL,
    "workcenter_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenterCapacity_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterProductivity" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "date_end" TIMESTAMPTZ(6),
    "date_start" TIMESTAMPTZ(6) NOT NULL,
    "description" TEXT,
    "duration" DOUBLE PRECISION,
    "loss_id" BIGINT NOT NULL,
    "user_id" BIGINT,
    "workcenter_id" BIGINT NOT NULL,
    "workorder_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenterProductivity_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterProductivityLoss" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "loss_id" BIGINT,
    "manual" BOOLEAN,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenterProductivityLoss_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterProductivityLossType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "loss_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenterProductivityLossType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkcenterTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpWorkorder" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "barcode" TEXT,
    "cost" DOUBLE PRECISION,
    "cost_mode" TEXT,
    "costs_hour" DOUBLE PRECISION,
    "date_finished" TIMESTAMPTZ(6),
    "date_start" TIMESTAMPTZ(6),
    "duration" DOUBLE PRECISION,
    "duration_expected" DECIMAL,
    "duration_percent" INTEGER,
    "duration_unit" DOUBLE PRECISION,
    "leave_id" BIGINT,
    "name" TEXT NOT NULL,
    "operation_id" BIGINT,
    "production_availability" TEXT,
    "production_date" TIMESTAMPTZ(6),
    "production_id" BIGINT NOT NULL,
    "properties" JSONB,
    "qty_produced" DECIMAL,
    "qty_reported_from_previous_wo" DECIMAL,
    "sequence" INTEGER,
    "state" TEXT,
    "workcenter_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MrpWorkorder_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MrpBomByproductProductTemplateAttributeValue" (
    "mrp_bom_byproduct_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "MrpBomByproductProductTemplateAttributeValue_pkey" PRIMARY KEY ("mrp_bom_byproduct_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "MrpBomLineProductTemplateAttributeValue" (
    "mrp_bom_line_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "MrpBomLineProductTemplateAttributeValue_pkey" PRIMARY KEY ("mrp_bom_line_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "MrpProductionGroupLink" (
    "parent_group_id" BIGINT NOT NULL,
    "child_group_id" BIGINT NOT NULL,

    CONSTRAINT "MrpProductionGroupLink_pkey" PRIMARY KEY ("parent_group_id","child_group_id")
);


-- CreateTable
CREATE TABLE "MrpProductionStockLot" (
    "mrp_production_id" BIGINT NOT NULL,
    "stock_lot_id" BIGINT NOT NULL,

    CONSTRAINT "MrpProductionStockLot_pkey" PRIMARY KEY ("mrp_production_id","stock_lot_id")
);


-- CreateTable
CREATE TABLE "MrpRoutingWorkcenterDependencies" (
    "operation_id" BIGINT NOT NULL,
    "blocked_by_id" BIGINT NOT NULL,

    CONSTRAINT "MrpRoutingWorkcenterDependencies_pkey" PRIMARY KEY ("operation_id","blocked_by_id")
);


-- CreateTable
CREATE TABLE "MrpRoutingWorkcenterProductTemplateAttributeValue" (
    "mrp_routing_workcenter_id" BIGINT NOT NULL,
    "product_template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "MrpRoutingWorkcenterProductTemplateAttributeValue_pkey" PRIMARY KEY ("mrp_routing_workcenter_id","product_template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "MrpUnbuildStockLot" (
    "mrp_unbuild_id" BIGINT NOT NULL,
    "stock_lot_id" BIGINT NOT NULL,

    CONSTRAINT "MrpUnbuildStockLot_pkey" PRIMARY KEY ("mrp_unbuild_id","stock_lot_id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterAlternative" (
    "workcenter_id" BIGINT NOT NULL,
    "alternative_workcenter_id" BIGINT NOT NULL,

    CONSTRAINT "MrpWorkcenterAlternative_pkey" PRIMARY KEY ("workcenter_id","alternative_workcenter_id")
);


-- CreateTable
CREATE TABLE "MrpWorkcenterMrpWorkcenterTag" (
    "mrp_workcenter_id" BIGINT NOT NULL,
    "mrp_workcenter_tag_id" BIGINT NOT NULL,

    CONSTRAINT "MrpWorkcenterMrpWorkcenterTag_pkey" PRIMARY KEY ("mrp_workcenter_id","mrp_workcenter_tag_id")
);


-- CreateTable
CREATE TABLE "MrpWorkorderDependencies" (
    "workorder_id" BIGINT NOT NULL,
    "blocked_by_id" BIGINT NOT NULL,

    CONSTRAINT "MrpWorkorderDependencies_pkey" PRIMARY KEY ("workorder_id","blocked_by_id")
);


-- CreateTable
CREATE TABLE "StockReferenceProduction" (
    "production_id" BIGINT NOT NULL,
    "reference_id" BIGINT NOT NULL,

    CONSTRAINT "StockReferenceProduction_pkey" PRIMARY KEY ("production_id","reference_id")
);


-- CreateTable
CREATE TABLE "TemplateAttributeValueMrpProduction" (
    "production_id" BIGINT NOT NULL,
    "template_attribute_value_id" BIGINT NOT NULL,

    CONSTRAINT "TemplateAttributeValueMrpProduction_pkey" PRIMARY KEY ("production_id","template_attribute_value_id")
);


-- CreateTable
CREATE TABLE "StockPackageHistoryMrp" (
    "stock_package_history_id" BIGINT NOT NULL,
    "production_id" BIGINT,

    CONSTRAINT "StockPackageHistoryMrp_pkey" PRIMARY KEY ("stock_package_history_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseOrderpointMrp" (
    "stock_warehouse_orderpoint_id" BIGINT NOT NULL,
    "bom_id" BIGINT,

    CONSTRAINT "StockWarehouseOrderpointMrp_pkey" PRIMARY KEY ("stock_warehouse_orderpoint_id")
);


-- CreateTable
CREATE TABLE "StockMoveMrp" (
    "stock_move_id" BIGINT NOT NULL,
    "bom_line_id" BIGINT,
    "byproduct_id" BIGINT,
    "consume_unbuild_id" BIGINT,
    "cost_share" DECIMAL,
    "created_production_id" BIGINT,
    "operation_id" BIGINT,
    "production_group_id" BIGINT,
    "production_id" BIGINT,
    "raw_material_production_id" BIGINT,
    "unbuild_id" BIGINT,
    "unit_factor" DOUBLE PRECISION,
    "workorder_id" BIGINT,

    CONSTRAINT "StockMoveMrp_pkey" PRIMARY KEY ("stock_move_id")
);


-- CreateTable
CREATE TABLE "StockMoveLineMrp" (
    "stock_move_line_id" BIGINT NOT NULL,
    "production_id" BIGINT,
    "workorder_id" BIGINT,

    CONSTRAINT "StockMoveLineMrp_pkey" PRIMARY KEY ("stock_move_line_id")
);


-- CreateTable
CREATE TABLE "StockPickingTypeMrp" (
    "stock_picking_type_id" BIGINT NOT NULL,
    "auto_confirm_production" BOOLEAN,
    "auto_print_done_mrp_lot" BOOLEAN,
    "auto_print_done_mrp_product_labels" BOOLEAN,
    "auto_print_done_production_order" BOOLEAN,
    "auto_print_generated_mrp_lot" BOOLEAN,
    "auto_print_mrp_reception_report" BOOLEAN,
    "auto_print_mrp_reception_report_labels" BOOLEAN,
    "done_mrp_lot_label_to_print" TEXT,
    "generated_mrp_lot_label_to_print" TEXT,
    "mrp_product_label_to_print" TEXT,
    "use_create_components_lots" BOOLEAN,
    "wo_properties_definition" JSONB,

    CONSTRAINT "StockPickingTypeMrp_pkey" PRIMARY KEY ("stock_picking_type_id")
);


-- CreateTable
CREATE TABLE "StockWarehouseMrp" (
    "stock_warehouse_id" BIGINT NOT NULL,
    "manu_type_id" BIGINT,
    "manufacture_mto_pull_id" BIGINT,
    "manufacture_pull_id" BIGINT,
    "manufacture_steps" TEXT NOT NULL,
    "pbm_loc_id" BIGINT,
    "pbm_mto_pull_id" BIGINT,
    "pbm_route_id" BIGINT,
    "pbm_type_id" BIGINT,
    "sam_loc_id" BIGINT,
    "sam_rule_id" BIGINT,
    "sam_type_id" BIGINT,

    CONSTRAINT "StockWarehouseMrp_pkey" PRIMARY KEY ("stock_warehouse_id")
);


-- CreateIndex
CREATE INDEX "MrpBom_company_id_idx" ON "MrpBom"("company_id");


-- CreateIndex
CREATE INDEX "MrpBom_picking_type_id_idx" ON "MrpBom"("picking_type_id");


-- CreateIndex
CREATE INDEX "MrpBom_product_id_idx" ON "MrpBom"("product_id");


-- CreateIndex
CREATE INDEX "MrpBom_product_tmpl_id_idx" ON "MrpBom"("product_tmpl_id");


-- CreateIndex
CREATE INDEX "MrpBom_uom_id_idx" ON "MrpBom"("uom_id");


-- CreateIndex
CREATE INDEX "MrpBomByproduct_bom_id_idx" ON "MrpBomByproduct"("bom_id");


-- CreateIndex
CREATE INDEX "MrpBomByproduct_company_id_idx" ON "MrpBomByproduct"("company_id");


-- CreateIndex
CREATE INDEX "MrpBomByproduct_operation_id_idx" ON "MrpBomByproduct"("operation_id");


-- CreateIndex
CREATE INDEX "MrpBomByproduct_product_id_idx" ON "MrpBomByproduct"("product_id");


-- CreateIndex
CREATE INDEX "MrpBomByproduct_uom_id_idx" ON "MrpBomByproduct"("uom_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_bom_id_idx" ON "MrpBomLine"("bom_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_company_id_idx" ON "MrpBomLine"("company_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_operation_id_idx" ON "MrpBomLine"("operation_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_product_id_idx" ON "MrpBomLine"("product_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_product_tmpl_id_idx" ON "MrpBomLine"("product_tmpl_id");


-- CreateIndex
CREATE INDEX "MrpBomLine_uom_id_idx" ON "MrpBomLine"("uom_id");


-- CreateIndex
CREATE INDEX "MrpProduction_bom_id_idx" ON "MrpProduction"("bom_id");


-- CreateIndex
CREATE INDEX "MrpProduction_company_id_idx" ON "MrpProduction"("company_id");


-- CreateIndex
CREATE INDEX "MrpProduction_date_start_idx" ON "MrpProduction"("date_start");


-- CreateIndex
CREATE INDEX "MrpProduction_forecasted_location_id_idx" ON "MrpProduction"("forecasted_location_id");


-- CreateIndex
CREATE INDEX "MrpProduction_location_dest_id_idx" ON "MrpProduction"("location_dest_id");


-- CreateIndex
CREATE INDEX "MrpProduction_location_src_id_idx" ON "MrpProduction"("location_src_id");


-- CreateIndex
CREATE INDEX "MrpProduction_orderpoint_id_idx" ON "MrpProduction"("orderpoint_id");


-- CreateIndex
CREATE INDEX "MrpProduction_picking_type_id_idx" ON "MrpProduction"("picking_type_id");


-- CreateIndex
CREATE INDEX "MrpProduction_product_id_idx" ON "MrpProduction"("product_id");


-- CreateIndex
CREATE INDEX "MrpProduction_production_group_id_idx" ON "MrpProduction"("production_group_id");


-- CreateIndex
CREATE INDEX "MrpProduction_production_location_id_idx" ON "MrpProduction"("production_location_id");


-- CreateIndex
CREATE INDEX "MrpProduction_reservation_state_idx" ON "MrpProduction"("reservation_state");


-- CreateIndex
CREATE INDEX "MrpProduction_state_idx" ON "MrpProduction"("state");


-- CreateIndex
CREATE INDEX "MrpProduction_uom_id_idx" ON "MrpProduction"("uom_id");


-- CreateIndex
CREATE INDEX "MrpProduction_user_id_idx" ON "MrpProduction"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "mrp_production__name_uniq" ON "MrpProduction"("name", "company_id");


-- CreateIndex
CREATE INDEX "MrpProductionGroup_name_idx" ON "MrpProductionGroup"("name");


-- CreateIndex
CREATE INDEX "MrpRoutingWorkcenter_bom_id_idx" ON "MrpRoutingWorkcenter"("bom_id");


-- CreateIndex
CREATE INDEX "MrpRoutingWorkcenter_workcenter_id_idx" ON "MrpRoutingWorkcenter"("workcenter_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_bom_id_idx" ON "MrpUnbuild"("bom_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_company_id_idx" ON "MrpUnbuild"("company_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_location_dest_id_idx" ON "MrpUnbuild"("location_dest_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_location_id_idx" ON "MrpUnbuild"("location_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_mo_id_idx" ON "MrpUnbuild"("mo_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_product_id_idx" ON "MrpUnbuild"("product_id");


-- CreateIndex
CREATE INDEX "MrpUnbuild_uom_id_idx" ON "MrpUnbuild"("uom_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenter_resource_calendar_id_idx" ON "MrpWorkcenter"("resource_calendar_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenter_resource_id_idx" ON "MrpWorkcenter"("resource_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenter_company_id_idx" ON "MrpWorkcenter"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "mrp_workcenter__barcode_company_uniq" ON "MrpWorkcenter"("barcode", "company_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterCapacity_product_id_idx" ON "MrpWorkcenterCapacity"("product_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterCapacity_uom_id_idx" ON "MrpWorkcenterCapacity"("uom_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterCapacity_workcenter_id_idx" ON "MrpWorkcenterCapacity"("workcenter_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivity_company_id_idx" ON "MrpWorkcenterProductivity"("company_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivity_loss_id_idx" ON "MrpWorkcenterProductivity"("loss_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivity_user_id_idx" ON "MrpWorkcenterProductivity"("user_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivity_workcenter_id_idx" ON "MrpWorkcenterProductivity"("workcenter_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivity_workorder_id_idx" ON "MrpWorkcenterProductivity"("workorder_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterProductivityLoss_loss_id_idx" ON "MrpWorkcenterProductivityLoss"("loss_id");


-- CreateIndex
CREATE UNIQUE INDEX "mrp_workcenter_tag__tag_name_unique" ON "MrpWorkcenterTag"("name");


-- CreateIndex
CREATE INDEX "MrpWorkorder_leave_id_idx" ON "MrpWorkorder"("leave_id");


-- CreateIndex
CREATE INDEX "MrpWorkorder_operation_id_idx" ON "MrpWorkorder"("operation_id");


-- CreateIndex
CREATE INDEX "MrpWorkorder_production_id_idx" ON "MrpWorkorder"("production_id");


-- CreateIndex
CREATE INDEX "MrpWorkorder_state_idx" ON "MrpWorkorder"("state");


-- CreateIndex
CREATE INDEX "MrpWorkorder_workcenter_id_idx" ON "MrpWorkorder"("workcenter_id");


-- CreateIndex
CREATE INDEX "MrpBomByproductProductTemplateAttributeValue_product_templa_idx" ON "MrpBomByproductProductTemplateAttributeValue"("product_template_attribute_value_id", "mrp_bom_byproduct_id");


-- CreateIndex
CREATE INDEX "MrpBomLineProductTemplateAttributeValue_product_template_at_idx" ON "MrpBomLineProductTemplateAttributeValue"("product_template_attribute_value_id", "mrp_bom_line_id");


-- CreateIndex
CREATE INDEX "MrpProductionGroupLink_child_group_id_parent_group_id_idx" ON "MrpProductionGroupLink"("child_group_id", "parent_group_id");


-- CreateIndex
CREATE INDEX "MrpProductionStockLot_stock_lot_id_mrp_production_id_idx" ON "MrpProductionStockLot"("stock_lot_id", "mrp_production_id");


-- CreateIndex
CREATE INDEX "MrpRoutingWorkcenterDependencies_blocked_by_id_operation_id_idx" ON "MrpRoutingWorkcenterDependencies"("blocked_by_id", "operation_id");


-- CreateIndex
CREATE INDEX "MrpRoutingWorkcenterProductTemplateAttributeValue_product_t_idx" ON "MrpRoutingWorkcenterProductTemplateAttributeValue"("product_template_attribute_value_id", "mrp_routing_workcenter_id");


-- CreateIndex
CREATE INDEX "MrpUnbuildStockLot_stock_lot_id_mrp_unbuild_id_idx" ON "MrpUnbuildStockLot"("stock_lot_id", "mrp_unbuild_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterAlternative_alternative_workcenter_id_workcent_idx" ON "MrpWorkcenterAlternative"("alternative_workcenter_id", "workcenter_id");


-- CreateIndex
CREATE INDEX "MrpWorkcenterMrpWorkcenterTag_mrp_workcenter_tag_id_mrp_wor_idx" ON "MrpWorkcenterMrpWorkcenterTag"("mrp_workcenter_tag_id", "mrp_workcenter_id");


-- CreateIndex
CREATE INDEX "MrpWorkorderDependencies_blocked_by_id_workorder_id_idx" ON "MrpWorkorderDependencies"("blocked_by_id", "workorder_id");


-- CreateIndex
CREATE INDEX "StockReferenceProduction_reference_id_production_id_idx" ON "StockReferenceProduction"("reference_id", "production_id");


-- CreateIndex
CREATE INDEX "TemplateAttributeValueMrpProduction_template_attribute_valu_idx" ON "TemplateAttributeValueMrpProduction"("template_attribute_value_id", "production_id");


-- CreateIndex
CREATE INDEX "StockPackageHistoryMrp_production_id_idx" ON "StockPackageHistoryMrp"("production_id");


-- CreateIndex
CREATE INDEX "StockWarehouseOrderpointMrp_bom_id_idx" ON "StockWarehouseOrderpointMrp"("bom_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_bom_line_id_idx" ON "StockMoveMrp"("bom_line_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_byproduct_id_idx" ON "StockMoveMrp"("byproduct_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_consume_unbuild_id_idx" ON "StockMoveMrp"("consume_unbuild_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_created_production_id_idx" ON "StockMoveMrp"("created_production_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_operation_id_idx" ON "StockMoveMrp"("operation_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_production_group_id_idx" ON "StockMoveMrp"("production_group_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_production_id_idx" ON "StockMoveMrp"("production_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_raw_material_production_id_idx" ON "StockMoveMrp"("raw_material_production_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_unbuild_id_idx" ON "StockMoveMrp"("unbuild_id");


-- CreateIndex
CREATE INDEX "StockMoveMrp_workorder_id_idx" ON "StockMoveMrp"("workorder_id");


-- CreateIndex
CREATE INDEX "StockMoveLineMrp_production_id_idx" ON "StockMoveLineMrp"("production_id");


-- CreateIndex
CREATE INDEX "StockMoveLineMrp_workorder_id_idx" ON "StockMoveLineMrp"("workorder_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_manu_type_id_idx" ON "StockWarehouseMrp"("manu_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_manufacture_mto_pull_id_idx" ON "StockWarehouseMrp"("manufacture_mto_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_manufacture_pull_id_idx" ON "StockWarehouseMrp"("manufacture_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_pbm_loc_id_idx" ON "StockWarehouseMrp"("pbm_loc_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_pbm_mto_pull_id_idx" ON "StockWarehouseMrp"("pbm_mto_pull_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_pbm_route_id_idx" ON "StockWarehouseMrp"("pbm_route_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_pbm_type_id_idx" ON "StockWarehouseMrp"("pbm_type_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_sam_loc_id_idx" ON "StockWarehouseMrp"("sam_loc_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_sam_rule_id_idx" ON "StockWarehouseMrp"("sam_rule_id");


-- CreateIndex
CREATE INDEX "StockWarehouseMrp_sam_type_id_idx" ON "StockWarehouseMrp"("sam_type_id");


-- AddForeignKey
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_product_tmpl_id_fkey" FOREIGN KEY ("product_tmpl_id") REFERENCES "ProductTemplate"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproduct" ADD CONSTRAINT "MrpBomByproduct_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproduct" ADD CONSTRAINT "MrpBomByproduct_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproduct" ADD CONSTRAINT "MrpBomByproduct_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproduct" ADD CONSTRAINT "MrpBomByproduct_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproduct" ADD CONSTRAINT "MrpBomByproduct_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_product_tmpl_id_fkey" FOREIGN KEY ("product_tmpl_id") REFERENCES "ProductTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "MrpBomLine_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_forecasted_location_id_fkey" FOREIGN KEY ("forecasted_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_location_src_id_fkey" FOREIGN KEY ("location_src_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_orderpoint_id_fkey" FOREIGN KEY ("orderpoint_id") REFERENCES "StockWarehouseOrderpoint"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_picking_type_id_fkey" FOREIGN KEY ("picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_production_group_id_fkey" FOREIGN KEY ("production_group_id") REFERENCES "MrpProductionGroup"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_production_location_id_fkey" FOREIGN KEY ("production_location_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenter" ADD CONSTRAINT "MrpRoutingWorkcenter_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenter" ADD CONSTRAINT "MrpRoutingWorkcenter_workcenter_id_fkey" FOREIGN KEY ("workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_location_dest_id_fkey" FOREIGN KEY ("location_dest_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "StockLocation"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_mo_id_fkey" FOREIGN KEY ("mo_id") REFERENCES "MrpProduction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenter" ADD CONSTRAINT "MrpWorkcenter_resource_calendar_id_fkey" FOREIGN KEY ("resource_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenter" ADD CONSTRAINT "MrpWorkcenter_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "ResourceResource"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenter" ADD CONSTRAINT "MrpWorkcenter_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterCapacity" ADD CONSTRAINT "MrpWorkcenterCapacity_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterCapacity" ADD CONSTRAINT "MrpWorkcenterCapacity_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "UnitOfMeasure"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterCapacity" ADD CONSTRAINT "MrpWorkcenterCapacity_workcenter_id_fkey" FOREIGN KEY ("workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivity" ADD CONSTRAINT "MrpWorkcenterProductivity_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivity" ADD CONSTRAINT "MrpWorkcenterProductivity_loss_id_fkey" FOREIGN KEY ("loss_id") REFERENCES "MrpWorkcenterProductivityLoss"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivity" ADD CONSTRAINT "MrpWorkcenterProductivity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivity" ADD CONSTRAINT "MrpWorkcenterProductivity_workcenter_id_fkey" FOREIGN KEY ("workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivity" ADD CONSTRAINT "MrpWorkcenterProductivity_workorder_id_fkey" FOREIGN KEY ("workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterProductivityLoss" ADD CONSTRAINT "MrpWorkcenterProductivityLoss_loss_id_fkey" FOREIGN KEY ("loss_id") REFERENCES "MrpWorkcenterProductivityLossType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_leave_id_fkey" FOREIGN KEY ("leave_id") REFERENCES "ResourceCalendarLeaves"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_workcenter_id_fkey" FOREIGN KEY ("workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproductProductTemplateAttributeValue" ADD CONSTRAINT "MrpBomByproductProductTemplateAttributeValue_mrp_bom_bypro_fkey" FOREIGN KEY ("mrp_bom_byproduct_id") REFERENCES "MrpBomByproduct"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomByproductProductTemplateAttributeValue" ADD CONSTRAINT "MrpBomByproductProductTemplateAttributeValue_product_templ_fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLineProductTemplateAttributeValue" ADD CONSTRAINT "MrpBomLineProductTemplateAttributeValue_mrp_bom_line_id_fkey" FOREIGN KEY ("mrp_bom_line_id") REFERENCES "MrpBomLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpBomLineProductTemplateAttributeValue" ADD CONSTRAINT "MrpBomLineProductTemplateAttributeValue_product_template_a_fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionGroupLink" ADD CONSTRAINT "MrpProductionGroupLink_parent_group_id_fkey" FOREIGN KEY ("parent_group_id") REFERENCES "MrpProductionGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionGroupLink" ADD CONSTRAINT "MrpProductionGroupLink_child_group_id_fkey" FOREIGN KEY ("child_group_id") REFERENCES "MrpProductionGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionStockLot" ADD CONSTRAINT "MrpProductionStockLot_mrp_production_id_fkey" FOREIGN KEY ("mrp_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpProductionStockLot" ADD CONSTRAINT "MrpProductionStockLot_stock_lot_id_fkey" FOREIGN KEY ("stock_lot_id") REFERENCES "StockLot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenterDependencies" ADD CONSTRAINT "MrpRoutingWorkcenterDependencies_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenterDependencies" ADD CONSTRAINT "MrpRoutingWorkcenterDependencies_blocked_by_id_fkey" FOREIGN KEY ("blocked_by_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenterProductTemplateAttributeValue" ADD CONSTRAINT "MrpRoutingWorkcenterProductTemplateAttributeValue_mrp_rout_fkey" FOREIGN KEY ("mrp_routing_workcenter_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpRoutingWorkcenterProductTemplateAttributeValue" ADD CONSTRAINT "MrpRoutingWorkcenterProductTemplateAttributeValue_product__fkey" FOREIGN KEY ("product_template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuildStockLot" ADD CONSTRAINT "MrpUnbuildStockLot_mrp_unbuild_id_fkey" FOREIGN KEY ("mrp_unbuild_id") REFERENCES "MrpUnbuild"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpUnbuildStockLot" ADD CONSTRAINT "MrpUnbuildStockLot_stock_lot_id_fkey" FOREIGN KEY ("stock_lot_id") REFERENCES "StockLot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterAlternative" ADD CONSTRAINT "MrpWorkcenterAlternative_workcenter_id_fkey" FOREIGN KEY ("workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterAlternative" ADD CONSTRAINT "MrpWorkcenterAlternative_alternative_workcenter_id_fkey" FOREIGN KEY ("alternative_workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterMrpWorkcenterTag" ADD CONSTRAINT "MrpWorkcenterMrpWorkcenterTag_mrp_workcenter_id_fkey" FOREIGN KEY ("mrp_workcenter_id") REFERENCES "MrpWorkcenter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkcenterMrpWorkcenterTag" ADD CONSTRAINT "MrpWorkcenterMrpWorkcenterTag_mrp_workcenter_tag_id_fkey" FOREIGN KEY ("mrp_workcenter_tag_id") REFERENCES "MrpWorkcenterTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorderDependencies" ADD CONSTRAINT "MrpWorkorderDependencies_workorder_id_fkey" FOREIGN KEY ("workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MrpWorkorderDependencies" ADD CONSTRAINT "MrpWorkorderDependencies_blocked_by_id_fkey" FOREIGN KEY ("blocked_by_id") REFERENCES "MrpWorkorder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockReferenceProduction" ADD CONSTRAINT "StockReferenceProduction_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockReferenceProduction" ADD CONSTRAINT "StockReferenceProduction_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "StockReference"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TemplateAttributeValueMrpProduction" ADD CONSTRAINT "TemplateAttributeValueMrpProduction_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TemplateAttributeValueMrpProduction" ADD CONSTRAINT "TemplateAttributeValueMrpProduction_template_attribute_val_fkey" FOREIGN KEY ("template_attribute_value_id") REFERENCES "ProductTemplateAttributeValue"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistoryMrp" ADD CONSTRAINT "StockPackageHistoryMrp_stock_package_history_id_fkey" FOREIGN KEY ("stock_package_history_id") REFERENCES "StockPackageHistory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPackageHistoryMrp" ADD CONSTRAINT "StockPackageHistoryMrp_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpointMrp" ADD CONSTRAINT "StockWarehouseOrderpointMrp_stock_warehouse_orderpoint_id_fkey" FOREIGN KEY ("stock_warehouse_orderpoint_id") REFERENCES "StockWarehouseOrderpoint"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseOrderpointMrp" ADD CONSTRAINT "StockWarehouseOrderpointMrp_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "MrpBom"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_stock_move_id_fkey" FOREIGN KEY ("stock_move_id") REFERENCES "StockMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_bom_line_id_fkey" FOREIGN KEY ("bom_line_id") REFERENCES "MrpBomLine"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_byproduct_id_fkey" FOREIGN KEY ("byproduct_id") REFERENCES "MrpBomByproduct"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_consume_unbuild_id_fkey" FOREIGN KEY ("consume_unbuild_id") REFERENCES "MrpUnbuild"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_created_production_id_fkey" FOREIGN KEY ("created_production_id") REFERENCES "MrpProduction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "MrpRoutingWorkcenter"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_production_group_id_fkey" FOREIGN KEY ("production_group_id") REFERENCES "MrpProductionGroup"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_raw_material_production_id_fkey" FOREIGN KEY ("raw_material_production_id") REFERENCES "MrpProduction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_unbuild_id_fkey" FOREIGN KEY ("unbuild_id") REFERENCES "MrpUnbuild"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveMrp" ADD CONSTRAINT "StockMoveMrp_workorder_id_fkey" FOREIGN KEY ("workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveLineMrp" ADD CONSTRAINT "StockMoveLineMrp_stock_move_line_id_fkey" FOREIGN KEY ("stock_move_line_id") REFERENCES "StockMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveLineMrp" ADD CONSTRAINT "StockMoveLineMrp_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "MrpProduction"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockMoveLineMrp" ADD CONSTRAINT "StockMoveLineMrp_workorder_id_fkey" FOREIGN KEY ("workorder_id") REFERENCES "MrpWorkorder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockPickingTypeMrp" ADD CONSTRAINT "StockPickingTypeMrp_stock_picking_type_id_fkey" FOREIGN KEY ("stock_picking_type_id") REFERENCES "StockPickingType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_stock_warehouse_id_fkey" FOREIGN KEY ("stock_warehouse_id") REFERENCES "StockWarehouse"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_manu_type_id_fkey" FOREIGN KEY ("manu_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_manufacture_mto_pull_id_fkey" FOREIGN KEY ("manufacture_mto_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_manufacture_pull_id_fkey" FOREIGN KEY ("manufacture_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_pbm_loc_id_fkey" FOREIGN KEY ("pbm_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_pbm_mto_pull_id_fkey" FOREIGN KEY ("pbm_mto_pull_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_pbm_route_id_fkey" FOREIGN KEY ("pbm_route_id") REFERENCES "StockRoute"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_pbm_type_id_fkey" FOREIGN KEY ("pbm_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_sam_loc_id_fkey" FOREIGN KEY ("sam_loc_id") REFERENCES "StockLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_sam_rule_id_fkey" FOREIGN KEY ("sam_rule_id") REFERENCES "StockRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_sam_type_id_fkey" FOREIGN KEY ("sam_type_id") REFERENCES "StockPickingType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "MrpBom" ADD CONSTRAINT "MrpBom_ready_to_produce_check" CHECK ("ready_to_produce" IS NULL OR "ready_to_produce" IN ('all_available', 'asap'));
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_reservation_state_check" CHECK ("reservation_state" IS NULL OR "reservation_state" IN ('confirmed', 'assigned', 'waiting'));
ALTER TABLE "MrpProduction" ADD CONSTRAINT "MrpProduction_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'confirmed', 'progress', 'to_close', 'done', 'cancel'));
ALTER TABLE "MrpRoutingWorkcenter" ADD CONSTRAINT "MrpRoutingWorkcenter_cost_mode_check" CHECK ("cost_mode" IS NULL OR "cost_mode" IN ('actual', 'estimated'));
ALTER TABLE "MrpRoutingWorkcenter" ADD CONSTRAINT "MrpRoutingWorkcenter_time_mode_check" CHECK ("time_mode" IS NULL OR "time_mode" IN ('manual', 'auto'));
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "MrpUnbuild_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'done'));
ALTER TABLE "MrpWorkcenter" ADD CONSTRAINT "MrpWorkcenter_working_state_check" CHECK ("working_state" IS NULL OR "working_state" IN ('normal', 'blocked', 'done'));
ALTER TABLE "MrpWorkcenterProductivityLoss" ADD CONSTRAINT "MrpWorkcenterProductivityLoss_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "MrpWorkcenterProductivityLossType" ADD CONSTRAINT "MrpWorkcenterProductivityLossType_loss_type_check" CHECK ("loss_type" IS NULL OR "loss_type" IN ('availability', 'performance', 'quality', 'productive'));
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_cost_mode_check" CHECK ("cost_mode" IS NULL OR "cost_mode" IN ('actual', 'estimated'));
ALTER TABLE "MrpWorkorder" ADD CONSTRAINT "MrpWorkorder_state_check" CHECK ("state" IS NULL OR "state" IN ('blocked', 'ready', 'progress', 'done', 'cancel'));
ALTER TABLE "StockWarehouseMrp" ADD CONSTRAINT "StockWarehouseMrp_manufacture_steps_check" CHECK ("manufacture_steps" IS NULL OR "manufacture_steps" IN ('mrp_one_step', 'pbm', 'pbm_sam'));
ALTER TABLE "MrpBom" ADD CONSTRAINT "mrp_bom__qty_positive" CHECK (product_qty > 0);
ALTER TABLE "MrpBomLine" ADD CONSTRAINT "mrp_bom_line__bom_qty_zero" CHECK (product_qty >= 0);
ALTER TABLE "MrpProduction" ADD CONSTRAINT "mrp_production__qty_positive" CHECK (product_qty > 0);
ALTER TABLE "MrpUnbuild" ADD CONSTRAINT "mrp_unbuild__qty_positive" CHECK (product_qty > 0);
ALTER TABLE "MrpWorkcenterCapacity" ADD CONSTRAINT "mrp_workcenter_capacity__positive_capacity" CHECK (capacity >= 0);
