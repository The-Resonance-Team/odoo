-- Slice S8, addon `event`: event.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "EventEvent" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "address_id" BIGINT,
    "badge_format" TEXT NOT NULL,
    "company_id" BIGINT,
    "country_id" BIGINT,
    "date_begin" TIMESTAMPTZ(6) NOT NULL,
    "date_end" TIMESTAMPTZ(6) NOT NULL,
    "date_tz" TEXT NOT NULL,
    "description" JSONB,
    "event_type_id" BIGINT,
    "event_url" TEXT,
    "is_multi_slots" BOOLEAN,
    "kanban_state" TEXT,
    "lang" TEXT,
    "name" JSONB NOT NULL,
    "note" TEXT,
    "organizer_id" BIGINT,
    "registration_properties_definition" JSONB,
    "seats_limited" BOOLEAN NOT NULL,
    "seats_max" INTEGER,
    "stage_id" BIGINT,
    "ticket_instructions" JSONB,
    "user_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventEvent_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventEventTicket" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" TEXT,
    "end_sale_datetime" TIMESTAMPTZ(6),
    "entry_limit" INTEGER,
    "event_id" BIGINT NOT NULL,
    "event_type_id" BIGINT,
    "limit_max_per_order" INTEGER,
    "start_sale_datetime" TIMESTAMPTZ(6),
    "sequence" INTEGER,
    "seats_max" INTEGER,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "seats_limited" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventEventTicket_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventMail" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "error_datetime" TIMESTAMPTZ(6),
    "event_id" BIGINT NOT NULL,
    "interval_nbr" INTEGER,
    "interval_type" TEXT NOT NULL,
    "interval_unit" TEXT NOT NULL,
    "last_registration_id" BIGINT,
    "mail_count_done" INTEGER,
    "mail_done" BOOLEAN,
    "scheduled_date" TIMESTAMPTZ(6),
    "sequence" INTEGER,
    "template_ref" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventMail_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventMailRegistration" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "mail_sent" BOOLEAN,
    "registration_id" BIGINT NOT NULL,
    "scheduled_date" TIMESTAMPTZ(6),
    "scheduler_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventMailRegistration_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventMailSlot" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "event_slot_id" BIGINT NOT NULL,
    "last_registration_id" BIGINT,
    "mail_count_done" INTEGER,
    "mail_done" BOOLEAN,
    "scheduled_date" TIMESTAMPTZ(6),
    "scheduler_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventMailSlot_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventQuestion" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "is_default" BOOLEAN,
    "is_mandatory_answer" BOOLEAN,
    "is_reusable" BOOLEAN,
    "once_per_order" BOOLEAN,
    "question_type" TEXT NOT NULL,
    "sequence" INTEGER,
    "title" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventQuestion_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventQuestionAnswer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "question_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventQuestionAnswer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventRegistration" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "barcode" TEXT,
    "company_id" BIGINT,
    "company_name" TEXT,
    "date_closed" TIMESTAMPTZ(6),
    "email" TEXT,
    "event_begin_date" TIMESTAMPTZ(6),
    "event_id" BIGINT NOT NULL,
    "event_slot_id" BIGINT,
    "event_ticket_id" BIGINT,
    "main_registration_id" BIGINT,
    "name" TEXT,
    "partner_id" BIGINT,
    "phone" TEXT,
    "registration_properties" JSONB,
    "state" TEXT,
    "utm_campaign_id" BIGINT,
    "utm_medium_id" BIGINT,
    "utm_source_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventRegistration_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventRegistrationAnswer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "question_id" BIGINT NOT NULL,
    "registration_id" BIGINT NOT NULL,
    "value_answer_id" BIGINT,
    "value_text_box" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventRegistrationAnswer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventSlot" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "date" DATE NOT NULL,
    "end_datetime" TIMESTAMPTZ(6),
    "end_hour" DOUBLE PRECISION NOT NULL,
    "event_id" BIGINT NOT NULL,
    "start_datetime" TIMESTAMPTZ(6),
    "start_hour" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventSlot_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventStage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" JSONB,
    "fold" BOOLEAN,
    "name" JSONB NOT NULL,
    "pipe_end" BOOLEAN,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventStage_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventTag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category_id" BIGINT NOT NULL,
    "category_sequence" INTEGER,
    "color" INTEGER,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventTag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventTagCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventTagCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "default_timezone" TEXT,
    "has_seats_limitation" BOOLEAN,
    "name" JSONB NOT NULL,
    "note" TEXT,
    "seats_max" INTEGER,
    "sequence" INTEGER,
    "ticket_instructions" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventTypeMail" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "event_type_id" BIGINT NOT NULL,
    "interval_nbr" INTEGER,
    "interval_type" TEXT NOT NULL,
    "interval_unit" TEXT NOT NULL,
    "template_ref" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventTypeMail_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventTypeTicket" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "description" JSONB,
    "event_type_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "seats_limited" BOOLEAN,
    "seats_max" INTEGER,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventTypeTicket_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventEventEventQuestion" (
    "event_event_id" BIGINT NOT NULL,
    "event_question_id" BIGINT NOT NULL,

    CONSTRAINT "EventEventEventQuestion_pkey" PRIMARY KEY ("event_event_id","event_question_id")
);


