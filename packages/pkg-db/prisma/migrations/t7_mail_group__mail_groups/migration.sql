-- Slice S2, addon `mail_group`: mail groups.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "MailGroup" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_group_id" BIGINT,
    "access_mode" TEXT NOT NULL,
    "active" BOOLEAN,
    "description" TEXT,
    "is_closed" BOOLEAN,
    "moderation" BOOLEAN,
    "moderation_guidelines" BOOLEAN,
    "moderation_guidelines_msg" TEXT,
    "moderation_notify" BOOLEAN,
    "moderation_notify_msg" TEXT,
    "name" JSONB NOT NULL,
    "alias_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGroup_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGroupMember" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email" TEXT,
    "email_normalized" TEXT,
    "mail_group_id" BIGINT NOT NULL,
    "partner_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGroupMember_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGroupMessage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email_from_normalized" TEXT,
    "group_message_parent_id" BIGINT,
    "mail_group_id" BIGINT NOT NULL,
    "mail_message_id" BIGINT NOT NULL,
    "moderation_status" TEXT NOT NULL,
    "moderator_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGroupMessage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGroupModeration" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "email" TEXT NOT NULL,
    "mail_group_id" BIGINT NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailGroupModeration_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailGroupModerator" (
    "mail_group_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "MailGroupModerator_pkey" PRIMARY KEY ("mail_group_id","res_users_id")
);


-- CreateIndex
CREATE INDEX "MailGroup_access_group_id_idx" ON "MailGroup"("access_group_id");


-- CreateIndex
CREATE INDEX "MailGroup_alias_id_idx" ON "MailGroup"("alias_id");


-- CreateIndex
CREATE INDEX "MailGroupMember_email_normalized_idx" ON "MailGroupMember"("email_normalized");


-- CreateIndex
CREATE INDEX "MailGroupMember_mail_group_id_idx" ON "MailGroupMember"("mail_group_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_group_member__unique_partner" ON "MailGroupMember"("partner_id", "mail_group_id");


-- CreateIndex
CREATE INDEX "MailGroupMessage_group_message_parent_id_idx" ON "MailGroupMessage"("group_message_parent_id");


-- CreateIndex
CREATE INDEX "MailGroupMessage_mail_group_id_idx" ON "MailGroupMessage"("mail_group_id");


-- CreateIndex
CREATE INDEX "MailGroupMessage_mail_message_id_idx" ON "MailGroupMessage"("mail_message_id");


-- CreateIndex
CREATE INDEX "MailGroupMessage_moderation_status_idx" ON "MailGroupMessage"("moderation_status");


-- CreateIndex
CREATE INDEX "MailGroupMessage_moderator_id_idx" ON "MailGroupMessage"("moderator_id");


-- CreateIndex
CREATE UNIQUE INDEX "mail_group_moderation__mail_group_email_uniq" ON "MailGroupModeration"("mail_group_id", "email");


-- CreateIndex
CREATE INDEX "MailGroupModerator_res_users_id_mail_group_id_idx" ON "MailGroupModerator"("res_users_id", "mail_group_id");


-- AddForeignKey
ALTER TABLE "MailGroup" ADD CONSTRAINT "MailGroup_access_group_id_fkey" FOREIGN KEY ("access_group_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroup" ADD CONSTRAINT "MailGroup_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMember" ADD CONSTRAINT "MailGroupMember_mail_group_id_fkey" FOREIGN KEY ("mail_group_id") REFERENCES "MailGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMember" ADD CONSTRAINT "MailGroupMember_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMessage" ADD CONSTRAINT "MailGroupMessage_group_message_parent_id_fkey" FOREIGN KEY ("group_message_parent_id") REFERENCES "MailGroupMessage"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMessage" ADD CONSTRAINT "MailGroupMessage_mail_group_id_fkey" FOREIGN KEY ("mail_group_id") REFERENCES "MailGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMessage" ADD CONSTRAINT "MailGroupMessage_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupMessage" ADD CONSTRAINT "MailGroupMessage_moderator_id_fkey" FOREIGN KEY ("moderator_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupModeration" ADD CONSTRAINT "MailGroupModeration_mail_group_id_fkey" FOREIGN KEY ("mail_group_id") REFERENCES "MailGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupModerator" ADD CONSTRAINT "MailGroupModerator_mail_group_id_fkey" FOREIGN KEY ("mail_group_id") REFERENCES "MailGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailGroupModerator" ADD CONSTRAINT "MailGroupModerator_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "MailGroup" ADD CONSTRAINT "MailGroup_access_mode_check" CHECK (access_mode IS NULL OR access_mode IN ('public', 'members', 'groups'));
ALTER TABLE "MailGroup" ADD CONSTRAINT "MailGroup_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "MailGroupMessage" ADD CONSTRAINT "MailGroupMessage_moderation_status_check" CHECK (moderation_status IS NULL OR moderation_status IN ('pending_moderation', 'accepted', 'rejected'));
ALTER TABLE "MailGroupModeration" ADD CONSTRAINT "MailGroupModeration_status_check" CHECK (status IS NULL OR status IN ('allow', 'ban'));
