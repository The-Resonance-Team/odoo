-- Slice S7, addon `lunch`: lunch.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "LunchAlert" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "cron_id" BIGINT NOT NULL,
    "fri" BOOLEAN,
    "message" JSONB NOT NULL,
    "mode" TEXT,
    "mon" BOOLEAN,
    "name" JSONB NOT NULL,
    "notification_time" DOUBLE PRECISION,
    "recipients" TEXT,
    "sat" BOOLEAN,
    "sun" BOOLEAN,
    "thu" BOOLEAN,
    "tue" BOOLEAN,
    "tz" TEXT NOT NULL,
    "until" DATE,
    "wed" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchAlert_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchCashmove" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "date" DATE NOT NULL,
    "description" TEXT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchCashmove_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchLocation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "address" TEXT,
    "company_id" BIGINT,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchLocation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchOrder" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "category_id" BIGINT,
    "company_id" BIGINT,
    "currency_id" BIGINT,
    "date" DATE NOT NULL,
    "display_toppings" TEXT,
    "lunch_location_id" BIGINT,
    "note" TEXT,
    "notified" BOOLEAN,
    "price" DECIMAL,
    "product_id" BIGINT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "state" TEXT,
    "supplier_id" BIGINT,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchOrder_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchProduct" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "category_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "description" JSONB,
    "name" JSONB NOT NULL,
    "new_until" DATE,
    "price" DECIMAL NOT NULL,
    "supplier_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchProduct_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchProductCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchProductCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchSupplier" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "automatic_email_time" DOUBLE PRECISION NOT NULL,
    "company_id" BIGINT,
    "cron_id" BIGINT NOT NULL,
    "delivery" TEXT,
    "fri" BOOLEAN,
    "mon" BOOLEAN,
    "partner_id" BIGINT NOT NULL,
    "recurrency_end_date" DATE,
    "responsible_id" BIGINT,
    "sat" BOOLEAN,
    "send_by" TEXT,
    "sun" BOOLEAN,
    "thu" BOOLEAN,
    "topping_label_1" TEXT NOT NULL,
    "topping_label_2" TEXT NOT NULL,
    "topping_label_3" TEXT NOT NULL,
    "topping_quantity_1" TEXT NOT NULL,
    "topping_quantity_2" TEXT NOT NULL,
    "topping_quantity_3" TEXT NOT NULL,
    "tue" BOOLEAN,
    "tz" TEXT NOT NULL,
    "wed" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchSupplier_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchTopping" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "name" TEXT NOT NULL,
    "price" DECIMAL NOT NULL,
    "supplier_id" BIGINT,
    "topping_category" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LunchTopping_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LunchAlertLunchLocation" (
    "lunch_alert_id" BIGINT NOT NULL,
    "lunch_location_id" BIGINT NOT NULL,

    CONSTRAINT "LunchAlertLunchLocation_pkey" PRIMARY KEY ("lunch_alert_id","lunch_location_id")
);


-- CreateTable
CREATE TABLE "LunchLocationLunchSupplier" (
    "lunch_supplier_id" BIGINT NOT NULL,
    "lunch_location_id" BIGINT NOT NULL,

    CONSTRAINT "LunchLocationLunchSupplier_pkey" PRIMARY KEY ("lunch_supplier_id","lunch_location_id")
);


-- CreateTable
CREATE TABLE "LunchOrderTopping" (
    "order_id" BIGINT NOT NULL,
    "topping_id" BIGINT NOT NULL,

    CONSTRAINT "LunchOrderTopping_pkey" PRIMARY KEY ("order_id","topping_id")
);


-- CreateTable
CREATE TABLE "LunchProductFavoriteUser" (
    "product_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "LunchProductFavoriteUser_pkey" PRIMARY KEY ("product_id","user_id")
);


-- CreateTable
CREATE TABLE "UserLunch" (
    "user_id" BIGINT NOT NULL,
    "last_lunch_location_id" BIGINT,

    CONSTRAINT "UserLunch_pkey" PRIMARY KEY ("user_id")
);


