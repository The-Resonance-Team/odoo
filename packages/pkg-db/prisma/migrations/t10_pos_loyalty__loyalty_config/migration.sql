-- Slice S18, addon `pos_loyalty`: loyalty config.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "loyalty_program_pos_config_rel" (
    "loyalty_program_id" BIGINT NOT NULL,
    "pos_config_id" BIGINT NOT NULL,

    CONSTRAINT "loyalty_program_pos_config_rel_pkey" PRIMARY KEY ("loyalty_program_id","pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderPosLoyalty" (
    "pos_order_id" BIGINT NOT NULL,
    "active_payment_programs" JSONB,
    "active_rewards" JSONB,
    "applied_codes" JSONB,
    "disabled_program_ids" JSONB,

    CONSTRAINT "PosOrderPosLoyalty_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosOrderLinePosLoyalty" (
    "pos_order_line_id" BIGINT NOT NULL,
    "card_id" BIGINT,
    "gift_card_vals" JSONB,
    "is_reward_line" BOOLEAN,
    "points_cost" DOUBLE PRECISION,
    "reward_id" BIGINT,

    CONSTRAINT "PosOrderLinePosLoyalty_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateTable
CREATE TABLE "LoyaltyCardPosLoyalty" (
    "loyalty_card_id" BIGINT NOT NULL,
    "source_pos_order_id" BIGINT,

    CONSTRAINT "LoyaltyCardPosLoyalty_pkey" PRIMARY KEY ("loyalty_card_id")
);


-- CreateTable
CREATE TABLE "LoyaltyMailPosLoyalty" (
    "loyalty_mail_id" BIGINT NOT NULL,
    "pos_report_print_id" BIGINT,

    CONSTRAINT "LoyaltyMailPosLoyalty_pkey" PRIMARY KEY ("loyalty_mail_id")
);


-- CreateTable
CREATE TABLE "LoyaltyProgramPosLoyalty" (
    "loyalty_program_id" BIGINT NOT NULL,
    "pos_ok" BOOLEAN,

    CONSTRAINT "LoyaltyProgramPosLoyalty_pkey" PRIMARY KEY ("loyalty_program_id")
);


-- CreateTable
CREATE TABLE "LoyaltyRulePosLoyalty" (
    "loyalty_rule_id" BIGINT NOT NULL,
    "promo_barcode" TEXT,

    CONSTRAINT "LoyaltyRulePosLoyalty_pkey" PRIMARY KEY ("loyalty_rule_id")
);


-- CreateIndex
CREATE INDEX "loyalty_program_pos_config_rel_pos_config_id_loyalty_progra_idx" ON "loyalty_program_pos_config_rel"("pos_config_id", "loyalty_program_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosLoyalty_card_id_idx" ON "PosOrderLinePosLoyalty"("card_id");


-- CreateIndex
CREATE INDEX "PosOrderLinePosLoyalty_reward_id_idx" ON "PosOrderLinePosLoyalty"("reward_id");


-- CreateIndex
CREATE INDEX "LoyaltyCardPosLoyalty_source_pos_order_id_idx" ON "LoyaltyCardPosLoyalty"("source_pos_order_id");


-- CreateIndex
CREATE INDEX "LoyaltyMailPosLoyalty_pos_report_print_id_idx" ON "LoyaltyMailPosLoyalty"("pos_report_print_id");


-- AddForeignKey
ALTER TABLE "loyalty_program_pos_config_rel" ADD CONSTRAINT "loyalty_program_pos_config_rel_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "loyalty_program_pos_config_rel" ADD CONSTRAINT "loyalty_program_pos_config_rel_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderPosLoyalty" ADD CONSTRAINT "PosOrderPosLoyalty_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosLoyalty" ADD CONSTRAINT "PosOrderLinePosLoyalty_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosLoyalty" ADD CONSTRAINT "PosOrderLinePosLoyalty_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "LoyaltyCard"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosLoyalty" ADD CONSTRAINT "PosOrderLinePosLoyalty_reward_id_fkey" FOREIGN KEY ("reward_id") REFERENCES "LoyaltyReward"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCardPosLoyalty" ADD CONSTRAINT "LoyaltyCardPosLoyalty_loyalty_card_id_fkey" FOREIGN KEY ("loyalty_card_id") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyCardPosLoyalty" ADD CONSTRAINT "LoyaltyCardPosLoyalty_source_pos_order_id_fkey" FOREIGN KEY ("source_pos_order_id") REFERENCES "PosOrder"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyMailPosLoyalty" ADD CONSTRAINT "LoyaltyMailPosLoyalty_loyalty_mail_id_fkey" FOREIGN KEY ("loyalty_mail_id") REFERENCES "LoyaltyMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyMailPosLoyalty" ADD CONSTRAINT "LoyaltyMailPosLoyalty_pos_report_print_id_fkey" FOREIGN KEY ("pos_report_print_id") REFERENCES "ActionReport"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyProgramPosLoyalty" ADD CONSTRAINT "LoyaltyProgramPosLoyalty_loyalty_program_id_fkey" FOREIGN KEY ("loyalty_program_id") REFERENCES "LoyaltyProgram"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LoyaltyRulePosLoyalty" ADD CONSTRAINT "LoyaltyRulePosLoyalty_loyalty_rule_id_fkey" FOREIGN KEY ("loyalty_rule_id") REFERENCES "LoyaltyRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

