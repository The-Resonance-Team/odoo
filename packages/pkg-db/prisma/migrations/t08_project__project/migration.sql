-- Slice S7, addon `project`: project.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "ProjectCollaborator" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_mode" TEXT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "project_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectCollaborator_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectMilestone" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "deadline" DATE,
    "is_reached" BOOLEAN,
    "name" TEXT NOT NULL,
    "project_id" BIGINT NOT NULL,
    "reached_date" DATE,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectMilestone_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectProject" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT,
    "active" BOOLEAN,
    "alias_id" BIGINT NOT NULL,
    "allow_milestones" BOOLEAN,
    "allow_recurring_tasks" BOOLEAN,
    "allow_task_dependencies" BOOLEAN,
    "color" INTEGER,
    "company_id" BIGINT,
    "date" DATE,
    "date_last_stage_update" TIMESTAMPTZ(6),
    "date_start" DATE,
    "description" TEXT,
    "duration_tracking" JSONB,
    "is_template" BOOLEAN,
    "label_tasks" JSONB,
    "last_update_id" BIGINT,
    "last_update_status" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "partner_id" BIGINT,
    "privacy_visibility" TEXT NOT NULL,
    "sequence" INTEGER,
    "stage_id" BIGINT,
    "task_properties_definition" JSONB,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectProject_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectProjectStage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "fold" BOOLEAN,
    "mail_template_id" BIGINT,
    "name" JSONB NOT NULL,
    "rotting_threshold_days" INTEGER,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectProjectStage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectRole" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectRole_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectTags" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectTags_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectTask" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "allocated_hours" DOUBLE PRECISION,
    "color" INTEGER,
    "company_id" BIGINT,
    "date_assign" TIMESTAMPTZ(6),
    "date_deadline" TIMESTAMPTZ(6),
    "date_end" TIMESTAMPTZ(6),
    "date_last_stage_update" TIMESTAMPTZ(6),
    "description" TEXT,
    "display_in_project" BOOLEAN,
    "displayed_image_id" BIGINT,
    "email_from" TEXT,
    "has_template_ancestor" BOOLEAN,
    "is_template" BOOLEAN,
    "milestone_id" BIGINT,
    "name" TEXT NOT NULL,
    "parent_id" BIGINT,
    "partner_id" BIGINT,
    "partner_phone" TEXT,
    "priority" TEXT,
    "project_id" BIGINT,
    "recurrence_id" BIGINT,
    "recurring_task" BOOLEAN,
    "sequence" INTEGER,
    "stage_id" BIGINT,
    "state" TEXT NOT NULL,
    "task_properties" JSONB,
    "working_days_close" DOUBLE PRECISION,
    "working_days_open" DOUBLE PRECISION,
    "working_hours_close" DECIMAL,
    "working_hours_open" DECIMAL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectTask_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectTaskRecurrence" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "repeat_interval" INTEGER,
    "repeat_type" TEXT,
    "repeat_unit" TEXT,
    "repeat_until" DATE,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectTaskRecurrence_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectTaskType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "auto_validation_state" BOOLEAN,
    "fold" BOOLEAN,
    "mail_template_id" BIGINT,
    "name" JSONB NOT NULL,
    "rating_active" BOOLEAN,
    "rating_request_deadline" TIMESTAMPTZ(6),
    "rating_status" TEXT NOT NULL,
    "rating_status_period" TEXT NOT NULL,
    "rating_template_id" BIGINT,
    "rotting_threshold_days" INTEGER,
    "sequence" INTEGER,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectTaskType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectTaskStagePersonal" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "stage_id" BIGINT,
    "task_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectTaskStagePersonal_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectUpdate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "closed_task_count" INTEGER,
    "date" DATE,
    "description" TEXT,
    "name" TEXT NOT NULL,
    "progress" INTEGER,
    "project_id" BIGINT NOT NULL,
    "status" TEXT NOT NULL,
    "task_count" INTEGER,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "ProjectUpdate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ProjectAllowedInternalUsers" (
    "project_project_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectAllowedInternalUsers_pkey" PRIMARY KEY ("project_project_id","res_users_id")
);


-- CreateTable
CREATE TABLE "ProjectFavoriteUser" (
    "project_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectFavoriteUser_pkey" PRIMARY KEY ("project_id","user_id")
);


-- CreateTable
CREATE TABLE "ProjectProjectProjectTags" (
    "project_project_id" BIGINT NOT NULL,
    "project_tags_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectProjectProjectTags_pkey" PRIMARY KEY ("project_project_id","project_tags_id")
);


