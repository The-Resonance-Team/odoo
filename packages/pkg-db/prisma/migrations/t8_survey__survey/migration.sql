-- Slice S8, addon `survey`: survey.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "DigestDigestSurvey" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_nbr_of_answers" BOOLEAN,
    "kpi_nbr_of_certified_participants" BOOLEAN,

    CONSTRAINT "DigestDigestSurvey_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateTable
CREATE TABLE "GamificationBadgeSurvey" (
    "gamification_badge_id" BIGINT NOT NULL,
    "survey_id" BIGINT,

    CONSTRAINT "GamificationBadgeSurvey_pkey" PRIMARY KEY ("gamification_badge_id")
);


-- CreateTable
CREATE TABLE "SurveyQuestion" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "answer_date" DATE,
    "answer_datetime" TIMESTAMPTZ(6),
    "answer_numerical_box" DOUBLE PRECISION,
    "answer_score" DOUBLE PRECISION,
    "comment_count_as_answer" BOOLEAN,
    "comments_allowed" BOOLEAN,
    "comments_message" JSONB,
    "constr_error_msg" JSONB,
    "constr_mandatory" BOOLEAN,
    "description" JSONB,
    "is_page" BOOLEAN,
    "is_scored_question" BOOLEAN,
    "is_time_customized" BOOLEAN,
    "is_time_limited" BOOLEAN,
    "matrix_subtype" TEXT,
    "page_id" BIGINT,
    "question_placeholder" JSONB,
    "question_type" TEXT,
    "random_questions_count" INTEGER,
    "save_as_email" BOOLEAN,
    "save_as_nickname" BOOLEAN,
    "scale_max" INTEGER,
    "scale_max_label" JSONB,
    "scale_min" INTEGER,
    "scale_min_label" JSONB,
    "sequence" INTEGER,
    "survey_id" BIGINT,
    "time_limit" INTEGER,
    "title" JSONB NOT NULL,
    "validation_email" BOOLEAN,
    "validation_error_msg" JSONB,
    "validation_length_max" INTEGER,
    "validation_length_min" INTEGER,
    "validation_max_date" DATE,
    "validation_max_datetime" TIMESTAMPTZ(6),
    "validation_max_float_value" DOUBLE PRECISION,
    "validation_min_date" DATE,
    "validation_min_datetime" TIMESTAMPTZ(6),
    "validation_min_float_value" DOUBLE PRECISION,
    "validation_required" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SurveyQuestion_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SurveyQuestionAnswer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "answer_score" DOUBLE PRECISION,
    "is_correct" BOOLEAN,
    "matrix_question_id" BIGINT,
    "question_id" BIGINT,
    "sequence" INTEGER,
    "value" JSONB,
    "value_image_filename" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SurveyQuestionAnswer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SurveySurvey" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_mode" TEXT NOT NULL,
    "access_token" TEXT,
    "active" BOOLEAN,
    "attempts_limit" INTEGER,
    "background_image_filename" TEXT,
    "certification" BOOLEAN,
    "certification_badge_id" BIGINT,
    "certification_give_badge" BOOLEAN,
    "certification_mail_template_id" BIGINT,
    "certification_report_layout" TEXT,
    "color" INTEGER,
    "description" JSONB,
    "description_done" JSONB,
    "is_attempts_limited" BOOLEAN,
    "is_time_limited" BOOLEAN,
    "progression_mode" TEXT,
    "questions_layout" TEXT NOT NULL,
    "questions_selection" TEXT NOT NULL,
    "scoring_success_min" DOUBLE PRECISION,
    "scoring_type" TEXT NOT NULL,
    "session_code" TEXT,
    "session_question_can_answer" BOOLEAN,
    "session_question_id" BIGINT,
    "session_question_start_time" TIMESTAMPTZ(6),
    "session_speed_rating" BOOLEAN,
    "session_speed_rating_time_limit" INTEGER,
    "session_start_time" TIMESTAMPTZ(6),
    "session_state" TEXT,
    "survey_type" TEXT NOT NULL,
    "time_limit" DOUBLE PRECISION,
    "title" JSONB NOT NULL,
    "user_id" BIGINT,
    "users_can_go_back" BOOLEAN,
    "users_login_required" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SurveySurvey_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SurveyUserInput" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT NOT NULL,
    "deadline" TIMESTAMPTZ(6),
    "email" TEXT,
    "end_datetime" TIMESTAMPTZ(6),
    "invite_token" TEXT,
    "is_session_answer" BOOLEAN,
    "lang_id" BIGINT,
    "last_displayed_page_id" BIGINT,
    "nickname" TEXT,
    "partner_id" BIGINT,
    "scoring_percentage" DOUBLE PRECISION,
    "scoring_success" BOOLEAN,
    "scoring_total" DECIMAL,
    "start_datetime" TIMESTAMPTZ(6),
    "state" TEXT,
    "survey_first_submitted" BOOLEAN,
    "survey_id" BIGINT NOT NULL,
    "test_entry" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SurveyUserInput_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "SurveyUserInputLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "answer_is_correct" BOOLEAN,
    "answer_score" DOUBLE PRECISION,
    "answer_type" TEXT,
    "matrix_row_id" BIGINT,
    "question_id" BIGINT NOT NULL,
    "question_sequence" INTEGER,
    "skipped" BOOLEAN,
    "suggested_answer_id" BIGINT,
    "survey_id" BIGINT,
    "user_input_id" BIGINT NOT NULL,
    "value_char_box" TEXT,
    "value_date" DATE,
    "value_datetime" TIMESTAMPTZ(6),
    "value_numerical_box" DOUBLE PRECISION,
    "value_scale" INTEGER,
    "value_text_box" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SurveyUserInputLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ResLangSurveySurvey" (
    "survey_survey_id" BIGINT NOT NULL,
    "res_lang_id" BIGINT NOT NULL,

    CONSTRAINT "ResLangSurveySurvey_pkey" PRIMARY KEY ("survey_survey_id","res_lang_id")
);