-- CreateTable
CREATE TABLE "CompanyLunch" (
    "company_id" BIGINT NOT NULL,
    "lunch_minimum_threshold" DOUBLE PRECISION,
    "lunch_notify_message" JSONB,

    CONSTRAINT "CompanyLunch_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "LunchAlert_cron_id_idx" ON "LunchAlert"("cron_id");


-- CreateIndex
CREATE INDEX "LunchCashmove_currency_id_idx" ON "LunchCashmove"("currency_id");


-- CreateIndex
CREATE INDEX "LunchCashmove_user_id_idx" ON "LunchCashmove"("user_id");


-- CreateIndex
CREATE INDEX "LunchLocation_company_id_idx" ON "LunchLocation"("company_id");


-- CreateIndex
CREATE INDEX "lunch_order__user_product_date" ON "LunchOrder"("user_id", "product_id", "date");


-- CreateIndex
CREATE INDEX "LunchOrder_category_id_idx" ON "LunchOrder"("category_id");


-- CreateIndex
CREATE INDEX "LunchOrder_company_id_idx" ON "LunchOrder"("company_id");


-- CreateIndex
CREATE INDEX "LunchOrder_currency_id_idx" ON "LunchOrder"("currency_id");


-- CreateIndex
CREATE INDEX "LunchOrder_lunch_location_id_idx" ON "LunchOrder"("lunch_location_id");


-- CreateIndex
CREATE INDEX "LunchOrder_product_id_idx" ON "LunchOrder"("product_id");


-- CreateIndex
CREATE INDEX "LunchOrder_state_idx" ON "LunchOrder"("state");


-- CreateIndex
CREATE INDEX "LunchOrder_supplier_id_idx" ON "LunchOrder"("supplier_id");


-- CreateIndex
CREATE INDEX "LunchProduct_category_id_idx" ON "LunchProduct"("category_id");


-- CreateIndex
CREATE INDEX "LunchProduct_company_id_idx" ON "LunchProduct"("company_id");


-- CreateIndex
CREATE INDEX "LunchProduct_supplier_id_idx" ON "LunchProduct"("supplier_id");


-- CreateIndex
CREATE INDEX "LunchProductCategory_company_id_idx" ON "LunchProductCategory"("company_id");


-- CreateIndex
CREATE INDEX "LunchSupplier_company_id_idx" ON "LunchSupplier"("company_id");


-- CreateIndex
CREATE INDEX "LunchSupplier_cron_id_idx" ON "LunchSupplier"("cron_id");


-- CreateIndex
CREATE INDEX "LunchSupplier_partner_id_idx" ON "LunchSupplier"("partner_id");


-- CreateIndex
CREATE INDEX "LunchSupplier_responsible_id_idx" ON "LunchSupplier"("responsible_id");


-- CreateIndex
CREATE INDEX "LunchTopping_company_id_idx" ON "LunchTopping"("company_id");


-- CreateIndex
CREATE INDEX "LunchTopping_supplier_id_idx" ON "LunchTopping"("supplier_id");


-- CreateIndex
CREATE INDEX "LunchAlertLunchLocation_lunch_location_id_lunch_alert_id_idx" ON "LunchAlertLunchLocation"("lunch_location_id", "lunch_alert_id");


-- CreateIndex
CREATE INDEX "LunchLocationLunchSupplier_lunch_location_id_lunch_supplier_idx" ON "LunchLocationLunchSupplier"("lunch_location_id", "lunch_supplier_id");


-- CreateIndex
CREATE INDEX "LunchOrderTopping_topping_id_order_id_idx" ON "LunchOrderTopping"("topping_id", "order_id");


-- CreateIndex
CREATE INDEX "LunchProductFavoriteUser_user_id_product_id_idx" ON "LunchProductFavoriteUser"("user_id", "product_id");


-- CreateIndex
CREATE INDEX "UserLunch_last_lunch_location_id_idx" ON "UserLunch"("last_lunch_location_id");


-- AddForeignKey
ALTER TABLE "LunchAlert" ADD CONSTRAINT "LunchAlert_cron_id_fkey" FOREIGN KEY ("cron_id") REFERENCES "CronJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchCashmove" ADD CONSTRAINT "LunchCashmove_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchCashmove" ADD CONSTRAINT "LunchCashmove_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchLocation" ADD CONSTRAINT "LunchLocation_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "LunchProductCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_lunch_location_id_fkey" FOREIGN KEY ("lunch_location_id") REFERENCES "LunchLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "LunchProduct"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "LunchSupplier"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProduct" ADD CONSTRAINT "LunchProduct_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "LunchProductCategory"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProduct" ADD CONSTRAINT "LunchProduct_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProduct" ADD CONSTRAINT "LunchProduct_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "LunchSupplier"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProductCategory" ADD CONSTRAINT "LunchProductCategory_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_cron_id_fkey" FOREIGN KEY ("cron_id") REFERENCES "CronJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchTopping" ADD CONSTRAINT "LunchTopping_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchTopping" ADD CONSTRAINT "LunchTopping_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "LunchSupplier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchAlertLunchLocation" ADD CONSTRAINT "LunchAlertLunchLocation_lunch_alert_id_fkey" FOREIGN KEY ("lunch_alert_id") REFERENCES "LunchAlert"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchAlertLunchLocation" ADD CONSTRAINT "LunchAlertLunchLocation_lunch_location_id_fkey" FOREIGN KEY ("lunch_location_id") REFERENCES "LunchLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchLocationLunchSupplier" ADD CONSTRAINT "LunchLocationLunchSupplier_lunch_supplier_id_fkey" FOREIGN KEY ("lunch_supplier_id") REFERENCES "LunchSupplier"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchLocationLunchSupplier" ADD CONSTRAINT "LunchLocationLunchSupplier_lunch_location_id_fkey" FOREIGN KEY ("lunch_location_id") REFERENCES "LunchLocation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrderTopping" ADD CONSTRAINT "LunchOrderTopping_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "LunchOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchOrderTopping" ADD CONSTRAINT "LunchOrderTopping_topping_id_fkey" FOREIGN KEY ("topping_id") REFERENCES "LunchTopping"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProductFavoriteUser" ADD CONSTRAINT "LunchProductFavoriteUser_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "LunchProduct"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LunchProductFavoriteUser" ADD CONSTRAINT "LunchProductFavoriteUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserLunch" ADD CONSTRAINT "UserLunch_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserLunch" ADD CONSTRAINT "UserLunch_last_lunch_location_id_fkey" FOREIGN KEY ("last_lunch_location_id") REFERENCES "LunchLocation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyLunch" ADD CONSTRAINT "CompanyLunch_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "LunchAlert" ADD CONSTRAINT "LunchAlert_message_object_check" CHECK ("message" IS NULL OR jsonb_typeof("message") = 'object');
ALTER TABLE "LunchAlert" ADD CONSTRAINT "LunchAlert_mode_check" CHECK ("mode" IS NULL OR "mode" IN ('alert', 'chat'));
ALTER TABLE "LunchAlert" ADD CONSTRAINT "LunchAlert_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "LunchAlert" ADD CONSTRAINT "LunchAlert_recipients_check" CHECK ("recipients" IS NULL OR "recipients" IN ('everyone', 'last_week', 'last_month', 'last_year'));
ALTER TABLE "LunchOrder" ADD CONSTRAINT "LunchOrder_state_check" CHECK ("state" IS NULL OR "state" IN ('new', 'ordered', 'sent', 'confirmed', 'cancelled'));
ALTER TABLE "LunchProduct" ADD CONSTRAINT "LunchProduct_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "LunchProduct" ADD CONSTRAINT "LunchProduct_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "LunchProductCategory" ADD CONSTRAINT "LunchProductCategory_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_delivery_check" CHECK ("delivery" IS NULL OR "delivery" IN ('delivery', 'no_delivery'));
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_send_by_check" CHECK ("send_by" IS NULL OR "send_by" IN ('phone', 'mail'));
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_topping_quantity_1_check" CHECK ("topping_quantity_1" IS NULL OR "topping_quantity_1" IN ('0_more', '1_more', '1'));
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_topping_quantity_2_check" CHECK ("topping_quantity_2" IS NULL OR "topping_quantity_2" IN ('0_more', '1_more', '1'));
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "LunchSupplier_topping_quantity_3_check" CHECK ("topping_quantity_3" IS NULL OR "topping_quantity_3" IN ('0_more', '1_more', '1'));
ALTER TABLE "CompanyLunch" ADD CONSTRAINT "CompanyLunch_lunch_notify_message_object_check" CHECK ("lunch_notify_message" IS NULL OR jsonb_typeof("lunch_notify_message") = 'object');
ALTER TABLE "LunchAlert" ADD CONSTRAINT "lunch_alert__notification_time_range" CHECK (notification_time >= 0 AND notification_time <= 24);
ALTER TABLE "LunchSupplier" ADD CONSTRAINT "lunch_supplier__automatic_email_time_range" CHECK (automatic_email_time >= 0 AND automatic_email_time <= 24);
