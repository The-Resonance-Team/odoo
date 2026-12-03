-- Slice S7, addon `gamification`: gamification.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "GamificationBadge" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "description" JSONB,
    "level" TEXT,
    "name" JSONB NOT NULL,
    "rule_auth" TEXT NOT NULL,
    "rule_max" BOOLEAN,
    "rule_max_number" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationBadge_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationBadgeUser" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "badge_id" BIGINT NOT NULL,
    "challenge_id" BIGINT,
    "comment" TEXT,
    "level" TEXT,
    "sender_id" BIGINT,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationBadgeUser_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationChallenge" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "challenge_category" TEXT NOT NULL,
    "description" JSONB,
    "end_date" DATE,
    "last_report_date" DATE,
    "manager_id" BIGINT,
    "name" JSONB NOT NULL,
    "next_report_date" DATE,
    "period" TEXT NOT NULL,
    "remind_update_delay" INTEGER,
    "report_message_frequency" TEXT NOT NULL,
    "report_message_group_id" BIGINT,
    "report_template_id" BIGINT NOT NULL,
    "reward_failure" BOOLEAN,
    "reward_first_id" BIGINT,
    "reward_id" BIGINT,
    "reward_realtime" BOOLEAN,
    "reward_second_id" BIGINT,
    "reward_third_id" BIGINT,
    "start_date" DATE,
    "state" TEXT NOT NULL,
    "user_domain" TEXT,
    "visibility_mode" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationChallenge_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationChallengeLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "challenge_id" BIGINT NOT NULL,
    "definition_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "target_goal" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationChallengeLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationGoal" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "challenge_id" BIGINT,
    "closed" BOOLEAN,
    "current" DOUBLE PRECISION NOT NULL,
    "definition_id" BIGINT NOT NULL,
    "end_date" DATE,
    "last_update" DATE,
    "line_id" BIGINT,
    "remind_update_delay" INTEGER,
    "start_date" DATE,
    "state" TEXT NOT NULL,
    "target_goal" DOUBLE PRECISION NOT NULL,
    "to_update" BOOLEAN,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationGoal_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationGoalDefinition" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "action_id" BIGINT,
    "batch_distinctive_field" BIGINT,
    "batch_mode" BOOLEAN,
    "batch_user_expression" TEXT,
    "computation_mode" TEXT NOT NULL,
    "compute_code" TEXT,
    "condition" TEXT NOT NULL,
    "description" TEXT,
    "display_mode" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "field_date_id" BIGINT,
    "field_id" BIGINT,
    "model_id" BIGINT,
    "monetary" BOOLEAN,
    "name" JSONB NOT NULL,
    "res_id_field" TEXT,
    "suffix" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationGoalDefinition_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationKarmaRank" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" JSONB,
    "description_motivational" JSONB,
    "karma_min" INTEGER NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationKarmaRank_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "GamificationKarmaTracking" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "consolidated" BOOLEAN,
    "new_value" INTEGER NOT NULL,
    "old_value" INTEGER,
    "origin_ref" TEXT,
    "origin_ref_model_name" TEXT,
    "reason" TEXT,
    "tracking_date" TIMESTAMPTZ(6),
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "GamificationKarmaTracking_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "BadgeUnlockedDefinition" (
    "gamification_badge_id" BIGINT NOT NULL,
    "gamification_goal_definition_id" BIGINT NOT NULL,

    CONSTRAINT "BadgeUnlockedDefinition_pkey" PRIMARY KEY ("gamification_badge_id","gamification_goal_definition_id")
);


-- CreateTable
CREATE TABLE "GamificationBadgeRuleBadge" (
    "badge1_id" BIGINT NOT NULL,
    "badge2_id" BIGINT NOT NULL,

    CONSTRAINT "GamificationBadgeRuleBadge_pkey" PRIMARY KEY ("badge1_id","badge2_id")
);