-- CreateTable
CREATE TABLE "ResUsersSurveySurvey" (
    "survey_survey_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "ResUsersSurveySurvey_pkey" PRIMARY KEY ("survey_survey_id","res_users_id")
);


-- CreateTable
CREATE TABLE "SurveyQuestionSurveyQuestionAnswer" (
    "survey_question_id" BIGINT NOT NULL,
    "survey_question_answer_id" BIGINT NOT NULL,

    CONSTRAINT "SurveyQuestionSurveyQuestionAnswer_pkey" PRIMARY KEY ("survey_question_id","survey_question_answer_id")
);


-- CreateTable
CREATE TABLE "SurveyQuestionSurveyUserInput" (
    "survey_user_input_id" BIGINT NOT NULL,
    "survey_question_id" BIGINT NOT NULL,

    CONSTRAINT "SurveyQuestionSurveyUserInput_pkey" PRIMARY KEY ("survey_user_input_id","survey_question_id")
);


-- CreateIndex
CREATE INDEX "GamificationBadgeSurvey_survey_id_idx" ON "GamificationBadgeSurvey"("survey_id");


-- CreateIndex
CREATE INDEX "SurveyQuestion_page_id_idx" ON "SurveyQuestion"("page_id");


-- CreateIndex
CREATE INDEX "SurveyQuestion_survey_id_idx" ON "SurveyQuestion"("survey_id");


-- CreateIndex
CREATE INDEX "SurveyQuestionAnswer_matrix_question_id_idx" ON "SurveyQuestionAnswer"("matrix_question_id");


-- CreateIndex
CREATE INDEX "SurveyQuestionAnswer_question_id_idx" ON "SurveyQuestionAnswer"("question_id");


