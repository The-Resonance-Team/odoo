-- Slice S20, addon `event_booth_sale`: booth sales.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "event_booth_registration" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "contact_email" TEXT,
    "contact_name" TEXT,
    "contact_phone" TEXT,
    "event_booth_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "sale_order_line_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_booth_registration_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineEventBoothSale" (
    "sale_order_line_id" BIGINT NOT NULL,
    "event_booth_category_id" BIGINT,

    CONSTRAINT "SaleOrderLineEventBoothSale_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateTable
CREATE TABLE "EventBoothEventBoothSale" (
    "event_booth_id" BIGINT NOT NULL,
    "is_paid" BOOLEAN,
    "sale_order_id" BIGINT,
    "sale_order_line_id" BIGINT,

    CONSTRAINT "EventBoothEventBoothSale_pkey" PRIMARY KEY ("event_booth_id")
);


-- CreateTable
CREATE TABLE "EventBoothCategoryEventBoothSale" (
    "event_booth_category_id" BIGINT NOT NULL,
    "price" DECIMAL,
    "product_id" BIGINT NOT NULL,

    CONSTRAINT "EventBoothCategoryEventBoothSale_pkey" PRIMARY KEY ("event_booth_category_id")
);


-- CreateTable
CREATE TABLE "EventTypeBoothEventBoothSale" (
    "event_type_booth_id" BIGINT NOT NULL,
    "price" DECIMAL,

    CONSTRAINT "EventTypeBoothEventBoothSale_pkey" PRIMARY KEY ("event_type_booth_id")
);


-- CreateIndex
CREATE INDEX "event_booth_registration_event_booth_id_idx" ON "event_booth_registration"("event_booth_id");


-- CreateIndex
CREATE INDEX "event_booth_registration_partner_id_idx" ON "event_booth_registration"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "event_booth_registration__unique_registration" ON "event_booth_registration"("sale_order_line_id", "event_booth_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineEventBoothSale_event_booth_category_id_idx" ON "SaleOrderLineEventBoothSale"("event_booth_category_id");


-- CreateIndex
CREATE INDEX "EventBoothEventBoothSale_sale_order_id_idx" ON "EventBoothEventBoothSale"("sale_order_id");


-- CreateIndex
CREATE INDEX "EventBoothEventBoothSale_sale_order_line_id_idx" ON "EventBoothEventBoothSale"("sale_order_line_id");


-- CreateIndex
CREATE INDEX "EventBoothCategoryEventBoothSale_product_id_idx" ON "EventBoothCategoryEventBoothSale"("product_id");


-- AddForeignKey
ALTER TABLE "event_booth_registration" ADD CONSTRAINT "event_booth_registration_event_booth_id_fkey" FOREIGN KEY ("event_booth_id") REFERENCES "EventBooth"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_booth_registration" ADD CONSTRAINT "event_booth_registration_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_booth_registration" ADD CONSTRAINT "event_booth_registration_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventBoothSale" ADD CONSTRAINT "SaleOrderLineEventBoothSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventBoothSale" ADD CONSTRAINT "SaleOrderLineEventBoothSale_event_booth_category_id_fkey" FOREIGN KEY ("event_booth_category_id") REFERENCES "EventBoothCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothEventBoothSale" ADD CONSTRAINT "EventBoothEventBoothSale_event_booth_id_fkey" FOREIGN KEY ("event_booth_id") REFERENCES "EventBooth"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothEventBoothSale" ADD CONSTRAINT "EventBoothEventBoothSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothEventBoothSale" ADD CONSTRAINT "EventBoothEventBoothSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothCategoryEventBoothSale" ADD CONSTRAINT "EventBoothCategoryEventBoothSale_event_booth_category_id_fkey" FOREIGN KEY ("event_booth_category_id") REFERENCES "EventBoothCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothCategoryEventBoothSale" ADD CONSTRAINT "EventBoothCategoryEventBoothSale_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeBoothEventBoothSale" ADD CONSTRAINT "EventTypeBoothEventBoothSale_event_type_booth_id_fkey" FOREIGN KEY ("event_type_booth_id") REFERENCES "EventTypeBooth"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