-- CreateTable
CREATE TABLE "GamificationChallengeUsers" (
    "gamification_challenge_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "GamificationChallengeUsers_pkey" PRIMARY KEY ("gamification_challenge_id","res_users_id")
);


-- CreateTable
CREATE TABLE "GamificationInvitedUserIds" (
    "gamification_challenge_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "GamificationInvitedUserIds_pkey" PRIMARY KEY ("gamification_challenge_id","res_users_id")
);


-- CreateTable
CREATE TABLE "RelBadgeAuthUsers" (
    "gamification_badge_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "RelBadgeAuthUsers_pkey" PRIMARY KEY ("gamification_badge_id","res_users_id")
);


-- CreateTable
CREATE TABLE "UserGamification" (
    "user_id" BIGINT NOT NULL,
    "karma" INTEGER,
    "next_rank_id" BIGINT,
    "rank_id" BIGINT,

    CONSTRAINT "UserGamification_pkey" PRIMARY KEY ("user_id")
);


-- CreateIndex
CREATE INDEX "GamificationBadgeUser_badge_id_idx" ON "GamificationBadgeUser"("badge_id");


-- CreateIndex
CREATE INDEX "GamificationBadgeUser_challenge_id_idx" ON "GamificationBadgeUser"("challenge_id");


-- CreateIndex
CREATE INDEX "GamificationBadgeUser_sender_id_idx" ON "GamificationBadgeUser"("sender_id");


