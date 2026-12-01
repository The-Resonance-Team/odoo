-- Slice S15, addon `sale_loyalty`: order loyalty.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S15".

-- CreateTable
CREATE TABLE "sale_order_coupon_points" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "coupon_id" BIGINT NOT NULL,
    "order_id" BIGINT NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "sale_order_coupon_points_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "loyalty_card_sale_order_rel" (
    "sale_order_id" BIGINT NOT NULL,
    "loyalty_card_id" BIGINT NOT NULL,

    CONSTRAINT "loyalty_card_sale_order_rel_pkey" PRIMARY KEY ("sale_order_id","loyalty_card_id")
);


-- CreateTable
CREATE TABLE "loyalty_rule_sale_order_rel" (
    "sale_order_id" BIGINT NOT NULL,
    "loyalty_rule_id" BIGINT NOT NULL,

    CONSTRAINT "loyalty_rule_sale_order_rel_pkey" PRIMARY KEY ("sale_order_id","loyalty_rule_id")
);


-- CreateTable
CREATE TABLE "LoyaltyCardSaleLoyalty" (
    "loyalty_card_id" BIGINT NOT NULL,
    "order_id" BIGINT,

    CONSTRAINT "LoyaltyCardSaleLoyalty_pkey" PRIMARY KEY ("loyalty_card_id")
);


-- CreateTable
CREATE TABLE "LoyaltyProgramSaleLoyalty" (
    "loyalty_program_id" BIGINT NOT NULL,
    "sale_ok" BOOLEAN,

    CONSTRAINT "LoyaltyProgramSaleLoyalty_pkey" PRIMARY KEY ("loyalty_program_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineSaleLoyalty" (
    "sale_order_line_id" BIGINT NOT NULL,
    "coupon_id" BIGINT,
    "points_cost" DOUBLE PRECISION,
    "reward_id" BIGINT,
    "reward_identifier_code" TEXT,

    CONSTRAINT "SaleOrderLineSaleLoyalty_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "sale_order_coupon_points_coupon_id_idx" ON "sale_order_coupon_points"("coupon_id");


-- CreateIndex
CREATE UNIQUE INDEX "sale_order_coupon_points__order_coupon_unique" ON "sale_order_coupon_points"("order_id", "coupon_id");


-- CreateIndex
CREATE INDEX "loyalty_card_sale_order_rel_loyalty_card_id_sale_order_id_idx" ON "loyalty_card_sale_order_rel"("loyalty_card_id", "sale_order_id");


-- CreateIndex
CREATE INDEX "loyalty_rule_sale_order_rel_loyalty_rule_id_sale_order_id_idx" ON "loyalty_rule_sale_order_rel"("loyalty_rule_id", "sale_order_id");


-- CreateIndex
CREATE INDEX "LoyaltyCardSaleLoyalty_order_id_idx" ON "LoyaltyCardSaleLoyalty"("order_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleLoyalty_coupon_id_idx" ON "SaleOrderLineSaleLoyalty"("coupon_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineSaleLoyalty_reward_id_idx" ON "SaleOrderLineSaleLoyalty"("reward_id");


-- AddForeignKey
ALTER TABLE "sale_order_coupon_points" ADD CONSTRAINT "sale_order_coupon_points_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_coupon_points" ADD CONSTRAINT "sale_order_coupon_points_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "loyalty_card_sale_order_rel" ADD CONSTRAINT "loyalty_card_sale_order_rel_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "loyalty_card_sale_order_rel" ADD CONSTRAINT "loyalty_card_sale_order_rel_loyalty_card_id_fkey" FOREIGN KEY ("loyalty_card_id") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "loyalty_rule_sale_order_rel" ADD CONSTRAINT "loyalty_rule_sale_order_rel_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "loyalty_rule_sale_order_rel" ADD CONSTRAINT "loyalty_rule_sale_order_rel_loyalty_rule_id_fkey" FOREIGN KEY ("loyalty_rule_id") REFERENCES "LoyaltyRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCardSaleLoyalty" ADD CONSTRAINT "LoyaltyCardSaleLoyalty_loyalty_card_id_fkey" FOREIGN KEY ("loyalty_card_id") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCardSaleLoyalty" ADD CONSTRAINT "LoyaltyCardSaleLoyalty_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sale_order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramSaleLoyalty" ADD CONSTRAINT "LoyaltyProgramSaleLoyalty_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleLoyalty" ADD CONSTRAINT "SaleOrderLineSaleLoyalty_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleLoyalty" ADD CONSTRAINT "SaleOrderLineSaleLoyalty_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "LoyaltyCard"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineSaleLoyalty" ADD CONSTRAINT "SaleOrderLineSaleLoyalty_reward_id_fkey" FOREIGN KEY ("reward_id") REFERENCES "LoyaltyReward"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

