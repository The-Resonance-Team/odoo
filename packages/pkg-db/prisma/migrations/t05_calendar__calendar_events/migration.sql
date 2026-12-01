-- Slice S2, addon `calendar`: calendar events.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "CalendarAlarm" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "alarm_type" TEXT NOT NULL,
    "body" TEXT,
    "duration" INTEGER NOT NULL,
    "duration_minutes" INTEGER,
    "interval" TEXT NOT NULL,
    "mail_template_id" BIGINT,
    "name" JSONB NOT NULL,
    "notify_responsible" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarAlarm_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarAttendee" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT,
    "availability" TEXT,
    "common_name" TEXT,
    "event_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarAttendee_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarCalendar" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "calendar_default_privacy" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarCalendar_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT,
    "active" BOOLEAN,
    "allday" BOOLEAN,
    "calendar_id" BIGINT,
    "description" TEXT,
    "duration" DOUBLE PRECISION,
    "follow_recurrence" BOOLEAN,
    "is_draft" BOOLEAN,
    "location" TEXT,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "privacy" TEXT,
    "recurrence_id" BIGINT,
    "recurrency" BOOLEAN,
    "res_id" BIGINT,
    "res_model" TEXT,
    "res_model_id" BIGINT,
    "show_as" TEXT NOT NULL,
    "start" TIMESTAMPTZ(6) NOT NULL,
    "start_date" DATE,
    "stop" TIMESTAMPTZ(6) NOT NULL,
    "stop_date" DATE,
    "user_id" BIGINT,
    "videocall_channel_id" BIGINT,
    "videocall_location" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarEventType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "color" INTEGER,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarEventType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarFilters" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "partner_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarFilters_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarRecurrence" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "base_event_id" BIGINT,
    "byday" TEXT,
    "count" INTEGER,
    "day" INTEGER,
    "end_type" TEXT,
    "event_tz" TEXT,
    "fri" BOOLEAN,
    "interval" INTEGER,
    "mon" BOOLEAN,
    "month_by" TEXT,
    "name" TEXT,
    "rrule" TEXT,
    "rrule_type" TEXT,
    "sat" BOOLEAN,
    "sun" BOOLEAN,
    "thu" BOOLEAN,
    "trigger_id" BIGINT,
    "tue" BOOLEAN,
    "until" DATE,
    "wed" BOOLEAN,
    "weekday" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarRecurrence_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarUser" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_role" TEXT NOT NULL,
    "calendar_id" BIGINT NOT NULL,
    "filter_color" INTEGER,
    "is_filter_active" BOOLEAN,
    "is_filter_checked" BOOLEAN,
    "is_primary" BOOLEAN,
    "name" TEXT,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CalendarUser_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CalendarEventAlarm" (
    "calendar_event_id" BIGINT NOT NULL,
    "calendar_alarm_id" BIGINT NOT NULL,

    CONSTRAINT "CalendarEventAlarm_pkey" PRIMARY KEY ("calendar_event_id","calendar_alarm_id")
);


-- CreateTable
CREATE TABLE "CalendarEventPartner" (
    "res_partner_id" BIGINT NOT NULL,
    "calendar_event_id" BIGINT NOT NULL,

    CONSTRAINT "CalendarEventPartner_pkey" PRIMARY KEY ("res_partner_id","calendar_event_id")
);


-- CreateTable
CREATE TABLE "CalendarEventTypeLink" (
    "event_id" BIGINT NOT NULL,
    "type_id" BIGINT NOT NULL,

    CONSTRAINT "CalendarEventTypeLink_pkey" PRIMARY KEY ("event_id","type_id")
);