-- CreateTable
CREATE TABLE "EventEventEventTag" (
    "event_event_id" BIGINT NOT NULL,
    "event_tag_id" BIGINT NOT NULL,

    CONSTRAINT "EventEventEventTag_pkey" PRIMARY KEY ("event_event_id","event_tag_id")
);


-- CreateTable
CREATE TABLE "EventQuestionEventType" (
    "event_type_id" BIGINT NOT NULL,
    "event_question_id" BIGINT NOT NULL,

    CONSTRAINT "EventQuestionEventType_pkey" PRIMARY KEY ("event_type_id","event_question_id")
);


-- CreateTable
CREATE TABLE "EventTagEventType" (
    "event_type_id" BIGINT NOT NULL,
    "event_tag_id" BIGINT NOT NULL,

    CONSTRAINT "EventTagEventType_pkey" PRIMARY KEY ("event_type_id","event_tag_id")
);


-- CreateTable
CREATE TABLE "DigestDigestEvent" (
    "digest_digest_id" BIGINT NOT NULL,
    "kpi_nbr_of_registrations" BOOLEAN,

    CONSTRAINT "DigestDigestEvent_pkey" PRIMARY KEY ("digest_digest_id")
);


-- CreateIndex
CREATE INDEX "EventEvent_address_id_idx" ON "EventEvent"("address_id");


-- CreateIndex
CREATE INDEX "EventEvent_company_id_idx" ON "EventEvent"("company_id");


-- CreateIndex
CREATE INDEX "EventEvent_country_id_idx" ON "EventEvent"("country_id");


-- CreateIndex
CREATE INDEX "EventEvent_event_type_id_idx" ON "EventEvent"("event_type_id");


-- CreateIndex
CREATE INDEX "EventEvent_organizer_id_idx" ON "EventEvent"("organizer_id");


-- CreateIndex
CREATE INDEX "EventEvent_stage_id_idx" ON "EventEvent"("stage_id");


-- CreateIndex
CREATE INDEX "EventEvent_user_id_idx" ON "EventEvent"("user_id");


-- CreateIndex
CREATE INDEX "EventEventTicket_event_id_idx" ON "EventEventTicket"("event_id");


-- CreateIndex
CREATE INDEX "EventEventTicket_event_type_id_idx" ON "EventEventTicket"("event_type_id");


-- CreateIndex
CREATE INDEX "EventMail_event_id_idx" ON "EventMail"("event_id");


-- CreateIndex
CREATE INDEX "EventMail_last_registration_id_idx" ON "EventMail"("last_registration_id");


-- CreateIndex
CREATE INDEX "EventMailRegistration_registration_id_idx" ON "EventMailRegistration"("registration_id");


-- CreateIndex
CREATE INDEX "EventMailRegistration_scheduler_id_idx" ON "EventMailRegistration"("scheduler_id");


-- CreateIndex
CREATE INDEX "EventMailSlot_event_slot_id_idx" ON "EventMailSlot"("event_slot_id");


-- CreateIndex
CREATE INDEX "EventMailSlot_last_registration_id_idx" ON "EventMailSlot"("last_registration_id");


-- CreateIndex
CREATE INDEX "EventMailSlot_scheduler_id_idx" ON "EventMailSlot"("scheduler_id");


-- CreateIndex
CREATE INDEX "EventQuestionAnswer_question_id_idx" ON "EventQuestionAnswer"("question_id");


-- CreateIndex
CREATE INDEX "EventRegistration_company_id_idx" ON "EventRegistration"("company_id");


-- CreateIndex
CREATE INDEX "EventRegistration_event_id_idx" ON "EventRegistration"("event_id");


-- CreateIndex
CREATE INDEX "EventRegistration_event_slot_id_idx" ON "EventRegistration"("event_slot_id");


-- CreateIndex
CREATE INDEX "EventRegistration_event_ticket_id_idx" ON "EventRegistration"("event_ticket_id");


-- CreateIndex
CREATE INDEX "EventRegistration_main_registration_id_idx" ON "EventRegistration"("main_registration_id");


