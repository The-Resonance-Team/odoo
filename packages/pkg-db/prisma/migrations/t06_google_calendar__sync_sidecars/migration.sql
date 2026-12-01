-- Slice S2, addon `google_calendar`: sync sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "UserSettingsGoogleCalendar" (
    "user_settings_id" BIGINT NOT NULL,
    "google_account_email" TEXT,
    "google_calendar_rtoken" TEXT,
    "google_calendar_sync_token" TEXT,
    "google_calendar_token" TEXT,
    "google_calendar_token_validity" TIMESTAMPTZ(6),
    "google_synchronization_stopped" BOOLEAN,

    CONSTRAINT "UserSettingsGoogleCalendar_pkey" PRIMARY KEY ("user_settings_id")
);


-- CreateTable
CREATE TABLE "CalendarCalendarGoogleCalendar" (
    "calendar_calendar_id" BIGINT NOT NULL,
    "is_import_pending" BOOLEAN,
    "google_id" TEXT,
    "need_sync" BOOLEAN,

    CONSTRAINT "CalendarCalendarGoogleCalendar_pkey" PRIMARY KEY ("calendar_calendar_id")
);


-- CreateTable
CREATE TABLE "CalendarEventGoogleCalendar" (
    "calendar_event_id" BIGINT NOT NULL,
    "google_id" TEXT,
    "guests_readonly" BOOLEAN,
    "last_google_calendar_sync_path" TEXT,
    "need_sync" BOOLEAN,

    CONSTRAINT "CalendarEventGoogleCalendar_pkey" PRIMARY KEY ("calendar_event_id")
);


-- CreateTable
CREATE TABLE "CalendarRecurrenceGoogleCalendar" (
    "calendar_recurrence_id" BIGINT NOT NULL,
    "google_id" TEXT,
    "last_google_calendar_sync_path" TEXT,
    "need_sync" BOOLEAN,
    "active" BOOLEAN,

    CONSTRAINT "CalendarRecurrenceGoogleCalendar_pkey" PRIMARY KEY ("calendar_recurrence_id")
);


-- CreateTable
CREATE TABLE "CalendarUserGoogleCalendar" (
    "calendar_user_id" BIGINT NOT NULL,
    "google_sync_enabled" BOOLEAN,
    "google_sync_token" TEXT,

    CONSTRAINT "CalendarUserGoogleCalendar_pkey" PRIMARY KEY ("calendar_user_id")
);


-- CreateIndex
CREATE INDEX "CalendarCalendarGoogleCalendar_google_id_idx" ON "CalendarCalendarGoogleCalendar"("google_id");


-- CreateIndex
CREATE INDEX "CalendarEventGoogleCalendar_google_id_idx" ON "CalendarEventGoogleCalendar"("google_id");


-- CreateIndex
CREATE INDEX "CalendarRecurrenceGoogleCalendar_google_id_idx" ON "CalendarRecurrenceGoogleCalendar"("google_id");


-- AddForeignKey
ALTER TABLE "UserSettingsGoogleCalendar" ADD CONSTRAINT "UserSettingsGoogleCalendar_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarCalendarGoogleCalendar" ADD CONSTRAINT "CalendarCalendarGoogleCalendar_calendar_calendar_id_fkey" FOREIGN KEY ("calendar_calendar_id") REFERENCES "CalendarCalendar"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventGoogleCalendar" ADD CONSTRAINT "CalendarEventGoogleCalendar_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarRecurrenceGoogleCalendar" ADD CONSTRAINT "CalendarRecurrenceGoogleCalendar_calendar_recurrence_id_fkey" FOREIGN KEY ("calendar_recurrence_id") REFERENCES "CalendarRecurrence"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarUserGoogleCalendar" ADD CONSTRAINT "CalendarUserGoogleCalendar_calendar_user_id_fkey" FOREIGN KEY ("calendar_user_id") REFERENCES "CalendarUser"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

