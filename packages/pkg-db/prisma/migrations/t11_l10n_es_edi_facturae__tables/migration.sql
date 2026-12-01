-- Slice S22, addon `l10n_es_edi_facturae`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_es_edi_facturae_ac_role_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_es_edi_facturae_ac_role_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_es_edi_facturae_ac_role_type_res_partner_rel" (
    "res_partner_id" BIGINT NOT NULL,
    "l10n_es_edi_facturae_ac_role_type_id" BIGINT NOT NULL,

    CONSTRAINT "l10n_es_edi_facturae_ac_role_type_res_partner_rel_pkey" PRIMARY KEY ("res_partner_id","l10n_es_edi_facturae_ac_role_type_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEsEdiFacturae" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_es_edi_facturae_reason_code" TEXT,
    "l10n_es_invoicing_period_end_date" DATE,
    "l10n_es_invoicing_period_start_date" DATE,
    "l10n_es_original_invoice_credited" TEXT,
    "l10n_es_payment_means" TEXT,

    CONSTRAINT "AccountMoveL10nEsEdiFacturae_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nEsEdiFacturae" (
    "partner_id" BIGINT NOT NULL,
    "l10n_es_edi_facturae_ac_center_code" TEXT,
    "l10n_es_edi_facturae_ac_logical_operational_point" TEXT,
    "l10n_es_edi_facturae_ac_physical_gln" TEXT,

    CONSTRAINT "PartnerL10nEsEdiFacturae_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nEsEdiFacturae" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_es_edi_facturae_uom_code" TEXT NOT NULL,

    CONSTRAINT "UnitOfMeasureL10nEsEdiFacturae_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateIndex
CREATE INDEX "l10n_es_edi_facturae_ac_role_type_res_partner_rel_l10n_es_e_idx" ON "l10n_es_edi_facturae_ac_role_type_res_partner_rel"("l10n_es_edi_facturae_ac_role_type_id", "res_partner_id");


-- AddForeignKey
ALTER TABLE "l10n_es_edi_facturae_ac_role_type_res_partner_rel" ADD CONSTRAINT "l10n_es_edi_facturae_ac_role_type_res_partner_rel_res_2d87a0245" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_es_edi_facturae_ac_role_type_res_partner_rel" ADD CONSTRAINT "l10n_es_edi_facturae_ac_role_type_res_partner_rel_l10_0beec50c5" FOREIGN KEY ("l10n_es_edi_facturae_ac_role_type_id") REFERENCES "l10n_es_edi_facturae_ac_role_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEsEdiFacturae" ADD CONSTRAINT "AccountMoveL10nEsEdiFacturae_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nEsEdiFacturae" ADD CONSTRAINT "PartnerL10nEsEdiFacturae_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nEsEdiFacturae" ADD CONSTRAINT "UnitOfMeasureL10nEsEdiFacturae_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_es_edi_facturae_ac_role_type" ADD CONSTRAINT "l10n_es_edi_facturae_ac_role_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountMoveL10nEsEdiFacturae" ADD CONSTRAINT "AccountMoveL10nEsEdiFacturae_l10n_es_edi_facturae_reason_code_check" CHECK ("l10n_es_edi_facturae_reason_code" IS NULL OR "l10n_es_edi_facturae_reason_code" IN ('01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '80', '81', '82', '83', '84', '85'));
ALTER TABLE "AccountMoveL10nEsEdiFacturae" ADD CONSTRAINT "AccountMoveL10nEsEdiFacturae_l10n_es_payment_means_check" CHECK ("l10n_es_payment_means" IS NULL OR "l10n_es_payment_means" IN ('01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19'));
ALTER TABLE "UnitOfMeasureL10nEsEdiFacturae" ADD CONSTRAINT "UnitOfMeasureL10nEsEdiFacturae_l10n_es_edi_facturae_uom_code_check" CHECK ("l10n_es_edi_facturae_uom_code" IS NULL OR "l10n_es_edi_facturae_uom_code" IN ('01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36'));
