-- Slice S6, addon `loyalty`: loyalty.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S6".

-- CreateTable
CREATE TABLE "LoyaltyCard" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT NOT NULL,
    "company_id" BIGINT,
    "expiration_date" DATE,
    "partner_id" BIGINT,
    "program_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyCard_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyHistory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "card_id" BIGINT NOT NULL,
    "description" TEXT NOT NULL,
    "expiration_date" DATE,
    "issued" DOUBLE PRECISION,
    "linked_loyalty_history_id" BIGINT,
    "order_id" BIGINT,
    "order_model" TEXT,
    "points_changed_date" TIMESTAMPTZ(6) NOT NULL,
    "used" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyHistory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyMail" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "mail_template_id" BIGINT NOT NULL,
    "points" DOUBLE PRECISION,
    "program_id" BIGINT NOT NULL,
    "trigger" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyMail_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyProgram" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "applies_on" TEXT NOT NULL,
    "company_id" BIGINT,
    "currency_id" BIGINT NOT NULL,
    "date_from" DATE,
    "date_to" DATE,
    "expire_after" INTEGER,
    "limit_usage" BOOLEAN,
    "max_usage" INTEGER,
    "name" JSONB NOT NULL,
    "once_per_user" BOOLEAN,
    "portal_point_name" JSONB,
    "portal_visible" BOOLEAN,
    "program_type" TEXT NOT NULL,
    "sequence" INTEGER,
    "trigger" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyProgram_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyReward" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "clear_wallet" BOOLEAN,
    "company_id" BIGINT,
    "description" JSONB NOT NULL,
    "discount" DOUBLE PRECISION,
    "discount_applicability" TEXT,
    "discount_line_product_id" BIGINT,
    "discount_max_amount" DECIMAL,
    "discount_mode" TEXT NOT NULL,
    "discount_product_category_id" BIGINT,
    "discount_product_domain" TEXT,
    "discount_product_tag_id" BIGINT,
    "program_id" BIGINT NOT NULL,
    "required_points" DOUBLE PRECISION,
    "reward_product_id" BIGINT,
    "reward_product_qty" INTEGER,
    "reward_product_tag_id" BIGINT,
    "reward_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyReward_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT,
    "company_id" BIGINT,
    "minimum_amount" DECIMAL,
    "minimum_amount_tax_mode" TEXT NOT NULL,
    "minimum_qty" INTEGER,
    "mode" TEXT,
    "product_category_id" BIGINT,
    "product_domain" TEXT,
    "product_tag_id" BIGINT,
    "program_id" BIGINT NOT NULL,
    "reward_point_amount" DOUBLE PRECISION,
    "reward_point_mode" TEXT NOT NULL,
    "reward_point_split" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LoyaltyRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LoyaltyProgramProductPricelist" (
    "loyalty_program_id" BIGINT NOT NULL,
    "product_pricelist_id" BIGINT NOT NULL,

    CONSTRAINT "LoyaltyProgramProductPricelist_pkey" PRIMARY KEY ("loyalty_program_id","product_pricelist_id")
);


-- CreateTable
CREATE TABLE "LoyaltyProgramResPartner" (
    "loyalty_program_id" BIGINT NOT NULL,
    "res_partner_id" BIGINT NOT NULL,

    CONSTRAINT "LoyaltyProgramResPartner_pkey" PRIMARY KEY ("loyalty_program_id","res_partner_id")
);


-- CreateTable
CREATE TABLE "LoyaltyRewardProductProduct" (
    "loyalty_reward_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "LoyaltyRewardProductProduct_pkey" PRIMARY KEY ("loyalty_reward_id","product_product_id")
);


-- CreateTable
CREATE TABLE "LoyaltyRuleProductProduct" (
    "loyalty_rule_id" BIGINT NOT NULL,
    "product_product_id" BIGINT NOT NULL,

    CONSTRAINT "LoyaltyRuleProductProduct_pkey" PRIMARY KEY ("loyalty_rule_id","product_product_id")
);


-- CreateIndex
CREATE INDEX "LoyaltyCard_company_id_idx" ON "LoyaltyCard"("company_id");