-- CreateIndex
CREATE INDEX "SurveySurvey_certification_mail_template_id_idx" ON "SurveySurvey"("certification_mail_template_id");


-- CreateIndex
CREATE INDEX "SurveySurvey_session_question_id_idx" ON "SurveySurvey"("session_question_id");


-- CreateIndex
CREATE INDEX "SurveySurvey_user_id_idx" ON "SurveySurvey"("user_id");


-- CreateIndex
CREATE UNIQUE INDEX "survey_survey__access_token_unique" ON "SurveySurvey"("access_token");


-- CreateIndex
CREATE UNIQUE INDEX "survey_survey__session_code_unique" ON "SurveySurvey"("session_code");


-- CreateIndex
CREATE UNIQUE INDEX "survey_survey__badge_uniq" ON "SurveySurvey"("certification_badge_id");


-- CreateIndex
CREATE INDEX "SurveyUserInput_lang_id_idx" ON "SurveyUserInput"("lang_id");


-- CreateIndex
CREATE INDEX "SurveyUserInput_last_displayed_page_id_idx" ON "SurveyUserInput"("last_displayed_page_id");


-- CreateIndex
CREATE INDEX "SurveyUserInput_partner_id_idx" ON "SurveyUserInput"("partner_id");


-- CreateIndex
CREATE INDEX "SurveyUserInput_survey_id_idx" ON "SurveyUserInput"("survey_id");


-- CreateIndex
CREATE UNIQUE INDEX "survey_user_input__unique_token" ON "SurveyUserInput"("access_token");


