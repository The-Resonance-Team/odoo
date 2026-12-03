-- Slice S20, addon `website_event_track_quiz`: quizzes.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventTrackWebsiteEventTrackQuiz" (
    "event_track_id" BIGINT NOT NULL,
    "quiz_id" BIGINT,

    CONSTRAINT "EventTrackWebsiteEventTrackQuiz_pkey" PRIMARY KEY ("event_track_id")
);


-- CreateTable
CREATE TABLE "EventTrackVisitorWebsiteEventTrackQuiz" (
    "event_track_visitor_id" BIGINT NOT NULL,
    "quiz_completed" BOOLEAN,
    "quiz_points" INTEGER,

    CONSTRAINT "EventTrackVisitorWebsiteEventTrackQuiz_pkey" PRIMARY KEY ("event_track_visitor_id")
);


-- CreateTable
CREATE TABLE "event_quiz" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "event_id" BIGINT,
    "event_track_id" BIGINT,
    "name" JSONB NOT NULL,
    "repeatable" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_quiz_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_quiz_answer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "awarded_points" INTEGER,
    "comment" JSONB,
    "is_correct" BOOLEAN,
    "question_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "text_value" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_quiz_answer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_quiz_question" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "quiz_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_quiz_question_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "EventTrackWebsiteEventTrackQuiz_quiz_id_idx" ON "EventTrackWebsiteEventTrackQuiz"("quiz_id");


-- CreateIndex
CREATE INDEX "event_quiz_event_id_idx" ON "event_quiz"("event_id");


-- CreateIndex
CREATE INDEX "event_quiz_event_track_id_idx" ON "event_quiz"("event_track_id");


-- CreateIndex
CREATE INDEX "event_quiz_answer_question_id_idx" ON "event_quiz_answer"("question_id");


-- CreateIndex
CREATE INDEX "event_quiz_question_quiz_id_idx" ON "event_quiz_question"("quiz_id");


-- AddForeignKey
ALTER TABLE "EventTrackWebsiteEventTrackQuiz" ADD CONSTRAINT "EventTrackWebsiteEventTrackQuiz_event_track_id_fkey" FOREIGN KEY ("event_track_id") REFERENCES "event_track"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTrackWebsiteEventTrackQuiz" ADD CONSTRAINT "EventTrackWebsiteEventTrackQuiz_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "event_quiz"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTrackVisitorWebsiteEventTrackQuiz" ADD CONSTRAINT "EventTrackVisitorWebsiteEventTrackQuiz_event_track_visitor_fkey" FOREIGN KEY ("event_track_visitor_id") REFERENCES "event_track_visitor"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_quiz" ADD CONSTRAINT "event_quiz_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_quiz" ADD CONSTRAINT "event_quiz_event_track_id_fkey" FOREIGN KEY ("event_track_id") REFERENCES "event_track"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_quiz_answer" ADD CONSTRAINT "event_quiz_answer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "event_quiz_question"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_quiz_question" ADD CONSTRAINT "event_quiz_question_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "event_quiz"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "event_quiz" ADD CONSTRAINT "event_quiz_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "event_quiz_answer" ADD CONSTRAINT "event_quiz_answer_comment_object_check" CHECK ("comment" IS NULL OR jsonb_typeof("comment") = 'object');
ALTER TABLE "event_quiz_answer" ADD CONSTRAINT "event_quiz_answer_text_value_object_check" CHECK ("text_value" IS NULL OR jsonb_typeof("text_value") = 'object');
ALTER TABLE "event_quiz_question" ADD CONSTRAINT "event_quiz_question_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