-- CreateIndex
CREATE INDEX "EventRegistration_partner_id_idx" ON "EventRegistration"("partner_id");


-- CreateIndex
CREATE INDEX "EventRegistration_utm_campaign_id_idx" ON "EventRegistration"("utm_campaign_id");


-- CreateIndex
CREATE INDEX "EventRegistration_utm_medium_id_idx" ON "EventRegistration"("utm_medium_id");


-- CreateIndex
CREATE INDEX "EventRegistration_utm_source_id_idx" ON "EventRegistration"("utm_source_id");


-- CreateIndex
CREATE UNIQUE INDEX "event_registration__barcode_event_uniq" ON "EventRegistration"("barcode");


-- CreateIndex
CREATE INDEX "EventRegistrationAnswer_question_id_idx" ON "EventRegistrationAnswer"("question_id");


-- CreateIndex
CREATE INDEX "EventRegistrationAnswer_registration_id_idx" ON "EventRegistrationAnswer"("registration_id");


-- CreateIndex
CREATE INDEX "EventRegistrationAnswer_value_answer_id_idx" ON "EventRegistrationAnswer"("value_answer_id");


-- CreateIndex
CREATE INDEX "EventSlot_event_id_idx" ON "EventSlot"("event_id");


-- CreateIndex
CREATE INDEX "EventTag_category_id_idx" ON "EventTag"("category_id");


-- CreateIndex
CREATE INDEX "EventTypeMail_event_type_id_idx" ON "EventTypeMail"("event_type_id");


-- CreateIndex
CREATE INDEX "EventTypeTicket_event_type_id_idx" ON "EventTypeTicket"("event_type_id");


-- CreateIndex
CREATE INDEX "EventEventEventQuestion_event_question_id_event_event_id_idx" ON "EventEventEventQuestion"("event_question_id", "event_event_id");


-- CreateIndex
CREATE INDEX "EventEventEventTag_event_tag_id_event_event_id_idx" ON "EventEventEventTag"("event_tag_id", "event_event_id");


-- CreateIndex
CREATE INDEX "EventQuestionEventType_event_question_id_event_type_id_idx" ON "EventQuestionEventType"("event_question_id", "event_type_id");


