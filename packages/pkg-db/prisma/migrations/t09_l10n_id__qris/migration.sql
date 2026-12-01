-- Slice S10, addon `l10n_id`: qris.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nIdQrisTransaction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "bank_id" BIGINT,
    "model" TEXT,
    "model_id" TEXT,
    "paid" BOOLEAN,
    "qris_amount" INTEGER,
    "qris_content" TEXT,
    "qris_creation_datetime" TIMESTAMPTZ(6),
    "qris_invoice_id" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nIdQrisTransaction_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nIdQrisTransaction" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_id_qris_transaction_id" BIGINT NOT NULL,

    CONSTRAINT "AccountMoveL10nIdQrisTransaction_pkey" PRIMARY KEY ("account_move_id","l10n_id_qris_transaction_id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountL10nId" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "l10n_id_qris_api_key" TEXT,
    "l10n_id_qris_mid" TEXT,

    CONSTRAINT "PartnerBankAccountL10nId_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- CreateIndex
CREATE INDEX "L10nIdQrisTransaction_bank_id_idx" ON "L10nIdQrisTransaction"("bank_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nIdQrisTransaction_l10n_id_qris_transaction_i_idx" ON "AccountMoveL10nIdQrisTransaction"("l10n_id_qris_transaction_id", "account_move_id");


-- AddForeignKey
ALTER TABLE "L10nIdQrisTransaction" ADD CONSTRAINT "L10nIdQrisTransaction_bank_id_fkey" FOREIGN KEY ("bank_id") REFERENCES "PartnerBankAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIdQrisTransaction" ADD CONSTRAINT "AccountMoveL10nIdQrisTransaction_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nIdQrisTransaction" ADD CONSTRAINT "AccountMoveL10nIdQrisTransaction_l10n_id_qris_transaction__fkey" FOREIGN KEY ("l10n_id_qris_transaction_id") REFERENCES "L10nIdQrisTransaction"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nId" ADD CONSTRAINT "PartnerBankAccountL10nId_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

