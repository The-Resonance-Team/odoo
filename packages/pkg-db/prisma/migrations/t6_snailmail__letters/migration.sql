-- Slice S2, addon `snailmail`: letters.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "CompanySnailmail" (
    "company_id" BIGINT NOT NULL,
    "snailmail_color" BOOLEAN,
    "snailmail_cover" BOOLEAN,
    "snailmail_duplex" BOOLEAN,

    CONSTRAINT "CompanySnailmail_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "MailNotificationSnailmail" (
    "mail_notification_id" BIGINT NOT NULL,
    "letter_id" BIGINT,

    CONSTRAINT "MailNotificationSnailmail_pkey" PRIMARY KEY ("mail_notification_id")
);


-- CreateTable
CREATE TABLE "SnailmailLetter" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "city" TEXT,
    "color" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "country_id" BIGINT,
    "cover" BOOLEAN,
    "duplex" BOOLEAN,
    "error_code" TEXT,
    "info_msg" TEXT,
    "letter_uid" TEXT,
    "message_id" BIGINT,
    "model" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "report_template" BIGINT,
    "res_id" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "state_id" BIGINT,
    "street" TEXT,
    "street2" TEXT,
    "user_id" BIGINT,
    "zip" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SnailmailLetter_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "MailNotificationSnailmail_letter_id_idx" ON "MailNotificationSnailmail"("letter_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_attachment_id_idx" ON "SnailmailLetter"("attachment_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_company_id_idx" ON "SnailmailLetter"("company_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_country_id_idx" ON "SnailmailLetter"("country_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_message_id_idx" ON "SnailmailLetter"("message_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_partner_id_idx" ON "SnailmailLetter"("partner_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_report_template_idx" ON "SnailmailLetter"("report_template");


-- CreateIndex
CREATE INDEX "SnailmailLetter_state_id_idx" ON "SnailmailLetter"("state_id");


-- CreateIndex
CREATE INDEX "SnailmailLetter_user_id_idx" ON "SnailmailLetter"("user_id");


-- AddForeignKey
ALTER TABLE "CompanySnailmail" ADD CONSTRAINT "CompanySnailmail_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailNotificationSnailmail" ADD CONSTRAINT "MailNotificationSnailmail_mail_notification_id_fkey" FOREIGN KEY ("mail_notification_id") REFERENCES "MailNotification"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailNotificationSnailmail" ADD CONSTRAINT "MailNotificationSnailmail_letter_id_fkey" FOREIGN KEY ("letter_id") REFERENCES "SnailmailLetter"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_report_template_fkey" FOREIGN KEY ("report_template") REFERENCES "ActionReport"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SnailmailLetter" ADD CONSTRAINT "SnailmailLetter_state_check" CHECK (state IS NULL OR state IN ('pending', 'process', 'sent', 'error', 'canceled'));
