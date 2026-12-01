-- Slice S2, addon `sms`: sms templates tracking.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "ActionServerSms" (
    "action_id" BIGINT NOT NULL,
    "sms_template_id" BIGINT,

    CONSTRAINT "ActionServerSms_pkey" PRIMARY KEY ("action_id")
);


-- CreateTable
CREATE TABLE "IapAccountSms" (
    "iap_account_id" BIGINT NOT NULL,
    "sender_name" TEXT,

    CONSTRAINT "IapAccountSms_pkey" PRIMARY KEY ("iap_account_id")
);


-- CreateTable
CREATE TABLE "MailScheduledMessageSms" (
    "mail_scheduled_message_id" BIGINT NOT NULL,
    "send_method" TEXT NOT NULL,

    CONSTRAINT "MailScheduledMessageSms_pkey" PRIMARY KEY ("mail_scheduled_message_id")
);


-- CreateTable
CREATE TABLE "MailNotificationSms" (
    "mail_notification_id" BIGINT NOT NULL,
    "sms_id_int" INTEGER,
    "sms_number" TEXT,

    CONSTRAINT "MailNotificationSms_pkey" PRIMARY KEY ("mail_notification_id")
);


-- CreateTable
CREATE TABLE "SmsSms" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "body" TEXT,
    "failure_type" TEXT,
    "mail_message_id" BIGINT,
    "number" TEXT,
    "partner_id" BIGINT,
    "sms_type" TEXT,
    "state" TEXT NOT NULL,
    "to_delete" BOOLEAN,
    "uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SmsSms_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SmsTemplate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "body" JSONB NOT NULL,
    "model" TEXT,
    "model_id" BIGINT NOT NULL,
    "name" JSONB,
    "sidebar_action_id" BIGINT,
    "template_fs" TEXT,
    "lang" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SmsTemplate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SmsTracker" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "mail_notification_id" BIGINT,
    "sms_uuid" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SmsTracker_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "ActionServerSms_sms_template_id_idx" ON "ActionServerSms"("sms_template_id");


-- CreateIndex
CREATE INDEX "MailNotificationSms_sms_id_int_idx" ON "MailNotificationSms"("sms_id_int");


-- CreateIndex
CREATE INDEX "SmsSms_mail_message_id_idx" ON "SmsSms"("mail_message_id");


-- CreateIndex
CREATE INDEX "SmsSms_partner_id_idx" ON "SmsSms"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "sms_sms__uuid_unique" ON "SmsSms"("uuid");


-- CreateIndex
CREATE INDEX "SmsTemplate_model_idx" ON "SmsTemplate"("model");


-- CreateIndex
CREATE INDEX "SmsTemplate_model_id_idx" ON "SmsTemplate"("model_id");


-- CreateIndex
CREATE INDEX "SmsTemplate_sidebar_action_id_idx" ON "SmsTemplate"("sidebar_action_id");


-- CreateIndex
CREATE INDEX "SmsTracker_mail_notification_id_idx" ON "SmsTracker"("mail_notification_id");


-- CreateIndex
CREATE UNIQUE INDEX "sms_tracker__sms_uuid_unique" ON "SmsTracker"("sms_uuid");


-- AddForeignKey
ALTER TABLE "ActionServerSms" ADD CONSTRAINT "ActionServerSms_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerSms" ADD CONSTRAINT "ActionServerSms_sms_template_id_fkey" FOREIGN KEY ("sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccountSms" ADD CONSTRAINT "IapAccountSms_iap_account_id_fkey" FOREIGN KEY ("iap_account_id") REFERENCES "IapAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailScheduledMessageSms" ADD CONSTRAINT "MailScheduledMessageSms_mail_scheduled_message_id_fkey" FOREIGN KEY ("mail_scheduled_message_id") REFERENCES "MailScheduledMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailNotificationSms" ADD CONSTRAINT "MailNotificationSms_mail_notification_id_fkey" FOREIGN KEY ("mail_notification_id") REFERENCES "MailNotification"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSms" ADD CONSTRAINT "SmsSms_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSms" ADD CONSTRAINT "SmsSms_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTemplate" ADD CONSTRAINT "SmsTemplate_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTemplate" ADD CONSTRAINT "SmsTemplate_sidebar_action_id_fkey" FOREIGN KEY ("sidebar_action_id") REFERENCES "ActionWindow"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTracker" ADD CONSTRAINT "SmsTracker_mail_notification_id_fkey" FOREIGN KEY ("mail_notification_id") REFERENCES "MailNotification"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SmsSms" ADD CONSTRAINT "SmsSms_sms_type_check" CHECK (sms_type IS NULL OR sms_type IN ('marketing', 'alert'));
ALTER TABLE "SmsSms" ADD CONSTRAINT "SmsSms_state_check" CHECK (state IS NULL OR state IN ('outgoing', 'process', 'pending', 'sent', 'error', 'canceled'));
ALTER TABLE "SmsTemplate" ADD CONSTRAINT "SmsTemplate_body_object_check" CHECK (body IS NULL OR jsonb_typeof(body) = 'object');
ALTER TABLE "SmsTemplate" ADD CONSTRAINT "SmsTemplate_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "MailScheduledMessageSms" ADD CONSTRAINT "MailScheduledMessageSms_send_method_check" CHECK (send_method IS NULL OR send_method IN ('email', 'sms'));
