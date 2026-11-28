-- Source: odoo-old/addons/mail/models/{mail_notification,mail_activity,
-- mail_activity_type,res_role}.py and a fresh isolated Odoo 20 `mail` profile
-- on Docker PostgreSQL 17.12 (no demo, 28 installed addons).
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- mail-ref2-pg17.txt. Additive only: MailMessage gains a nullable column,
-- all other objects are new; no prior row or column is changed. res.role is
-- a separate identity from res.groups (rewrite Role) with its own sequence.

BEGIN;
-- AlterTable
ALTER TABLE "MailMessage" ADD COLUMN     "mail_activity_type_id" BIGINT;

-- CreateTable
CREATE TABLE "MailRole" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailRoleUser" (
    "role_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "MailRoleUser_pkey" PRIMARY KEY ("role_id","user_id")
);

-- CreateTable
CREATE TABLE "MailActivityType" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "summary" JSONB,
    "sequence" INTEGER,
    "active" BOOLEAN DEFAULT true,
    "delay_count" INTEGER,
    "delay_unit" TEXT NOT NULL,
    "delay_from" TEXT NOT NULL,
    "icon" TEXT,
    "decoration_type" TEXT,
    "res_model" TEXT,
    "category" TEXT,
    "kpi_provider_visibility" TEXT,
    "default_note" JSONB,
    "suggested_next_type_id" BIGINT,
    "default_user_id" BIGINT,
    "default_role_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailActivityType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailActivityTypePrevious" (
    "recommended_id" BIGINT NOT NULL,
    "activity_id" BIGINT NOT NULL,

    CONSTRAINT "MailActivityTypePrevious_pkey" PRIMARY KEY ("recommended_id","activity_id")
);