-- CreateIndex
CREATE INDEX "LoyaltyCard_partner_id_idx" ON "LoyaltyCard"("partner_id");


-- CreateIndex
CREATE INDEX "LoyaltyCard_program_id_idx" ON "LoyaltyCard"("program_id");


-- CreateIndex
CREATE UNIQUE INDEX "loyalty_card__card_code_unique" ON "LoyaltyCard"("code");


-- CreateIndex
CREATE INDEX "LoyaltyHistory_card_id_idx" ON "LoyaltyHistory"("card_id");


-- CreateIndex
CREATE INDEX "LoyaltyHistory_expiration_date_idx" ON "LoyaltyHistory"("expiration_date");


-- CreateIndex
CREATE INDEX "LoyaltyHistory_linked_loyalty_history_id_idx" ON "LoyaltyHistory"("linked_loyalty_history_id");


-- CreateIndex
CREATE INDEX "LoyaltyMail_mail_template_id_idx" ON "LoyaltyMail"("mail_template_id");


-- CreateIndex
CREATE INDEX "LoyaltyMail_program_id_idx" ON "LoyaltyMail"("program_id");


-- CreateIndex
CREATE INDEX "LoyaltyProgram_company_id_idx" ON "LoyaltyProgram"("company_id");


-- CreateIndex
CREATE INDEX "LoyaltyProgram_currency_id_idx" ON "LoyaltyProgram"("currency_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_company_id_idx" ON "LoyaltyReward"("company_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_discount_line_product_id_idx" ON "LoyaltyReward"("discount_line_product_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_discount_product_category_id_idx" ON "LoyaltyReward"("discount_product_category_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_discount_product_tag_id_idx" ON "LoyaltyReward"("discount_product_tag_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_program_id_idx" ON "LoyaltyReward"("program_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_reward_product_id_idx" ON "LoyaltyReward"("reward_product_id");


-- CreateIndex
CREATE INDEX "LoyaltyReward_reward_product_tag_id_idx" ON "LoyaltyReward"("reward_product_tag_id");


-- CreateIndex
CREATE INDEX "LoyaltyRule_company_id_idx" ON "LoyaltyRule"("company_id");


-- CreateIndex
CREATE INDEX "LoyaltyRule_product_category_id_idx" ON "LoyaltyRule"("product_category_id");


-- CreateIndex
CREATE INDEX "LoyaltyRule_product_tag_id_idx" ON "LoyaltyRule"("product_tag_id");


-- CreateIndex
CREATE INDEX "LoyaltyRule_program_id_idx" ON "LoyaltyRule"("program_id");


-- CreateIndex
CREATE INDEX "LoyaltyProgramProductPricelist_product_pricelist_id_loyalty_idx" ON "LoyaltyProgramProductPricelist"("product_pricelist_id", "loyalty_program_id");


-- CreateIndex
CREATE INDEX "LoyaltyProgramResPartner_res_partner_id_loyalty_program_id_idx" ON "LoyaltyProgramResPartner"("res_partner_id", "loyalty_program_id");


-- CreateIndex
CREATE INDEX "LoyaltyRewardProductProduct_product_product_id_loyalty_rewa_idx" ON "LoyaltyRewardProductProduct"("product_product_id", "loyalty_reward_id");


-- CreateIndex
CREATE INDEX "LoyaltyRuleProductProduct_product_product_id_loyalty_rule_i_idx" ON "LoyaltyRuleProductProduct"("product_product_id", "loyalty_rule_id");


-- AddForeignKey
ALTER TABLE "LoyaltyCard" ADD CONSTRAINT "LoyaltyCard_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCard" ADD CONSTRAINT "LoyaltyCard_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCard" ADD CONSTRAINT "LoyaltyCard_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyHistory" ADD CONSTRAINT "LoyaltyHistory_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyHistory" ADD CONSTRAINT "LoyaltyHistory_linked_loyalty_history_id_fkey" FOREIGN KEY ("linked_loyalty_history_id") REFERENCES "LoyaltyHistory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyMail" ADD CONSTRAINT "LoyaltyMail_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyMail" ADD CONSTRAINT "LoyaltyMail_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_discount_line_product_id_fkey" FOREIGN KEY ("discount_line_product_id") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_discount_product_category_id_fkey" FOREIGN KEY ("discount_product_category_id") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_discount_product_tag_id_fkey" FOREIGN KEY ("discount_product_tag_id") REFERENCES "ProductTag"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_reward_product_id_fkey" FOREIGN KEY ("reward_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_reward_product_tag_id_fkey" FOREIGN KEY ("reward_product_tag_id") REFERENCES "ProductTag"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_product_category_id_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_product_tag_id_fkey" FOREIGN KEY ("product_tag_id") REFERENCES "ProductTag"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramProductPricelist" ADD CONSTRAINT "LoyaltyProgramProductPricelist_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramProductPricelist" ADD CONSTRAINT "LoyaltyProgramProductPricelist_product_pricelist_id_fkey" FOREIGN KEY ("product_pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramResPartner" ADD CONSTRAINT "LoyaltyProgramResPartner_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramResPartner" ADD CONSTRAINT "LoyaltyProgramResPartner_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRewardProductProduct" ADD CONSTRAINT "LoyaltyRewardProductProduct_loyalty_reward_id_fkey" FOREIGN KEY ("loyalty_reward_id") REFERENCES "LoyaltyReward"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRewardProductProduct" ADD CONSTRAINT "LoyaltyRewardProductProduct_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRuleProductProduct" ADD CONSTRAINT "LoyaltyRuleProductProduct_loyalty_rule_id_fkey" FOREIGN KEY ("loyalty_rule_id") REFERENCES "LoyaltyRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRuleProductProduct" ADD CONSTRAINT "LoyaltyRuleProductProduct_product_product_id_fkey" FOREIGN KEY ("product_product_id") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "LoyaltyMail" ADD CONSTRAINT "LoyaltyMail_trigger_check" CHECK ("trigger" IS NULL OR "trigger" IN ('create', 'points_reach'));
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_applies_on_check" CHECK ("applies_on" IS NULL OR "applies_on" IN ('current', 'future', 'both'));
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_portal_point_name_object_check" CHECK ("portal_point_name" IS NULL OR jsonb_typeof("portal_point_name") = 'object');
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_program_type_check" CHECK ("program_type" IS NULL OR "program_type" IN ('coupons', 'gift_card', 'loyalty', 'promotion', 'ewallet', 'promo_code', 'buy_x_get_y', 'next_order_coupons'));
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "LoyaltyProgram_trigger_check" CHECK ("trigger" IS NULL OR "trigger" IN ('auto', 'with_code'));
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "LoyaltyReward_discount_applicability_check" CHECK ("discount_applicability" IS NULL OR "discount_applicability" IN ('order', 'cheapest', 'specific'));
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_minimum_amount_tax_mode_check" CHECK ("minimum_amount_tax_mode" IS NULL OR "minimum_amount_tax_mode" IN ('incl', 'excl'));
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "LoyaltyRule_mode_check" CHECK ("mode" IS NULL OR "mode" IN ('auto', 'with_code'));
ALTER TABLE "LoyaltyHistory" ADD CONSTRAINT "loyalty_history__issued_or_used" CHECK (issued = 0 OR used = 0);
ALTER TABLE "LoyaltyHistory" ADD CONSTRAINT "loyalty_history__issued_and_used_positive" CHECK (issued >= 0 AND used >= 0);
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "loyalty_program__check_max_usage" CHECK (limit_usage IS NOT TRUE OR max_usage > 0);
ALTER TABLE "LoyaltyProgram" ADD CONSTRAINT "loyalty_program__check_expire_after" CHECK (expire_after >= 0);
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "loyalty_reward__required_points_positive" CHECK (required_points > 0);
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "loyalty_reward__product_qty_positive" CHECK (reward_type <> 'product' OR reward_product_qty > 0);
ALTER TABLE "LoyaltyReward" ADD CONSTRAINT "loyalty_reward__discount_positive" CHECK (reward_type <> 'discount' OR discount > 0);
ALTER TABLE "LoyaltyRule" ADD CONSTRAINT "loyalty_rule__reward_point_amount_positive" CHECK (reward_point_amount > 0);