-- CreateIndex
CREATE INDEX "GamificationBadgeUser_user_id_idx" ON "GamificationBadgeUser"("user_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_manager_id_idx" ON "GamificationChallenge"("manager_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_report_message_group_id_idx" ON "GamificationChallenge"("report_message_group_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_report_template_id_idx" ON "GamificationChallenge"("report_template_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_reward_first_id_idx" ON "GamificationChallenge"("reward_first_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_reward_id_idx" ON "GamificationChallenge"("reward_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_reward_second_id_idx" ON "GamificationChallenge"("reward_second_id");


-- CreateIndex
CREATE INDEX "GamificationChallenge_reward_third_id_idx" ON "GamificationChallenge"("reward_third_id");


-- CreateIndex
CREATE INDEX "GamificationChallengeLine_challenge_id_idx" ON "GamificationChallengeLine"("challenge_id");


-- CreateIndex
CREATE INDEX "GamificationChallengeLine_definition_id_idx" ON "GamificationChallengeLine"("definition_id");


-- CreateIndex
CREATE INDEX "GamificationGoal_challenge_id_idx" ON "GamificationGoal"("challenge_id");


-- CreateIndex
CREATE INDEX "GamificationGoal_definition_id_idx" ON "GamificationGoal"("definition_id");


-- CreateIndex
CREATE INDEX "GamificationGoal_line_id_idx" ON "GamificationGoal"("line_id");


-- CreateIndex
CREATE INDEX "GamificationGoal_user_id_idx" ON "GamificationGoal"("user_id");


-- CreateIndex
CREATE INDEX "GamificationGoalDefinition_action_id_idx" ON "GamificationGoalDefinition"("action_id");


-- CreateIndex
CREATE INDEX "GamificationGoalDefinition_batch_distinctive_field_idx" ON "GamificationGoalDefinition"("batch_distinctive_field");


-- CreateIndex
CREATE INDEX "GamificationGoalDefinition_field_date_id_idx" ON "GamificationGoalDefinition"("field_date_id");


-- CreateIndex
CREATE INDEX "GamificationGoalDefinition_field_id_idx" ON "GamificationGoalDefinition"("field_id");


-- CreateIndex
CREATE INDEX "GamificationGoalDefinition_model_id_idx" ON "GamificationGoalDefinition"("model_id");


-- CreateIndex
CREATE INDEX "GamificationKarmaTracking_tracking_date_idx" ON "GamificationKarmaTracking"("tracking_date");


-- CreateIndex
CREATE INDEX "GamificationKarmaTracking_user_id_idx" ON "GamificationKarmaTracking"("user_id");


-- CreateIndex
CREATE INDEX "BadgeUnlockedDefinition_gamification_goal_definition_id_gam_idx" ON "BadgeUnlockedDefinition"("gamification_goal_definition_id", "gamification_badge_id");


-- CreateIndex
CREATE INDEX "GamificationBadgeRuleBadge_badge2_id_badge1_id_idx" ON "GamificationBadgeRuleBadge"("badge2_id", "badge1_id");


-- CreateIndex
CREATE INDEX "GamificationChallengeUsers_res_users_id_gamification_challe_idx" ON "GamificationChallengeUsers"("res_users_id", "gamification_challenge_id");


-- CreateIndex
CREATE INDEX "GamificationInvitedUserIds_res_users_id_gamification_challe_idx" ON "GamificationInvitedUserIds"("res_users_id", "gamification_challenge_id");


-- CreateIndex
CREATE INDEX "RelBadgeAuthUsers_res_users_id_gamification_badge_id_idx" ON "RelBadgeAuthUsers"("res_users_id", "gamification_badge_id");


-- CreateIndex
CREATE INDEX "UserGamification_next_rank_id_idx" ON "UserGamification"("next_rank_id");


-- CreateIndex
CREATE INDEX "UserGamification_rank_id_idx" ON "UserGamification"("rank_id");


-- AddForeignKey
ALTER TABLE "GamificationBadgeUser" ADD CONSTRAINT "GamificationBadgeUser_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeUser" ADD CONSTRAINT "GamificationBadgeUser_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "GamificationChallenge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeUser" ADD CONSTRAINT "GamificationBadgeUser_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeUser" ADD CONSTRAINT "GamificationBadgeUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_report_message_group_id_fkey" FOREIGN KEY ("report_message_group_id") REFERENCES "DiscussChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_report_template_id_fkey" FOREIGN KEY ("report_template_id") REFERENCES "MailTemplate"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_reward_first_id_fkey" FOREIGN KEY ("reward_first_id") REFERENCES "GamificationBadge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_reward_id_fkey" FOREIGN KEY ("reward_id") REFERENCES "GamificationBadge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_reward_second_id_fkey" FOREIGN KEY ("reward_second_id") REFERENCES "GamificationBadge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_reward_third_id_fkey" FOREIGN KEY ("reward_third_id") REFERENCES "GamificationBadge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallengeLine" ADD CONSTRAINT "GamificationChallengeLine_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "GamificationChallenge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallengeLine" ADD CONSTRAINT "GamificationChallengeLine_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "GamificationGoalDefinition"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoal" ADD CONSTRAINT "GamificationGoal_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "GamificationChallenge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoal" ADD CONSTRAINT "GamificationGoal_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "GamificationGoalDefinition"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoal" ADD CONSTRAINT "GamificationGoal_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "GamificationChallengeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoal" ADD CONSTRAINT "GamificationGoal_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionWindow"("action_id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_batch_distinctive_field_fkey" FOREIGN KEY ("batch_distinctive_field") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_field_date_id_fkey" FOREIGN KEY ("field_date_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationKarmaTracking" ADD CONSTRAINT "GamificationKarmaTracking_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BadgeUnlockedDefinition" ADD CONSTRAINT "BadgeUnlockedDefinition_gamification_badge_id_fkey" FOREIGN KEY ("gamification_badge_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BadgeUnlockedDefinition" ADD CONSTRAINT "BadgeUnlockedDefinition_gamification_goal_definition_id_fkey" FOREIGN KEY ("gamification_goal_definition_id") REFERENCES "GamificationGoalDefinition"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeRuleBadge" ADD CONSTRAINT "GamificationBadgeRuleBadge_badge1_id_fkey" FOREIGN KEY ("badge1_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeRuleBadge" ADD CONSTRAINT "GamificationBadgeRuleBadge_badge2_id_fkey" FOREIGN KEY ("badge2_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallengeUsers" ADD CONSTRAINT "GamificationChallengeUsers_gamification_challenge_id_fkey" FOREIGN KEY ("gamification_challenge_id") REFERENCES "GamificationChallenge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationChallengeUsers" ADD CONSTRAINT "GamificationChallengeUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationInvitedUserIds" ADD CONSTRAINT "GamificationInvitedUserIds_gamification_challenge_id_fkey" FOREIGN KEY ("gamification_challenge_id") REFERENCES "GamificationChallenge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationInvitedUserIds" ADD CONSTRAINT "GamificationInvitedUserIds_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RelBadgeAuthUsers" ADD CONSTRAINT "RelBadgeAuthUsers_gamification_badge_id_fkey" FOREIGN KEY ("gamification_badge_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RelBadgeAuthUsers" ADD CONSTRAINT "RelBadgeAuthUsers_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserGamification" ADD CONSTRAINT "UserGamification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserGamification" ADD CONSTRAINT "UserGamification_next_rank_id_fkey" FOREIGN KEY ("next_rank_id") REFERENCES "GamificationKarmaRank"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserGamification" ADD CONSTRAINT "UserGamification_rank_id_fkey" FOREIGN KEY ("rank_id") REFERENCES "GamificationKarmaRank"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "GamificationBadge" ADD CONSTRAINT "GamificationBadge_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "GamificationBadge" ADD CONSTRAINT "GamificationBadge_level_check" CHECK ("level" IS NULL OR "level" IN ('bronze', 'silver', 'gold'));
ALTER TABLE "GamificationBadge" ADD CONSTRAINT "GamificationBadge_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "GamificationBadge" ADD CONSTRAINT "GamificationBadge_rule_auth_check" CHECK ("rule_auth" IS NULL OR "rule_auth" IN ('everyone', 'users', 'having', 'nobody'));
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_period_check" CHECK ("period" IS NULL OR "period" IN ('once', 'daily', 'weekly', 'monthly', 'yearly'));
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_report_message_frequency_check" CHECK ("report_message_frequency" IS NULL OR "report_message_frequency" IN ('never', 'onchange', 'daily', 'weekly', 'monthly', 'yearly'));
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'inprogress', 'done'));
ALTER TABLE "GamificationChallenge" ADD CONSTRAINT "GamificationChallenge_visibility_mode_check" CHECK ("visibility_mode" IS NULL OR "visibility_mode" IN ('personal', 'ranking'));
ALTER TABLE "GamificationGoal" ADD CONSTRAINT "GamificationGoal_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'inprogress', 'reached', 'failed', 'canceled'));
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_computation_mode_check" CHECK ("computation_mode" IS NULL OR "computation_mode" IN ('manually', 'count', 'sum', 'python'));
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_condition_check" CHECK ("condition" IS NULL OR "condition" IN ('higher', 'lower'));
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_display_mode_check" CHECK ("display_mode" IS NULL OR "display_mode" IN ('progress', 'boolean'));
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "GamificationGoalDefinition" ADD CONSTRAINT "GamificationGoalDefinition_suffix_object_check" CHECK ("suffix" IS NULL OR jsonb_typeof("suffix") = 'object');
ALTER TABLE "GamificationKarmaRank" ADD CONSTRAINT "GamificationKarmaRank_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "GamificationKarmaRank" ADD CONSTRAINT "GamificationKarmaRank_description_motivational_object_check" CHECK ("description_motivational" IS NULL OR jsonb_typeof("description_motivational") = 'object');
ALTER TABLE "GamificationKarmaRank" ADD CONSTRAINT "GamificationKarmaRank_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "GamificationKarmaRank" ADD CONSTRAINT "gamification_karma_rank__karma_min_check" CHECK (karma_min > 0);
