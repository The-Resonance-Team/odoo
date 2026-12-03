-- Slice S22, addon `l10n_it_edi_doi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_it_edi_doi_declaration_of_intent" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "currency_id" BIGINT NOT NULL,
    "end_date" DATE NOT NULL,
    "invoiced" DECIMAL,
    "issue_date" DATE NOT NULL,
    "not_yet_invoiced" DECIMAL,
    "partner_id" BIGINT NOT NULL,
    "protocol_number_part1" TEXT NOT NULL,
    "protocol_number_part2" TEXT NOT NULL,
    "remaining" DECIMAL,
    "start_date" DATE NOT NULL,
    "state" TEXT NOT NULL,
    "threshold" DECIMAL NOT NULL,
    "message_main_attachment_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nItEdiDoi" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_it_edi_doi_amount" DECIMAL,
    "l10n_it_edi_doi_id" BIGINT,

    CONSTRAINT "AccountMoveL10nItEdiDoi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "SaleOrderL10nItEdiDoi" (
    "sale_order_id" BIGINT NOT NULL,
    "l10n_it_edi_doi_id" BIGINT,
    "l10n_it_edi_doi_not_yet_invoiced" DECIMAL,

    CONSTRAINT "SaleOrderL10nItEdiDoi_pkey" PRIMARY KEY ("sale_order_id")
);


-- CreateIndex
CREATE INDEX "l10n_it_edi_doi_declaration_of_intent_company_id_idx" ON "l10n_it_edi_doi_declaration_of_intent"("company_id");


-- CreateIndex
CREATE INDEX "l10n_it_edi_doi_declaration_of_intent_currency_id_idx" ON "l10n_it_edi_doi_declaration_of_intent"("currency_id");


-- CreateIndex
CREATE INDEX "l10n_it_edi_doi_declaration_of_intent_partner_id_idx" ON "l10n_it_edi_doi_declaration_of_intent"("partner_id");


-- CreateIndex
CREATE INDEX "l10n_it_edi_doi_declaration_of_intent_message_main_attachme_idx" ON "l10n_it_edi_doi_declaration_of_intent"("message_main_attachment_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_it_edi_doi_declaration_of_intent__protocol_number_unique" ON "l10n_it_edi_doi_declaration_of_intent"("protocol_number_part1", "protocol_number_part2");


-- CreateIndex
CREATE INDEX "AccountMoveL10nItEdiDoi_l10n_it_edi_doi_id_idx" ON "AccountMoveL10nItEdiDoi"("l10n_it_edi_doi_id");


-- CreateIndex
CREATE INDEX "SaleOrderL10nItEdiDoi_l10n_it_edi_doi_id_idx" ON "SaleOrderL10nItEdiDoi"("l10n_it_edi_doi_id");


-- AddForeignKey
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_message_main_attachm_fkey" FOREIGN KEY ("message_main_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nItEdiDoi" ADD CONSTRAINT "AccountMoveL10nItEdiDoi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nItEdiDoi" ADD CONSTRAINT "AccountMoveL10nItEdiDoi_l10n_it_edi_doi_id_fkey" FOREIGN KEY ("l10n_it_edi_doi_id") REFERENCES "l10n_it_edi_doi_declaration_of_intent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderL10nItEdiDoi" ADD CONSTRAINT "SaleOrderL10nItEdiDoi_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderL10nItEdiDoi" ADD CONSTRAINT "SaleOrderL10nItEdiDoi_l10n_it_edi_doi_id_fkey" FOREIGN KEY ("l10n_it_edi_doi_id") REFERENCES "l10n_it_edi_doi_declaration_of_intent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'active', 'revoked', 'terminated'));
ALTER TABLE "l10n_it_edi_doi_declaration_of_intent" ADD CONSTRAINT "l10n_it_edi_doi_declaration_of_intent__threshold_positive" CHECK (threshold > 0);