-- CreateTable
CREATE TABLE "ProjectRoleProjectTask" (
    "project_task_id" BIGINT NOT NULL,
    "project_role_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectRoleProjectTask_pkey" PRIMARY KEY ("project_task_id","project_role_id")
);


-- CreateTable
CREATE TABLE "ProjectRoleResUsers" (
    "project_role_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectRoleResUsers_pkey" PRIMARY KEY ("project_role_id","res_users_id")
);


-- CreateTable
CREATE TABLE "ProjectTagsProjectTask" (
    "project_task_id" BIGINT NOT NULL,
    "project_tags_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectTagsProjectTask_pkey" PRIMARY KEY ("project_task_id","project_tags_id")
);


-- CreateTable
CREATE TABLE "ProjectTaskTypeLink" (
    "project_id" BIGINT NOT NULL,
    "type_id" BIGINT NOT NULL,

    CONSTRAINT "ProjectTaskTypeLink_pkey" PRIMARY KEY ("project_id","type_id")
);


-- CreateTable
CREATE TABLE "TaskDependencies" (
    "task_id" BIGINT NOT NULL,
    "depends_on_id" BIGINT NOT NULL,

    CONSTRAINT "TaskDependencies_pkey" PRIMARY KEY ("task_id","depends_on_id")
);


-- CreateTable
CREATE TABLE "DigestDigestProject" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_project_task_opened" BOOLEAN,

    CONSTRAINT "DigestDigestProject_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateIndex
CREATE INDEX "ProjectCollaborator_partner_id_idx" ON "ProjectCollaborator"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "project_collaborator__unique_collaborator" ON "ProjectCollaborator"("project_id", "partner_id");


-- CreateIndex
CREATE INDEX "ProjectMilestone_project_id_idx" ON "ProjectMilestone"("project_id");


-- CreateIndex
CREATE INDEX "ProjectProject_account_id_idx" ON "ProjectProject"("account_id");


-- CreateIndex
CREATE INDEX "ProjectProject_alias_id_idx" ON "ProjectProject"("alias_id");


-- CreateIndex
CREATE INDEX "ProjectProject_company_id_idx" ON "ProjectProject"("company_id");


-- CreateIndex
CREATE INDEX "ProjectProject_date_idx" ON "ProjectProject"("date");


-- CreateIndex
CREATE INDEX "ProjectProject_date_last_stage_update_idx" ON "ProjectProject"("date_last_stage_update");


-- CreateIndex
CREATE INDEX "ProjectProject_last_update_id_idx" ON "ProjectProject"("last_update_id");


-- CreateIndex
CREATE INDEX "ProjectProject_partner_id_idx" ON "ProjectProject"("partner_id");


-- CreateIndex
CREATE INDEX "ProjectProject_stage_id_idx" ON "ProjectProject"("stage_id");


-- CreateIndex
CREATE INDEX "ProjectProject_user_id_idx" ON "ProjectProject"("user_id");


-- CreateIndex
CREATE INDEX "ProjectProjectStage_company_id_idx" ON "ProjectProjectStage"("company_id");


-- CreateIndex
CREATE INDEX "ProjectProjectStage_mail_template_id_idx" ON "ProjectProjectStage"("mail_template_id");


-- CreateIndex
CREATE UNIQUE INDEX "project_tags__name_uniq" ON "ProjectTags"("name");


-- CreateIndex
CREATE INDEX "project_task__is_template_idx" ON "ProjectTask"("is_template") WHERE (is_template IS TRUE);


-- CreateIndex
CREATE INDEX "ProjectTask_company_id_idx" ON "ProjectTask"("company_id");


-- CreateIndex
CREATE INDEX "ProjectTask_date_deadline_idx" ON "ProjectTask"("date_deadline");


-- CreateIndex
CREATE INDEX "ProjectTask_date_end_idx" ON "ProjectTask"("date_end");


-- CreateIndex
CREATE INDEX "ProjectTask_date_last_stage_update_idx" ON "ProjectTask"("date_last_stage_update");


-- CreateIndex
CREATE INDEX "ProjectTask_displayed_image_id_idx" ON "ProjectTask"("displayed_image_id");


-- CreateIndex
CREATE INDEX "ProjectTask_milestone_id_idx" ON "ProjectTask"("milestone_id");


-- CreateIndex
CREATE INDEX "ProjectTask_parent_id_idx" ON "ProjectTask"("parent_id");


-- CreateIndex
CREATE INDEX "ProjectTask_partner_id_idx" ON "ProjectTask"("partner_id");


-- CreateIndex
CREATE INDEX "ProjectTask_priority_idx" ON "ProjectTask"("priority");


