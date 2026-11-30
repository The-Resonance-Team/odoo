-- Slice S2, addon `microsoft_calendar`: sync sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "UserSettingsMicrosoftCalendar" (
    "user_settings_id" BIGINT NOT NULL,
    "microsoft_account_email" TEXT,
    "microsoft_calendar_sync_token" TEXT,
    "microsoft_last_sync_date" TIMESTAMPTZ(6),
    "microsoft_synchronization_stopped" BOOLEAN,

    CONSTRAINT "UserSettingsMicrosoftCalendar_pkey" PRIMARY KEY ("user_settings_id")
);


-- CreateTable
CREATE TABLE "CalendarEventMicrosoftCalendar" (
    "calendar_event_id" BIGINT NOT NULL,
    "microsoft_recurrence_master_id" TEXT,
    "microsoft_id" TEXT,
    "ms_universal_event_id" TEXT,
    "need_sync_m" BOOLEAN,

    CONSTRAINT "CalendarEventMicrosoftCalendar_pkey" PRIMARY KEY ("calendar_event_id")
);


-- CreateTable
CREATE TABLE "CalendarRecurrenceMicrosoftCalendar" (
    "calendar_recurrence_id" BIGINT NOT NULL,
    "need_sync_m" BOOLEAN,
    "microsoft_id" TEXT,
    "ms_universal_event_id" TEXT,

    CONSTRAINT "CalendarRecurrenceMicrosoftCalendar_pkey" PRIMARY KEY ("calendar_recurrence_id")
);


-- CreateIndex
CREATE INDEX "CalendarEventMicrosoftCalendar_microsoft_id_idx" ON "CalendarEventMicrosoftCalendar"("microsoft_id");


-- CreateIndex
CREATE INDEX "CalendarEventMicrosoftCalendar_ms_universal_event_id_idx" ON "CalendarEventMicrosoftCalendar"("ms_universal_event_id");


-- CreateIndex
CREATE INDEX "CalendarRecurrenceMicrosoftCalendar_microsoft_id_idx" ON "CalendarRecurrenceMicrosoftCalendar"("microsoft_id");


-- CreateIndex
CREATE INDEX "CalendarRecurrenceMicrosoftCalendar_ms_universal_event_id_idx" ON "CalendarRecurrenceMicrosoftCalendar"("ms_universal_event_id");


-- AddForeignKey
ALTER TABLE "UserSettingsMicrosoftCalendar" ADD CONSTRAINT "UserSettingsMicrosoftCalendar_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarEventMicrosoftCalendar" ADD CONSTRAINT "CalendarEventMicrosoftCalendar_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarRecurrenceMicrosoftCalendar" ADD CONSTRAINT "CalendarRecurrenceMicrosoftCalendar_calendar_recurrence_id_fkey" FOREIGN KEY ("calendar_recurrence_id") REFERENCES "CalendarRecurrence"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