-- CreateTable
CREATE TABLE "PartnerCalendar" (
    "partner_id" BIGINT NOT NULL,
    "calendar_last_notif_ack" TIMESTAMPTZ(6),

    CONSTRAINT "PartnerCalendar_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UserCalendar" (
    "user_id" BIGINT NOT NULL,
    "primary_calendar_id" BIGINT,

    CONSTRAINT "UserCalendar_pkey" PRIMARY KEY ("user_id")
);


-- CreateTable
CREATE TABLE "UserSettingsCalendar" (
    "user_settings_id" BIGINT NOT NULL,
    "calendar_show_activities" BOOLEAN,

    CONSTRAINT "UserSettingsCalendar_pkey" PRIMARY KEY ("user_settings_id")
);


-- CreateTable
CREATE TABLE "MailActivityCalendar" (
    "mail_activity_id" BIGINT NOT NULL,
    "calendar_event_id" BIGINT,

    CONSTRAINT "MailActivityCalendar_pkey" PRIMARY KEY ("mail_activity_id")
);


-- CreateIndex
CREATE INDEX "CalendarAlarm_mail_template_id_idx" ON "CalendarAlarm"("mail_template_id");


-- CreateIndex
CREATE INDEX "CalendarAttendee_event_id_idx" ON "CalendarAttendee"("event_id");


-- CreateIndex
CREATE INDEX "CalendarAttendee_partner_id_idx" ON "CalendarAttendee"("partner_id");


-- CreateIndex
CREATE INDEX "CalendarEvent_calendar_id_idx" ON "CalendarEvent"("calendar_id");


-- CreateIndex
CREATE INDEX "CalendarEvent_recurrence_id_idx" ON "CalendarEvent"("recurrence_id");


-- CreateIndex
CREATE INDEX "CalendarEvent_res_model_id_idx" ON "CalendarEvent"("res_model_id");


-- CreateIndex
CREATE INDEX "CalendarEvent_start_idx" ON "CalendarEvent"("start");


-- CreateIndex
CREATE INDEX "CalendarEvent_user_id_idx" ON "CalendarEvent"("user_id");


-- CreateIndex
CREATE INDEX "CalendarEvent_videocall_channel_id_idx" ON "CalendarEvent"("videocall_channel_id");


-- CreateIndex
CREATE UNIQUE INDEX "calendar_event__access_token_unique" ON "CalendarEvent"("access_token");


-- CreateIndex
CREATE UNIQUE INDEX "calendar_event_type__name_uniq" ON "CalendarEventType"("name");


-- CreateIndex
CREATE INDEX "CalendarFilters_partner_id_idx" ON "CalendarFilters"("partner_id");


-- CreateIndex
CREATE UNIQUE INDEX "calendar_filters__user_id_partner_id_unique" ON "CalendarFilters"("user_id", "partner_id");


-- CreateIndex
CREATE INDEX "CalendarRecurrence_base_event_id_idx" ON "CalendarRecurrence"("base_event_id");


-- CreateIndex
CREATE INDEX "CalendarRecurrence_trigger_id_idx" ON "CalendarRecurrence"("trigger_id");


-- CreateIndex
CREATE INDEX "CalendarUser_calendar_id_idx" ON "CalendarUser"("calendar_id");


-- CreateIndex
CREATE UNIQUE INDEX "calendar_user__unique_user_per_calendar" ON "CalendarUser"("user_id", "calendar_id");


-- CreateIndex
CREATE UNIQUE INDEX "calendar_user__single_primary_calendar_per_user" ON "CalendarUser"("user_id") WHERE (is_primary);


-- CreateIndex
CREATE INDEX "CalendarEventAlarm_calendar_alarm_id_calendar_event_id_idx" ON "CalendarEventAlarm"("calendar_alarm_id", "calendar_event_id");


-- CreateIndex
CREATE INDEX "CalendarEventPartner_calendar_event_id_res_partner_id_idx" ON "CalendarEventPartner"("calendar_event_id", "res_partner_id");


-- CreateIndex
CREATE INDEX "CalendarEventTypeLink_type_id_event_id_idx" ON "CalendarEventTypeLink"("type_id", "event_id");


-- CreateIndex
CREATE INDEX "UserCalendar_primary_calendar_id_idx" ON "UserCalendar"("primary_calendar_id");


-- CreateIndex
CREATE INDEX "MailActivityCalendar_calendar_event_id_idx" ON "MailActivityCalendar"("calendar_event_id");


-- AddForeignKey
ALTER TABLE "CalendarAlarm" ADD CONSTRAINT "CalendarAlarm_mail_template_id_fkey" FOREIGN KEY ("mail_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarAttendee" ADD CONSTRAINT "CalendarAttendee_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarAttendee" ADD CONSTRAINT "CalendarAttendee_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "CalendarCalendar"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_recurrence_id_fkey" FOREIGN KEY ("recurrence_id") REFERENCES "CalendarRecurrence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_videocall_channel_id_fkey" FOREIGN KEY ("videocall_channel_id") REFERENCES "DiscussChannel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarFilters" ADD CONSTRAINT "CalendarFilters_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarFilters" ADD CONSTRAINT "CalendarFilters_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarRecurrence" ADD CONSTRAINT "CalendarRecurrence_base_event_id_fkey" FOREIGN KEY ("base_event_id") REFERENCES "CalendarEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarRecurrence" ADD CONSTRAINT "CalendarRecurrence_trigger_id_fkey" FOREIGN KEY ("trigger_id") REFERENCES "CronTrigger"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarUser" ADD CONSTRAINT "CalendarUser_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "CalendarCalendar"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarUser" ADD CONSTRAINT "CalendarUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventAlarm" ADD CONSTRAINT "CalendarEventAlarm_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventAlarm" ADD CONSTRAINT "CalendarEventAlarm_calendar_alarm_id_fkey" FOREIGN KEY ("calendar_alarm_id") REFERENCES "CalendarAlarm"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventPartner" ADD CONSTRAINT "CalendarEventPartner_res_partner_id_fkey" FOREIGN KEY ("res_partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventPartner" ADD CONSTRAINT "CalendarEventPartner_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventTypeLink" ADD CONSTRAINT "CalendarEventTypeLink_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventTypeLink" ADD CONSTRAINT "CalendarEventTypeLink_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "CalendarEventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerCalendar" ADD CONSTRAINT "PartnerCalendar_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserCalendar" ADD CONSTRAINT "UserCalendar_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserCalendar" ADD CONSTRAINT "UserCalendar_primary_calendar_id_fkey" FOREIGN KEY ("primary_calendar_id") REFERENCES "CalendarCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsCalendar" ADD CONSTRAINT "UserSettingsCalendar_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityCalendar" ADD CONSTRAINT "MailActivityCalendar_mail_activity_id_fkey" FOREIGN KEY ("mail_activity_id") REFERENCES "MailActivity"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailActivityCalendar" ADD CONSTRAINT "MailActivityCalendar_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CalendarAlarm" ADD CONSTRAINT "CalendarAlarm_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "CalendarAttendee" ADD CONSTRAINT "CalendarAttendee_availability_check" CHECK (availability IS NULL OR availability IN ('free', 'busy'));
ALTER TABLE "CalendarCalendar" ADD CONSTRAINT "CalendarCalendar_calendar_default_privacy_check" CHECK (calendar_default_privacy IS NULL OR calendar_default_privacy IN ('public', 'private', 'confidential', 'members_only'));
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_privacy_check" CHECK (privacy IS NULL OR privacy IN ('public', 'private', 'confidential', 'members_only'));
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_show_as_check" CHECK (show_as IS NULL OR show_as IN ('free', 'busy'));
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "calendar_event__check_no_recurrent_draft" CHECK (NOT (is_draft AND recurrency));
ALTER TABLE "CalendarRecurrence" ADD CONSTRAINT "calendar_recurrence__month_day" CHECK (rrule_type != 'monthly' OR month_by != 'day' OR day >= 1 AND day <= 31 OR weekday IN ('MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU') AND byday IN ('1', '2', '3', '4', '-1'));