-- CreateIndex
CREATE INDEX "ProjectTask_project_id_idx" ON "ProjectTask"("project_id");


-- CreateIndex
CREATE INDEX "ProjectTask_recurrence_id_idx" ON "ProjectTask"("recurrence_id");


-- CreateIndex
CREATE INDEX "ProjectTask_stage_id_idx" ON "ProjectTask"("stage_id");


-- CreateIndex
CREATE INDEX "ProjectTask_state_idx" ON "ProjectTask"("state");


-- CreateIndex
CREATE INDEX "ProjectTaskType_mail_template_id_idx" ON "ProjectTaskType"("mail_template_id");


-- CreateIndex
CREATE INDEX "ProjectTaskType_rating_template_id_idx" ON "ProjectTaskType"("rating_template_id");


-- CreateIndex
CREATE INDEX "ProjectTaskType_user_id_idx" ON "ProjectTaskType"("user_id");


-- CreateIndex
CREATE INDEX "ProjectTaskStagePersonal_stage_id_idx" ON "ProjectTaskStagePersonal"("stage_id");


-- CreateIndex
CREATE INDEX "ProjectTaskStagePersonal_user_id_idx" ON "ProjectTaskStagePersonal"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "project_task_user_rel__project_personal_stage_unique" ON "ProjectTaskStagePersonal"("task_id", "user_id");


-- CreateIndex
CREATE INDEX "ProjectUpdate_project_id_idx" ON "ProjectUpdate"("project_id");


-- CreateIndex
CREATE INDEX "ProjectUpdate_user_id_idx" ON "ProjectUpdate"("user_id");


-- CreateIndex
CREATE INDEX "ProjectAllowedInternalUsers_res_users_id_project_project_id_idx" ON "ProjectAllowedInternalUsers"("res_users_id", "project_project_id");


-- CreateIndex
CREATE INDEX "ProjectFavoriteUser_user_id_project_id_idx" ON "ProjectFavoriteUser"("user_id", "project_id");


-- CreateIndex
CREATE INDEX "ProjectProjectProjectTags_project_tags_id_project_project_i_idx" ON "ProjectProjectProjectTags"("project_tags_id", "project_project_id");


-- CreateIndex
CREATE INDEX "ProjectRoleProjectTask_project_role_id_project_task_id_idx" ON "ProjectRoleProjectTask"("project_role_id", "project_task_id");


-- CreateIndex
CREATE INDEX "ProjectRoleResUsers_res_users_id_project_role_id_idx" ON "ProjectRoleResUsers"("res_users_id", "project_role_id");


-- CreateIndex
CREATE INDEX "ProjectTagsProjectTask_project_tags_id_project_task_id_idx" ON "ProjectTagsProjectTask"("project_tags_id", "project_task_id");


-- CreateIndex
CREATE INDEX "ProjectTaskTypeLink_type_id_project_id_idx" ON "ProjectTaskTypeLink"("type_id", "project_id");


-- CreateIndex
CREATE INDEX "TaskDependencies_depends_on_id_task_id_idx" ON "TaskDependencies"("depends_on_id", "task_id");


