-- Slice S24, addon `l10n_jo_edi_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "CompanyL10nJoEdiPos" (
    "company_id" BIGINT NOT NULL,
    "l10n_jo_edi_pos_enabled" BOOLEAN,
    "l10n_jo_edi_pos_testing_mode" BOOLEAN,

    CONSTRAINT "CompanyL10nJoEdiPos_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nJoEdiPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_jo_edi_pos_error" TEXT,
    "l10n_jo_edi_pos_qr" TEXT,
    "l10n_jo_edi_pos_return_reason" TEXT,
    "l10n_jo_edi_pos_state" TEXT,
    "l10n_jo_edi_pos_uuid" TEXT,
    "l10n_jo_edi_pos_xml_attachment_id" BIGINT,

    CONSTRAINT "PosOrderL10nJoEdiPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodL10nJoEdiPos" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "l10n_jo_edi_pos_is_cash" BOOLEAN,

    CONSTRAINT "PosPaymentMethodL10nJoEdiPos_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateIndex
CREATE INDEX "PosOrderL10nJoEdiPos_l10n_jo_edi_pos_xml_attachment_id_idx" ON "PosOrderL10nJoEdiPos"("l10n_jo_edi_pos_xml_attachment_id");


-- AddForeignKey
ALTER TABLE "CompanyL10nJoEdiPos" ADD CONSTRAINT "CompanyL10nJoEdiPos_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nJoEdiPos" ADD CONSTRAINT "PosOrderL10nJoEdiPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nJoEdiPos" ADD CONSTRAINT "PosOrderL10nJoEdiPos_l10n_jo_edi_pos_xml_attachment_id_fkey" FOREIGN KEY ("l10n_jo_edi_pos_xml_attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodL10nJoEdiPos" ADD CONSTRAINT "PosPaymentMethodL10nJoEdiPos_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nJoEdiPos" ADD CONSTRAINT "PosOrderL10nJoEdiPos_l10n_jo_edi_pos_state_check" CHECK ("l10n_jo_edi_pos_state" IS NULL OR "l10n_jo_edi_pos_state" IN ('to_send', 'sent', 'demo'));