-- CreateIndex
CREATE INDEX "EventTagEventType_event_tag_id_event_type_id_idx" ON "EventTagEventType"("event_tag_id", "event_type_id");


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "EventStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventTicket" ADD CONSTRAINT "EventEventTicket_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventTicket" ADD CONSTRAINT "EventEventTicket_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMail" ADD CONSTRAINT "EventMail_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMail" ADD CONSTRAINT "EventMail_last_registration_id_fkey" FOREIGN KEY ("last_registration_id") REFERENCES "EventRegistration"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMailRegistration" ADD CONSTRAINT "EventMailRegistration_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMailRegistration" ADD CONSTRAINT "EventMailRegistration_scheduler_id_fkey" FOREIGN KEY ("scheduler_id") REFERENCES "EventMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMailSlot" ADD CONSTRAINT "EventMailSlot_event_slot_id_fkey" FOREIGN KEY ("event_slot_id") REFERENCES "EventSlot"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMailSlot" ADD CONSTRAINT "EventMailSlot_last_registration_id_fkey" FOREIGN KEY ("last_registration_id") REFERENCES "EventRegistration"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventMailSlot" ADD CONSTRAINT "EventMailSlot_scheduler_id_fkey" FOREIGN KEY ("scheduler_id") REFERENCES "EventMail"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventQuestionAnswer" ADD CONSTRAINT "EventQuestionAnswer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "EventQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_event_slot_id_fkey" FOREIGN KEY ("event_slot_id") REFERENCES "EventSlot"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_event_ticket_id_fkey" FOREIGN KEY ("event_ticket_id") REFERENCES "EventEventTicket"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_main_registration_id_fkey" FOREIGN KEY ("main_registration_id") REFERENCES "EventRegistration"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_utm_campaign_id_fkey" FOREIGN KEY ("utm_campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_utm_medium_id_fkey" FOREIGN KEY ("utm_medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_utm_source_id_fkey" FOREIGN KEY ("utm_source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationAnswer" ADD CONSTRAINT "EventRegistrationAnswer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "EventQuestion"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationAnswer" ADD CONSTRAINT "EventRegistrationAnswer_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationAnswer" ADD CONSTRAINT "EventRegistrationAnswer_value_answer_id_fkey" FOREIGN KEY ("value_answer_id") REFERENCES "EventQuestionAnswer"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventSlot" ADD CONSTRAINT "EventSlot_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTag" ADD CONSTRAINT "EventTag_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "EventTagCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeMail" ADD CONSTRAINT "EventTypeMail_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeTicket" ADD CONSTRAINT "EventTypeTicket_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventEventQuestion" ADD CONSTRAINT "EventEventEventQuestion_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventEventQuestion" ADD CONSTRAINT "EventEventEventQuestion_event_question_id_fkey" FOREIGN KEY ("event_question_id") REFERENCES "EventQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventEventTag" ADD CONSTRAINT "EventEventEventTag_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventEventEventTag" ADD CONSTRAINT "EventEventEventTag_event_tag_id_fkey" FOREIGN KEY ("event_tag_id") REFERENCES "EventTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventQuestionEventType" ADD CONSTRAINT "EventQuestionEventType_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventQuestionEventType" ADD CONSTRAINT "EventQuestionEventType_event_question_id_fkey" FOREIGN KEY ("event_question_id") REFERENCES "EventQuestion"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagEventType" ADD CONSTRAINT "EventTagEventType_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTagEventType" ADD CONSTRAINT "EventTagEventType_event_tag_id_fkey" FOREIGN KEY ("event_tag_id") REFERENCES "EventTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestDigestEvent" ADD CONSTRAINT "DigestDigestEvent_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_badge_format_check" CHECK ("badge_format" IS NULL OR "badge_format" IN ('A4_french_fold', 'A6', 'four_per_sheet'));
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_kanban_state_check" CHECK ("kanban_state" IS NULL OR "kanban_state" IN ('normal', 'done', 'blocked', 'cancel'));
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventEvent" ADD CONSTRAINT "EventEvent_ticket_instructions_object_check" CHECK ("ticket_instructions" IS NULL OR jsonb_typeof("ticket_instructions") = 'object');
ALTER TABLE "EventEventTicket" ADD CONSTRAINT "EventEventTicket_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventEventTicket" ADD CONSTRAINT "EventEventTicket_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "EventMail" ADD CONSTRAINT "EventMail_interval_type_check" CHECK ("interval_type" IS NULL OR "interval_type" IN ('after_sub', 'before_event', 'after_event_start', 'after_event', 'before_event_end'));
ALTER TABLE "EventMail" ADD CONSTRAINT "EventMail_interval_unit_check" CHECK ("interval_unit" IS NULL OR "interval_unit" IN ('now', 'hours', 'days', 'weeks', 'months'));
ALTER TABLE "EventQuestion" ADD CONSTRAINT "EventQuestion_question_type_check" CHECK ("question_type" IS NULL OR "question_type" IN ('simple_choice', 'text_box', 'name', 'email', 'phone', 'company_name'));
ALTER TABLE "EventQuestion" ADD CONSTRAINT "EventQuestion_title_object_check" CHECK ("title" IS NULL OR jsonb_typeof("title") = 'object');
ALTER TABLE "EventQuestionAnswer" ADD CONSTRAINT "EventQuestionAnswer_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_state_check" CHECK ("state" IS NULL OR "state" IN ('draft', 'open', 'done', 'cancel'));
ALTER TABLE "EventStage" ADD CONSTRAINT "EventStage_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "EventStage" ADD CONSTRAINT "EventStage_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventTag" ADD CONSTRAINT "EventTag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventTagCategory" ADD CONSTRAINT "EventTagCategory_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventType" ADD CONSTRAINT "EventType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventType" ADD CONSTRAINT "EventType_ticket_instructions_object_check" CHECK ("ticket_instructions" IS NULL OR jsonb_typeof("ticket_instructions") = 'object');
ALTER TABLE "EventTypeMail" ADD CONSTRAINT "EventTypeMail_interval_type_check" CHECK ("interval_type" IS NULL OR "interval_type" IN ('after_sub', 'before_event', 'after_event_start', 'after_event', 'before_event_end'));
ALTER TABLE "EventTypeMail" ADD CONSTRAINT "EventTypeMail_interval_unit_check" CHECK ("interval_unit" IS NULL OR "interval_unit" IN ('now', 'hours', 'days', 'weeks', 'months'));
ALTER TABLE "EventTypeTicket" ADD CONSTRAINT "EventTypeTicket_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "EventTypeTicket" ADD CONSTRAINT "EventTypeTicket_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventRegistrationAnswer" ADD CONSTRAINT "event_registration_answer__value_check" CHECK (value_answer_id IS NOT NULL OR COALESCE(value_text_box, '') <> '');
ALTER TABLE "EventQuestion" ADD CONSTRAINT "event_question__check_default_question_is_reusable" CHECK (is_default IS DISTINCT FROM TRUE OR is_reusable IS TRUE);