-- AddForeignKey
ALTER TABLE "ProjectCollaborator" ADD CONSTRAINT "ProjectCollaborator_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectCollaborator" ADD CONSTRAINT "ProjectCollaborator_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectMilestone" ADD CONSTRAINT "ProjectMilestone_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAnalyticAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_alias_id_fkey" FOREIGN KEY ("alias_id") REFERENCES "MailAlias"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_last_update_id_fkey" FOREIGN KEY ("last_update_id") REFERENCES "ProjectUpdate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "ProjectProjectStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectStage" ADD CONSTRAINT "ProjectProjectStage_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectStage" ADD CONSTRAINT "ProjectProjectStage_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_displayed_image_id_fkey" FOREIGN KEY ("displayed_image_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "ProjectMilestone"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_recurrence_id_fkey" FOREIGN KEY ("recurrence_id") REFERENCES "ProjectTaskRecurrence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "ProjectTaskType"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_rating_template_id_fkey" FOREIGN KEY ("rating_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskStagePersonal" ADD CONSTRAINT "ProjectTaskStagePersonal_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "ProjectTaskType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskStagePersonal" ADD CONSTRAINT "ProjectTaskStagePersonal_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskStagePersonal" ADD CONSTRAINT "ProjectTaskStagePersonal_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectAllowedInternalUsers" ADD CONSTRAINT "ProjectAllowedInternalUsers_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectAllowedInternalUsers" ADD CONSTRAINT "ProjectAllowedInternalUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectFavoriteUser" ADD CONSTRAINT "ProjectFavoriteUser_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectFavoriteUser" ADD CONSTRAINT "ProjectFavoriteUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectProjectTags" ADD CONSTRAINT "ProjectProjectProjectTags_project_project_id_fkey" FOREIGN KEY ("project_project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectProjectTags" ADD CONSTRAINT "ProjectProjectProjectTags_project_tags_id_fkey" FOREIGN KEY ("project_tags_id") REFERENCES "ProjectTags"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectRoleProjectTask" ADD CONSTRAINT "ProjectRoleProjectTask_project_task_id_fkey" FOREIGN KEY ("project_task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectRoleProjectTask" ADD CONSTRAINT "ProjectRoleProjectTask_project_role_id_fkey" FOREIGN KEY ("project_role_id") REFERENCES "ProjectRole"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectRoleResUsers" ADD CONSTRAINT "ProjectRoleResUsers_project_role_id_fkey" FOREIGN KEY ("project_role_id") REFERENCES "ProjectRole"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectRoleResUsers" ADD CONSTRAINT "ProjectRoleResUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTagsProjectTask" ADD CONSTRAINT "ProjectTagsProjectTask_project_task_id_fkey" FOREIGN KEY ("project_task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTagsProjectTask" ADD CONSTRAINT "ProjectTagsProjectTask_project_tags_id_fkey" FOREIGN KEY ("project_tags_id") REFERENCES "ProjectTags"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskTypeLink" ADD CONSTRAINT "ProjectTaskTypeLink_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskTypeLink" ADD CONSTRAINT "ProjectTaskTypeLink_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "ProjectTaskType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TaskDependencies" ADD CONSTRAINT "TaskDependencies_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TaskDependencies" ADD CONSTRAINT "TaskDependencies_depends_on_id_fkey" FOREIGN KEY ("depends_on_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestProject" ADD CONSTRAINT "DigestDigestProject_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "ProjectCollaborator" ADD CONSTRAINT "ProjectCollaborator_access_mode_check" CHECK ("access_mode" IS NULL OR "access_mode" IN ('view', 'edit', 'advanced_edit'));
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_label_tasks_object_check" CHECK ("label_tasks" IS NULL OR jsonb_typeof("label_tasks") = 'object');
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_last_update_status_check" CHECK ("last_update_status" IS NULL OR "last_update_status" IN ('on_track', 'at_risk', 'off_track', 'on_hold', 'to_define', 'done'));
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ProjectProject" ADD CONSTRAINT "ProjectProject_privacy_visibility_check" CHECK ("privacy_visibility" IS NULL OR "privacy_visibility" IN ('followers', 'invited_users', 'employees', 'portal'));
ALTER TABLE "ProjectProjectStage" ADD CONSTRAINT "ProjectProjectStage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ProjectRole" ADD CONSTRAINT "ProjectRole_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ProjectTags" ADD CONSTRAINT "ProjectTags_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_priority_check" CHECK ("priority" IS NULL OR "priority" IN ('0', '1', '2', '3'));
ALTER TABLE "ProjectTaskRecurrence" ADD CONSTRAINT "ProjectTaskRecurrence_repeat_type_check" CHECK ("repeat_type" IS NULL OR "repeat_type" IN ('forever', 'until'));
ALTER TABLE "ProjectTaskRecurrence" ADD CONSTRAINT "ProjectTaskRecurrence_repeat_unit_check" CHECK ("repeat_unit" IS NULL OR "repeat_unit" IN ('day', 'week', 'month', 'year'));
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_rating_status_check" CHECK ("rating_status" IS NULL OR "rating_status" IN ('stage', 'periodic'));
ALTER TABLE "ProjectTaskType" ADD CONSTRAINT "ProjectTaskType_rating_status_period_check" CHECK ("rating_status_period" IS NULL OR "rating_status_period" IN ('daily', 'weekly', 'bimonthly', 'monthly', 'quarterly', 'yearly'));
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_status_check" CHECK ("status" IS NULL OR "status" IN ('on_track', 'at_risk', 'off_track', 'on_hold', 'done'));
ALTER TABLE "ProjectProject" ADD CONSTRAINT "project_project__project_date_greater" CHECK (date >= date_start);
ALTER TABLE "ProjectTask" ADD CONSTRAINT "project_task__recurring_task_has_no_parent" CHECK (NOT (recurring_task IS TRUE AND parent_id IS NOT NULL));
ALTER TABLE "ProjectTask" ADD CONSTRAINT "project_task__private_task_has_no_parent" CHECK (NOT (project_id IS NULL AND parent_id IS NOT NULL) OR is_template IS TRUE);
