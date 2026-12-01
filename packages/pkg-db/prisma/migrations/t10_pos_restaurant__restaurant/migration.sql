-- Slice S18, addon `pos_restaurant`: restaurant.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "pos_course" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "pos_course_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "restaurant_floor" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "floor_plan_layout" JSONB,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "restaurant_floor_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "restaurant_order_course" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "course_id" BIGINT,
    "fired" BOOLEAN,
    "fired_date" TIMESTAMPTZ(6),
    "index" INTEGER,
    "name" TEXT,
    "order_id" BIGINT NOT NULL,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "restaurant_order_course_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "restaurant_table" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "floor_id" BIGINT,
    "floor_plan_layout" JSONB,
    "parent_id" BIGINT,
    "parent_side" TEXT,
    "seats" INTEGER,
    "table_number" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "restaurant_table_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "pos_config_restaurant_floor_rel" (
    "pos_config_id" BIGINT NOT NULL,
    "restaurant_floor_id" BIGINT NOT NULL,

    CONSTRAINT "pos_config_restaurant_floor_rel_pkey" PRIMARY KEY ("pos_config_id","restaurant_floor_id")
);


-- CreateTable
CREATE TABLE "PosCategoryPosRestaurant" (
    "pos_category_id" BIGINT NOT NULL,
    "course_id" BIGINT,

    CONSTRAINT "PosCategoryPosRestaurant_pkey" PRIMARY KEY ("pos_category_id")
);


-- CreateTable
CREATE TABLE "PosConfigPosRestaurant" (
    "pos_config_id" BIGINT NOT NULL,
    "default_screen" TEXT,
    "floor_plan_settings" JSONB,
    "use_course_allocation" BOOLEAN,
    "use_show_items_on_course_ticket" BOOLEAN,

    CONSTRAINT "PosConfigPosRestaurant_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosRestaurant" (
    "pos_order_id" BIGINT NOT NULL,
    "customer_count" INTEGER,
    "table_id" BIGINT,

    CONSTRAINT "PosOrderPosRestaurant_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosOrderLinePosRestaurant" (
    "pos_order_line_id" BIGINT NOT NULL,
    "course_id" BIGINT,

    CONSTRAINT "PosOrderLinePosRestaurant_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateTable
CREATE TABLE "PosPresetPosRestaurant" (
    "pos_preset_id" BIGINT NOT NULL,
    "use_guest" BOOLEAN,

    CONSTRAINT "PosPresetPosRestaurant_pkey" PRIMARY KEY ("pos_preset_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "pos_course__name_unique" ON "pos_course"("name");


-- CreateIndex
CREATE INDEX "restaurant_order_course_course_id_idx" ON "restaurant_order_course"("course_id");


-- CreateIndex
CREATE INDEX "restaurant_order_course_order_id_idx" ON "restaurant_order_course"("order_id");


-- CreateIndex
CREATE INDEX "restaurant_table_floor_id_idx" ON "restaurant_table"("floor_id");


-- CreateIndex
CREATE INDEX "restaurant_table_parent_id_idx" ON "restaurant_table"("parent_id");


-- CreateIndex
CREATE INDEX "pos_config_restaurant_floor_rel_restaurant_floor_id_pos_con_idx" ON "pos_config_restaurant_floor_rel"("restaurant_floor_id", "pos_config_id");


-- CreateIndex
CREATE INDEX "PosCategoryPosRestaurant_course_id_idx" ON "PosCategoryPosRestaurant"("course_id");


-- CreateIndex
CREATE INDEX "PosOrderPosRestaurant_table_id_idx" ON "PosOrderPosRestaurant"("table_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosRestaurant_course_id_idx" ON "PosOrderLinePosRestaurant"("course_id");


-- AddForeignKey
ALTER TABLE "restaurant_order_course" ADD CONSTRAINT "restaurant_order_course_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "pos_course"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "restaurant_order_course" ADD CONSTRAINT "restaurant_order_course_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "restaurant_table" ADD CONSTRAINT "restaurant_table_floor_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "restaurant_floor"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "restaurant_table" ADD CONSTRAINT "restaurant_table_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "restaurant_table"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_restaurant_floor_rel" ADD CONSTRAINT "pos_config_restaurant_floor_rel_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "pos_config_restaurant_floor_rel" ADD CONSTRAINT "pos_config_restaurant_floor_rel_restaurant_floor_id_fkey" FOREIGN KEY ("restaurant_floor_id") REFERENCES "restaurant_floor"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryPosRestaurant" ADD CONSTRAINT "PosCategoryPosRestaurant_pos_category_id_fkey" FOREIGN KEY ("pos_category_id") REFERENCES "PosCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosCategoryPosRestaurant" ADD CONSTRAINT "PosCategoryPosRestaurant_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "pos_course"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigPosRestaurant" ADD CONSTRAINT "PosConfigPosRestaurant_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosRestaurant" ADD CONSTRAINT "PosOrderPosRestaurant_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosRestaurant" ADD CONSTRAINT "PosOrderPosRestaurant_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "restaurant_table"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosRestaurant" ADD CONSTRAINT "PosOrderLinePosRestaurant_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosRestaurant" ADD CONSTRAINT "PosOrderLinePosRestaurant_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "restaurant_order_course"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPresetPosRestaurant" ADD CONSTRAINT "PosPresetPosRestaurant_pos_preset_id_fkey" FOREIGN KEY ("pos_preset_id") REFERENCES "PosPreset"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "restaurant_table" ADD CONSTRAINT "restaurant_table_parent_side_check" CHECK ("parent_side" IS NULL OR "parent_side" IN ('left', 'right', 'top', 'bottom'));
ALTER TABLE "PosConfigPosRestaurant" ADD CONSTRAINT "PosConfigPosRestaurant_default_screen_check" CHECK ("default_screen" IS NULL OR "default_screen" IN ('tables', 'register'));
