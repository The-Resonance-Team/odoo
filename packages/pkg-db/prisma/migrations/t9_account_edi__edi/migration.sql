-- Slice S4, addon `account_edi`: edi.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountEdiDocument" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "blocking_level" TEXT,
    "edi_format_id" BIGINT NOT NULL,
    "error" TEXT,
    "move_id" BIGINT NOT NULL,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountEdiDocument_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountEdiFormat" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountEdiFormat_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountEdiFormatJournal" (
    "account_journal_id" BIGINT NOT NULL,
    "account_edi_format_id" BIGINT NOT NULL,

    CONSTRAINT "AccountEdiFormatJournal_pkey" PRIMARY KEY ("account_journal_id","account_edi_format_id")
);


-- CreateTable
CREATE TABLE "AccountMoveAccountEdi" (
    "account_move_id" BIGINT NOT NULL,
    "edi_state" TEXT,

    CONSTRAINT "AccountMoveAccountEdi_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "AccountEdiDocument_attachment_id_idx" ON "AccountEdiDocument"("attachment_id");


-- CreateIndex
CREATE INDEX "AccountEdiDocument_move_id_idx" ON "AccountEdiDocument"("move_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_edi_document__unique_edi_document_by_move_by_format" ON "AccountEdiDocument"("edi_format_id", "move_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_edi_format__unique_code" ON "AccountEdiFormat"("code");


-- CreateIndex
CREATE INDEX "AccountEdiFormatJournal_account_edi_format_id_account_journ_idx" ON "AccountEdiFormatJournal"("account_edi_format_id", "account_journal_id");


-- AddForeignKey
ALTER TABLE "AccountEdiDocument" ADD CONSTRAINT "AccountEdiDocument_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiDocument" ADD CONSTRAINT "AccountEdiDocument_edi_format_id_fkey" FOREIGN KEY ("edi_format_id") REFERENCES "AccountEdiFormat"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiDocument" ADD CONSTRAINT "AccountEdiDocument_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiFormatJournal" ADD CONSTRAINT "AccountEdiFormatJournal_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiFormatJournal" ADD CONSTRAINT "AccountEdiFormatJournal_account_edi_format_id_fkey" FOREIGN KEY ("account_edi_format_id") REFERENCES "AccountEdiFormat"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAccountEdi" ADD CONSTRAINT "AccountMoveAccountEdi_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountEdiDocument" ADD CONSTRAINT "AccountEdiDocument_blocking_level_check" CHECK ("blocking_level" IS NULL OR "blocking_level" IN ('info', 'warning', 'error'));
ALTER TABLE "AccountEdiDocument" ADD CONSTRAINT "AccountEdiDocument_state_check" CHECK ("state" IS NULL OR "state" IN ('to_send', 'sent', 'to_cancel', 'cancelled'));
ALTER TABLE "AccountMoveAccountEdi" ADD CONSTRAINT "AccountMoveAccountEdi_edi_state_check" CHECK ("edi_state" IS NULL OR "edi_state" IN ('to_send', 'sent', 'to_cancel', 'cancelled'));
