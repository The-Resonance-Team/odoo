-- Slice S24, addon `l10n_in_ewaybill`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_in_ewaybill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_move_id" BIGINT,
    "blocking_level" TEXT,
    "cancel_reason" TEXT,
    "cancel_remarks" TEXT,
    "company_id" BIGINT,
    "distance" INTEGER,
    "error_message" TEXT,
    "ewaybill_date" DATE,
    "ewaybill_expiry_date" DATE,
    "mode" TEXT,
    "name" TEXT,
    "partner_bill_from_id" BIGINT,
    "partner_bill_to_id" BIGINT,
    "partner_ship_from_id" BIGINT,
    "partner_ship_to_id" BIGINT,
    "state" TEXT NOT NULL,
    "transportation_doc_date" DATE,
    "transportation_doc_no" TEXT,
    "transporter_id" BIGINT,
    "type_id" BIGINT,
    "vehicle_no" TEXT,
    "vehicle_type" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_in_ewaybill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_in_ewaybill_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allowed_supply_type" TEXT,
    "code" TEXT,
    "name" TEXT,
    "sub_type" TEXT,
    "sub_type_code" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_in_ewaybill_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nInEwaybill" (
    "company_id" BIGINT NOT NULL,
    "l10n_in_ewaybill_auth_validity" TIMESTAMPTZ(6),
    "l10n_in_ewaybill_feature" BOOLEAN,
    "l10n_in_ewaybill_password" TEXT,
    "l10n_in_ewaybill_username" TEXT,

    CONSTRAINT "CompanyL10nInEwaybill_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_account_move_id_idx" ON "l10n_in_ewaybill"("account_move_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_company_id_idx" ON "l10n_in_ewaybill"("company_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_partner_bill_from_id_idx" ON "l10n_in_ewaybill"("partner_bill_from_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_partner_bill_to_id_idx" ON "l10n_in_ewaybill"("partner_bill_to_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_partner_ship_from_id_idx" ON "l10n_in_ewaybill"("partner_ship_from_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_partner_ship_to_id_idx" ON "l10n_in_ewaybill"("partner_ship_to_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_transporter_id_idx" ON "l10n_in_ewaybill"("transporter_id");


-- CreateIndex
CREATE INDEX "l10n_in_ewaybill_type_id_idx" ON "l10n_in_ewaybill"("type_id");


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_partner_bill_from_id_fkey" FOREIGN KEY ("partner_bill_from_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_partner_bill_to_id_fkey" FOREIGN KEY ("partner_bill_to_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_partner_ship_from_id_fkey" FOREIGN KEY ("partner_ship_from_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_partner_ship_to_id_fkey" FOREIGN KEY ("partner_ship_to_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_transporter_id_fkey" FOREIGN KEY ("transporter_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "l10n_in_ewaybill_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nInEwaybill" ADD CONSTRAINT "CompanyL10nInEwaybill_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_blocking_level_check" CHECK ("blocking_level" IS NULL OR "blocking_level" IN ('warning', 'error'));
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_cancel_reason_check" CHECK ("cancel_reason" IS NULL OR "cancel_reason" IN ('1', '2', '3', '4'));
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_mode_check" CHECK ("mode" IS NULL OR "mode" IN ('1', '2', '3', '4'));
ALTER TABLE "l10n_in_ewaybill" ADD CONSTRAINT "l10n_in_ewaybill_vehicle_type_check" CHECK ("vehicle_type" IS NULL OR "vehicle_type" IN ('R', 'O'));
ALTER TABLE "l10n_in_ewaybill_type" ADD CONSTRAINT "l10n_in_ewaybill_type_allowed_supply_type_check" CHECK ("allowed_supply_type" IS NULL OR "allowed_supply_type" IN ('both', 'out', 'in'));
