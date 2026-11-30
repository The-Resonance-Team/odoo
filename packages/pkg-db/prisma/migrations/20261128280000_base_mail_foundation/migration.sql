-- Source: odoo-old/addons/mail/models/{mail_message,mail_message_subtype,
-- mail_followers,mail_mail}.py and a fresh isolated Odoo 20 `mail` profile
-- on Docker PostgreSQL 17.12 (no demo, 28 installed addons).
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- mail-reference-pg17.txt. Additive only: no prior migration is edited and
-- no existing row or column is changed. Polymorphic res_id widens source int4
-- to BIGINT and keeps its model discriminator; legacy IDs are not copied.
-- Rewrite column names follow the mechanical snake_case mapping guard.

BEGIN;
-- CreateTable
CREATE TABLE "MailMessageSubtype" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "internal" BOOLEAN,
    "parent_id" BIGINT,
    "relation_field" TEXT,
    "res_model" TEXT,
    "is_default" BOOLEAN,
    "sequence" INTEGER,
    "hidden" BOOLEAN,
    "track_recipients" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailMessageSubtype_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailMessage" (
    "id" BIGSERIAL NOT NULL,
    "subject" TEXT,
    "body" TEXT,
    "date" TIMESTAMP(6),
    "message_type" TEXT NOT NULL,
    "subtype_id" BIGINT,
    "parent_id" BIGINT,
    "model" TEXT,
    "res_id" BIGINT,
    "author_id" BIGINT,
    "email_from" TEXT,
    "is_internal" BOOLEAN,
    "message_id" TEXT,
    "reply_to" TEXT,
    "record_company_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailFollower" (
    "id" BIGSERIAL NOT NULL,
    "res_model" TEXT NOT NULL,
    "res_id" BIGINT,
    "partner_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailFollower_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailMail" (
    "id" BIGSERIAL NOT NULL,
    "mail_message_id" BIGINT NOT NULL,
    "body_html" TEXT,
    "references" TEXT,
    "headers" TEXT,
    "is_notification" BOOLEAN,
    "email_to" TEXT,
    "email_cc" TEXT,
    "state" TEXT,
    "failure_type" TEXT,
    "failure_reason" TEXT,
    "auto_delete" BOOLEAN,
    "scheduled_date" TIMESTAMP(6),
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailMail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageAttachment" (
    "message_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "MessageAttachment_pkey" PRIMARY KEY ("message_id","attachment_id")
);

-- CreateTable
CREATE TABLE "MailMessageRecipient" (
    "message_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailMessageRecipient_pkey" PRIMARY KEY ("message_id","partner_id")
);

-- CreateTable
CREATE TABLE "MailMessageRecipientCc" (
    "message_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailMessageRecipientCc_pkey" PRIMARY KEY ("message_id","partner_id")
);

-- CreateTable
CREATE TABLE "MailFollowerSubtype" (
    "follower_id" BIGINT NOT NULL,
    "subtype_id" BIGINT NOT NULL,

    CONSTRAINT "MailFollowerSubtype_pkey" PRIMARY KEY ("follower_id","subtype_id")
);

-- CreateTable
CREATE TABLE "MailMailRecipient" (
    "mail_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailMailRecipient_pkey" PRIMARY KEY ("mail_id","partner_id")
);

-- CreateTable
CREATE TABLE "MailMailRecipientCc" (
    "mail_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "MailMailRecipientCc_pkey" PRIMARY KEY ("mail_id","partner_id")
);

-- CreateIndex
CREATE INDEX "MailMessageSubtype_parent_id_idx" ON "MailMessageSubtype"("parent_id");

-- CreateIndex
CREATE INDEX "mail_message__author_id_index" ON "MailMessage"("author_id");

-- CreateIndex
CREATE INDEX "mail_message__subtype_id_index" ON "MailMessage"("subtype_id");

-- CreateIndex
CREATE INDEX "mail_message__message_id_index" ON "MailMessage"("message_id");

-- CreateIndex
CREATE INDEX "mail_message__parent_id_index" ON "MailMessage"("parent_id") WHERE (parent_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "mail_message_model_res_id_idx" ON "MailMessage"("model", "res_id");

-- CreateIndex
CREATE INDEX "mail_message_model_res_id_id_idx" ON "MailMessage"("model", "res_id", "id");

-- CreateIndex
CREATE INDEX "mail_followers__partner_id_index" ON "MailFollower"("partner_id");

-- CreateIndex
CREATE INDEX "mail_followers__res_id_index" ON "MailFollower"("res_id");

-- CreateIndex
CREATE INDEX "mail_followers__res_model_index" ON "MailFollower"("res_model");

-- CreateIndex
CREATE UNIQUE INDEX "mail_followers_mail_followers_res_partner_res_model_id_uniq" ON "MailFollower"("res_model", "res_id", "partner_id");

-- CreateIndex
CREATE INDEX "mail_mail__mail_message_id_index" ON "MailMail"("mail_message_id");

-- CreateIndex
CREATE INDEX "message_attachment_rel_attachment_id_message_id_idx" ON "MessageAttachment"("attachment_id", "message_id");

-- CreateIndex
CREATE INDEX "mail_message_res_partner_rel_res_partner_id_mail_message_id_idx" ON "MailMessageRecipient"("partner_id", "message_id");

-- CreateIndex
CREATE INDEX "mail_message_res_partner_cc_r_res_partner_id_mail_message_i_idx" ON "MailMessageRecipientCc"("partner_id", "message_id");

-- CreateIndex
CREATE INDEX "mail_followers_mail_message_s_mail_message_subtype_id_mail__idx" ON "MailFollowerSubtype"("subtype_id", "follower_id");

-- CreateIndex
CREATE INDEX "mail_mail_res_partner_rel_res_partner_id_mail_mail_id_idx" ON "MailMailRecipient"("partner_id", "mail_id");

-- CreateIndex
CREATE INDEX "mail_mail_res_partner_cc_rel_res_partner_id_mail_mail_id_idx" ON "MailMailRecipientCc"("partner_id", "mail_id");

-- AddForeignKey
ALTER TABLE "MailMessageSubtype" ADD CONSTRAINT "MailMessageSubtype_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "MailMessageSubtype"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_subtype_id_fkey" FOREIGN KEY ("subtype_id") REFERENCES "MailMessageSubtype"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_record_company_id_fkey" FOREIGN KEY ("record_company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailFollower" ADD CONSTRAINT "MailFollower_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMail" ADD CONSTRAINT "MailMail_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MessageAttachment" ADD CONSTRAINT "MessageAttachment_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MessageAttachment" ADD CONSTRAINT "MessageAttachment_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessageRecipient" ADD CONSTRAINT "MailMessageRecipient_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessageRecipient" ADD CONSTRAINT "MailMessageRecipient_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessageRecipientCc" ADD CONSTRAINT "MailMessageRecipientCc_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMessageRecipientCc" ADD CONSTRAINT "MailMessageRecipientCc_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailFollowerSubtype" ADD CONSTRAINT "MailFollowerSubtype_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "MailFollower"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailFollowerSubtype" ADD CONSTRAINT "MailFollowerSubtype_subtype_id_fkey" FOREIGN KEY ("subtype_id") REFERENCES "MailMessageSubtype"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMailRecipient" ADD CONSTRAINT "MailMailRecipient_mail_id_fkey" FOREIGN KEY ("mail_id") REFERENCES "MailMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMailRecipient" ADD CONSTRAINT "MailMailRecipient_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMailRecipientCc" ADD CONSTRAINT "MailMailRecipientCc_mail_id_fkey" FOREIGN KEY ("mail_id") REFERENCES "MailMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailMailRecipientCc" ADD CONSTRAINT "MailMailRecipientCc_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


COMMIT;