-- CreateTable
CREATE TABLE "MailActivity" (
    "id" BIGSERIAL NOT NULL,
    "res_model_id" BIGINT,
    "res_model" TEXT,
    "res_id" BIGINT,
    "activity_type_id" BIGINT,
    "user_id" BIGINT,
    "role_id" BIGINT,
    "summary" TEXT,
    "note" TEXT,
    "phone" TEXT,
    "feedback" TEXT,
    "date_deadline" DATE NOT NULL,
    "date_done" DATE,
    "automated" BOOLEAN,
    "active" BOOLEAN DEFAULT true,
    "technical_usage" TEXT,
    "user_tz" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "MailActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityAttachment" (
    "activity_id" BIGINT NOT NULL,
    "attachment_id" BIGINT NOT NULL,

    CONSTRAINT "ActivityAttachment_pkey" PRIMARY KEY ("activity_id","attachment_id")
);

-- CreateTable
CREATE TABLE "MailNotification" (
    "id" BIGSERIAL NOT NULL,
    "author_id" BIGINT,
    "mail_message_id" BIGINT NOT NULL,
    "mail_mail_id" BIGINT,
    "res_partner_id" BIGINT,
    "mail_email_address" TEXT,
    "notification_type" TEXT NOT NULL,
    "notification_status" TEXT,
    "is_read" BOOLEAN,
    "read_date" TIMESTAMP(6),
    "failure_type" TEXT,
    "failure_reason" TEXT,

    CONSTRAINT "MailNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "res_role_unique_name" ON "MailRole"("name");

-- CreateIndex
CREATE INDEX "res_role_res_users_rel_res_users_id_res_role_id_idx" ON "MailRoleUser"("user_id", "role_id");

-- CreateIndex
CREATE INDEX "mail_activity_rel_activity_id_recommended_id_idx" ON "MailActivityTypePrevious"("activity_id", "recommended_id");

-- CreateIndex
CREATE INDEX "mail_activity__activity_type_id_index" ON "MailActivity"("activity_type_id") WHERE (activity_type_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "mail_activity__date_deadline_index" ON "MailActivity"("date_deadline");

-- CreateIndex
CREATE INDEX "mail_activity__res_id_index" ON "MailActivity"("res_id");

-- CreateIndex
CREATE INDEX "mail_activity__res_model_id_index" ON "MailActivity"("res_model_id");

-- CreateIndex
CREATE INDEX "mail_activity__res_model_index" ON "MailActivity"("res_model");

-- CreateIndex
CREATE INDEX "mail_activity__role_id_index" ON "MailActivity"("role_id") WHERE (role_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "mail_activity__user_id_index" ON "MailActivity"("user_id");

-- CreateIndex
CREATE INDEX "mail_activity_unassigned_role_idx" ON "MailActivity"("role_id") WHERE (user_id IS NULL);

-- CreateIndex
CREATE INDEX "activity_attachment_rel_attachment_id_activity_id_idx" ON "ActivityAttachment"("attachment_id", "activity_id");

-- CreateIndex
CREATE INDEX "mail_notification_res_partner_id_is_read_notification__e5e0b7fb" ON "MailNotification"("res_partner_id", "is_read", "notification_status", "mail_message_id");

-- CreateIndex
CREATE INDEX "mail_notification_author_id_notification_status_failure" ON "MailNotification"("author_id", "notification_status") WHERE (notification_status = ANY (ARRAY['bounce'::text, 'exception'::text]));

-- CreateIndex
CREATE INDEX "mail_notification__is_read_index" ON "MailNotification"("is_read");

-- CreateIndex
CREATE INDEX "mail_notification__mail_mail_id_index" ON "MailNotification"("mail_mail_id");

-- CreateIndex
CREATE INDEX "mail_notification__mail_message_id_index" ON "MailNotification"("mail_message_id");

-- CreateIndex
CREATE INDEX "mail_notification__notification_status_index" ON "MailNotification"("notification_status");

-- CreateIndex
CREATE INDEX "mail_notification__notification_type_index" ON "MailNotification"("notification_type");

-- CreateIndex
CREATE INDEX "mail_notification__res_partner_id_index" ON "MailNotification"("res_partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "mail_notification_unique_mail_message_id_res_partner_id_" ON "MailNotification"("mail_message_id", "res_partner_id") WHERE (res_partner_id IS NOT NULL);

-- AddForeignKey
ALTER TABLE "MailMessage" ADD CONSTRAINT "MailMessage_mail_activity_type_id_fkey" FOREIGN KEY ("mail_activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailRoleUser" ADD CONSTRAINT "MailRoleUser_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "MailRole"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailRoleUser" ADD CONSTRAINT "MailRoleUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_suggested_next_type_id_fkey" FOREIGN KEY ("suggested_next_type_id") REFERENCES "MailActivityType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_default_user_id_fkey" FOREIGN KEY ("default_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivityType" ADD CONSTRAINT "MailActivityType_default_role_id_fkey" FOREIGN KEY ("default_role_id") REFERENCES "MailRole"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivityTypePrevious" ADD CONSTRAINT "MailActivityTypePrevious_recommended_id_fkey" FOREIGN KEY ("recommended_id") REFERENCES "MailActivityType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivityTypePrevious" ADD CONSTRAINT "MailActivityTypePrevious_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "MailActivityType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_activity_type_id_fkey" FOREIGN KEY ("activity_type_id") REFERENCES "MailActivityType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "MailRole"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActivityAttachment" ADD CONSTRAINT "ActivityAttachment_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "MailActivity"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActivityAttachment" ADD CONSTRAINT "ActivityAttachment_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_mail_mail_id_fkey" FOREIGN KEY ("mail_mail_id") REFERENCES "MailMail"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Source CHECK constraints from mail_notification.py and mail_activity.py.
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_notification_partner_required"
  CHECK (("notification_type" <> 'inbox') OR "res_partner_id" IS NOT NULL);
ALTER TABLE "MailNotification" ADD CONSTRAINT "MailNotification_notification_partner_or_email_required"
  CHECK (("notification_type" <> 'email') OR "failure_type" IS NOT NULL
    OR "res_partner_id" IS NOT NULL OR COALESCE("mail_email_address", '') <> '');
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_check_res_id_is_set_if_model"
  CHECK (
    (COALESCE("res_model", '') <> '' AND ("res_id" IS NOT NULL AND "res_id" <> 0))
    OR (COALESCE("res_model", '') = '' AND ("res_id" IS NULL OR "res_id" = 0))
  );
ALTER TABLE "MailActivity" ADD CONSTRAINT "MailActivity_check_user_id_is_set_if_model"
  CHECK (COALESCE("res_model", '') <> '' OR "user_id" IS NOT NULL);

COMMIT;
