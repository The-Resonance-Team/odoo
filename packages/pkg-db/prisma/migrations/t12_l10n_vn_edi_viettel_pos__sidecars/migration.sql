-- Slice S21, addon `l10n_vn_edi_viettel_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S21".

-- CreateTable
CREATE TABLE "CompanyL10nVnEdiViettelPos" (
    "company_id" BIGINT NOT NULL,
    "l10n_vn_pos_default_symbol" BIGINT,

    CONSTRAINT "CompanyL10nVnEdiViettelPos_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PosConfigL10nVnEdiViettelPos" (
    "pos_config_id" BIGINT NOT NULL,
    "l10n_vn_auto_send_to_sinvoice" BOOLEAN,
    "l10n_vn_pos_symbol" BIGINT,

    CONSTRAINT "PosConfigL10nVnEdiViettelPos_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nVnEdiViettelPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_vn_credit_note_reason" TEXT,

    CONSTRAINT "PosOrderL10nVnEdiViettelPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nVnEdiViettelPos_l10n_vn_pos_default_symbol_idx" ON "CompanyL10nVnEdiViettelPos"("l10n_vn_pos_default_symbol");


-- CreateIndex
CREATE INDEX "PosConfigL10nVnEdiViettelPos_l10n_vn_pos_symbol_idx" ON "PosConfigL10nVnEdiViettelPos"("l10n_vn_pos_symbol");


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettelPos" ADD CONSTRAINT "CompanyL10nVnEdiViettelPos_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nVnEdiViettelPos" ADD CONSTRAINT "CompanyL10nVnEdiViettelPos_l10n_vn_pos_default_symbol_fkey" FOREIGN KEY ("l10n_vn_pos_default_symbol") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigL10nVnEdiViettelPos" ADD CONSTRAINT "PosConfigL10nVnEdiViettelPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigL10nVnEdiViettelPos" ADD CONSTRAINT "PosConfigL10nVnEdiViettelPos_l10n_vn_pos_symbol_fkey" FOREIGN KEY ("l10n_vn_pos_symbol") REFERENCES "l10n_vn_edi_viettel_sinvoice_symbol"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nVnEdiViettelPos" ADD CONSTRAINT "PosOrderL10nVnEdiViettelPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