-- CreateIndex
CREATE INDEX "SurveyUserInputLine_matrix_row_id_idx" ON "SurveyUserInputLine"("matrix_row_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputLine_question_id_idx" ON "SurveyUserInputLine"("question_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputLine_suggested_answer_id_idx" ON "SurveyUserInputLine"("suggested_answer_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputLine_survey_id_idx" ON "SurveyUserInputLine"("survey_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputLine_user_input_id_idx" ON "SurveyUserInputLine"("user_input_id");


-- CreateIndex
CREATE INDEX "ResLangSurveySurvey_res_lang_id_survey_survey_id_idx" ON "ResLangSurveySurvey"("res_lang_id", "survey_survey_id");


-- CreateIndex
CREATE INDEX "ResUsersSurveySurvey_res_users_id_survey_survey_id_idx" ON "ResUsersSurveySurvey"("res_users_id", "survey_survey_id");


-- CreateIndex
CREATE INDEX "SurveyQuestionSurveyQuestionAnswer_survey_question_answer_i_idx" ON "SurveyQuestionSurveyQuestionAnswer"("survey_question_answer_id", "survey_question_id");


-- CreateIndex
CREATE INDEX "SurveyQuestionSurveyUserInput_survey_question_id_survey_use_idx" ON "SurveyQuestionSurveyUserInput"("survey_question_id", "survey_user_input_id");


-- AddForeignKey
ALTER TABLE "DigestDigestSurvey" ADD CONSTRAINT "DigestDigestSurvey_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeSurvey" ADD CONSTRAINT "GamificationBadgeSurvey_gamification_badge_id_fkey" FOREIGN KEY ("gamification_badge_id") REFERENCES "GamificationBadge"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeSurvey" ADD CONSTRAINT "GamificationBadgeSurvey_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "SurveyQuestion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionAnswer" ADD CONSTRAINT "SurveyQuestionAnswer_matrix_question_id_fkey" FOREIGN KEY ("matrix_question_id") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionAnswer" ADD CONSTRAINT "SurveyQuestionAnswer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_certification_badge_id_fkey" FOREIGN KEY ("certification_badge_id") REFERENCES "GamificationBadge"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_certification_mail_template_id_fkey" FOREIGN KEY ("certification_mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_session_question_id_fkey" FOREIGN KEY ("session_question_id") REFERENCES "SurveyQuestion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInput" ADD CONSTRAINT "SurveyUserInput_lang_id_fkey" FOREIGN KEY ("lang_id") REFERENCES "Language"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInput" ADD CONSTRAINT "SurveyUserInput_last_displayed_page_id_fkey" FOREIGN KEY ("last_displayed_page_id") REFERENCES "SurveyQuestion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInput" ADD CONSTRAINT "SurveyUserInput_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInput" ADD CONSTRAINT "SurveyUserInput_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_matrix_row_id_fkey" FOREIGN KEY ("matrix_row_id") REFERENCES "SurveyQuestionAnswer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_suggested_answer_id_fkey" FOREIGN KEY ("suggested_answer_id") REFERENCES "SurveyQuestionAnswer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_user_input_id_fkey" FOREIGN KEY ("user_input_id") REFERENCES "SurveyUserInput"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResLangSurveySurvey" ADD CONSTRAINT "ResLangSurveySurvey_survey_survey_id_fkey" FOREIGN KEY ("survey_survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResLangSurveySurvey" ADD CONSTRAINT "ResLangSurveySurvey_res_lang_id_fkey" FOREIGN KEY ("res_lang_id") REFERENCES "Language"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResUsersSurveySurvey" ADD CONSTRAINT "ResUsersSurveySurvey_survey_survey_id_fkey" FOREIGN KEY ("survey_survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResUsersSurveySurvey" ADD CONSTRAINT "ResUsersSurveySurvey_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionSurveyQuestionAnswer" ADD CONSTRAINT "SurveyQuestionSurveyQuestionAnswer_survey_question_id_fkey" FOREIGN KEY ("survey_question_id") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionSurveyQuestionAnswer" ADD CONSTRAINT "SurveyQuestionSurveyQuestionAnswer_survey_question_answer__fkey" FOREIGN KEY ("survey_question_answer_id") REFERENCES "SurveyQuestionAnswer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionSurveyUserInput" ADD CONSTRAINT "SurveyQuestionSurveyUserInput_survey_user_input_id_fkey" FOREIGN KEY ("survey_user_input_id") REFERENCES "SurveyUserInput"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyQuestionSurveyUserInput" ADD CONSTRAINT "SurveyQuestionSurveyUserInput_survey_question_id_fkey" FOREIGN KEY ("survey_question_id") REFERENCES "SurveyQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_comments_message_object_check" CHECK ("comments_message" IS NULL OR jsonb_typeof("comments_message") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_constr_error_msg_object_check" CHECK ("constr_error_msg" IS NULL OR jsonb_typeof("constr_error_msg") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_matrix_subtype_check" CHECK ("matrix_subtype" IS NULL OR "matrix_subtype" IN ('simple', 'multiple'));
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_question_placeholder_object_check" CHECK ("question_placeholder" IS NULL OR jsonb_typeof("question_placeholder") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_question_type_check" CHECK ("question_type" IS NULL OR "question_type" IN ('simple_choice', 'multiple_choice', 'text_box', 'char_box', 'numerical_box', 'scale', 'date', 'datetime', 'matrix'));
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_scale_max_label_object_check" CHECK ("scale_max_label" IS NULL OR jsonb_typeof("scale_max_label") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_scale_min_label_object_check" CHECK ("scale_min_label" IS NULL OR jsonb_typeof("scale_min_label") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_title_object_check" CHECK ("title" IS NULL OR jsonb_typeof("title") = 'object');
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "SurveyQuestion_validation_error_msg_object_check" CHECK ("validation_error_msg" IS NULL OR jsonb_typeof("validation_error_msg") = 'object');
ALTER TABLE "SurveyQuestionAnswer" ADD CONSTRAINT "SurveyQuestionAnswer_value_object_check" CHECK ("value" IS NULL OR jsonb_typeof("value") = 'object');
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_access_mode_check" CHECK ("access_mode" IS NULL OR "access_mode" IN ('public', 'token'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_certification_report_layout_check" CHECK ("certification_report_layout" IS NULL OR "certification_report_layout" IN ('modern_company', 'modern_black', 'minimal_company', 'minimal_black', 'classic-1_company', 'classic-1_black', 'classic-2_company', 'classic-2_black'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_description_done_object_check" CHECK ("description_done" IS NULL OR jsonb_typeof("description_done") = 'object');
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_progression_mode_check" CHECK ("progression_mode" IS NULL OR "progression_mode" IN ('percent', 'number'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_questions_layout_check" CHECK ("questions_layout" IS NULL OR "questions_layout" IN ('page_per_question', 'page_per_section', 'one_page'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_questions_selection_check" CHECK ("questions_selection" IS NULL OR "questions_selection" IN ('all', 'random'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_scoring_type_check" CHECK ("scoring_type" IS NULL OR "scoring_type" IN ('no_scoring', 'scoring_with_answers_after_page', 'scoring_with_answers', 'scoring_without_answers'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_session_state_check" CHECK ("session_state" IS NULL OR "session_state" IN ('ready', 'in_progress'));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "SurveySurvey_title_object_check" CHECK ("title" IS NULL OR jsonb_typeof("title") = 'object');
ALTER TABLE "SurveyUserInput" ADD CONSTRAINT "SurveyUserInput_state_check" CHECK ("state" IS NULL OR "state" IN ('new', 'in_progress', 'done'));
ALTER TABLE "SurveyUserInputLine" ADD CONSTRAINT "SurveyUserInputLine_answer_type_check" CHECK ("answer_type" IS NULL OR "answer_type" IN ('text_box', 'char_box', 'numerical_box', 'scale', 'date', 'datetime', 'suggestion'));
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__positive_len_min" CHECK (validation_length_min >= 0);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__positive_len_max" CHECK (validation_length_max >= 0);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__validation_length" CHECK (validation_length_min <= validation_length_max);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__validation_float" CHECK (validation_min_float_value <= validation_max_float_value);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__validation_date" CHECK (validation_min_date <= validation_max_date);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__validation_datetime" CHECK (validation_min_datetime <= validation_max_datetime);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__positive_answer_score" CHECK (answer_score >= 0);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__scored_datetime_have_answers" CHECK (is_scored_question != TRUE OR question_type != 'datetime' OR answer_datetime IS NOT NULL);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__scored_date_have_answers" CHECK (is_scored_question != TRUE OR question_type != 'date' OR answer_date IS NOT NULL);
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__scale" CHECK (question_type != 'scale' OR (scale_min >= 0 AND scale_max <= 10 AND scale_min < scale_max));
ALTER TABLE "SurveyQuestion" ADD CONSTRAINT "survey_question__is_time_limited_have_time_limit" CHECK (is_time_limited != TRUE OR time_limit IS NOT NULL AND time_limit > 0);
ALTER TABLE "SurveyQuestionAnswer" ADD CONSTRAINT "survey_question_answer__value_not_empty" CHECK (value IS NOT NULL OR value_image_filename IS NOT NULL);
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "survey_survey__certification_check" CHECK (scoring_type != 'no_scoring' OR certification = FALSE);
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "survey_survey__scoring_success_min_check" CHECK (scoring_success_min IS NULL OR (scoring_success_min >= 0 AND scoring_success_min <= 100));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "survey_survey__time_limit_check" CHECK ((is_time_limited = FALSE) OR (time_limit IS NOT NULL AND time_limit > 0));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "survey_survey__attempts_limit_check" CHECK ((is_attempts_limited = FALSE) OR (attempts_limit IS NOT NULL AND attempts_limit > 0));
ALTER TABLE "SurveySurvey" ADD CONSTRAINT "survey_survey__session_speed_rating_has_time_limit" CHECK (session_speed_rating != TRUE OR session_speed_rating_time_limit IS NOT NULL AND session_speed_rating_time_limit > 0);
