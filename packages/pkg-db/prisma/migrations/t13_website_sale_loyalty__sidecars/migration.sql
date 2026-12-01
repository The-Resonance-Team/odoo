-- Slice S19, addon `website_sale_loyalty`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "LoyaltyProgramWebsiteSaleLoyalty" (
    "loyalty_program_id" BIGINT NOT NULL,
    "ecommerce_ok" BOOLEAN,

    CONSTRAINT "LoyaltyProgramWebsiteSaleLoyalty_pkey" PRIMARY KEY ("loyalty_program_id")
);


-- CreateTable
CREATE TABLE "LoyaltyRuleWebsiteSaleLoyalty" (
    "loyalty_rule_id" BIGINT NOT NULL,
    "website_id" BIGINT,

    CONSTRAINT "LoyaltyRuleWebsiteSaleLoyalty_pkey" PRIMARY KEY ("loyalty_rule_id")
);


-- CreateTable
CREATE TABLE "sale_order_disabled_auto_rewards_rel" (
    "sale_order_id" BIGINT NOT NULL,
    "loyalty_reward_id" BIGINT NOT NULL,

    CONSTRAINT "sale_order_disabled_auto_rewards_rel_pkey" PRIMARY KEY ("sale_order_id","loyalty_reward_id")
);


-- CreateIndex
CREATE INDEX "LoyaltyRuleWebsiteSaleLoyalty_website_id_idx" ON "LoyaltyRuleWebsiteSaleLoyalty"("website_id");


-- CreateIndex
CREATE INDEX "sale_order_disabled_auto_rewards_rel_loyalty_reward_id_sale_idx" ON "sale_order_disabled_auto_rewards_rel"("loyalty_reward_id", "sale_order_id");


-- AddForeignKey
ALTER TABLE "LoyaltyProgramWebsiteSaleLoyalty" ADD CONSTRAINT "LoyaltyProgramWebsiteSaleLoyalty_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRuleWebsiteSaleLoyalty" ADD CONSTRAINT "LoyaltyRuleWebsiteSaleLoyalty_loyalty_rule_id_fkey" FOREIGN KEY ("loyalty_rule_id") REFERENCES "LoyaltyRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRuleWebsiteSaleLoyalty" ADD CONSTRAINT "LoyaltyRuleWebsiteSaleLoyalty_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_disabled_auto_rewards_rel" ADD CONSTRAINT "sale_order_disabled_auto_rewards_rel_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sale_order_disabled_auto_rewards_rel" ADD CONSTRAINT "sale_order_disabled_auto_rewards_rel_loyalty_reward_id_fkey" FOREIGN KEY ("loyalty_reward_id") REFERENCES "LoyaltyReward"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

