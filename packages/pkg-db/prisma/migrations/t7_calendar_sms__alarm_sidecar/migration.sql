-- Slice S2, addon `calendar_sms`: alarm sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "CalendarAlarmCalendarSms" (
    "calendar_alarm_id" BIGINT NOT NULL,
    "sms_template_id" BIGINT,

    CONSTRAINT "CalendarAlarmCalendarSms_pkey" PRIMARY KEY ("calendar_alarm_id")
);


-- CreateIndex
CREATE INDEX "CalendarAlarmCalendarSms_sms_template_id_idx" ON "CalendarAlarmCalendarSms"("sms_template_id");


-- AddForeignKey
ALTER TABLE "CalendarAlarmCalendarSms" ADD CONSTRAINT "CalendarAlarmCalendarSms_calendar_alarm_id_fkey" FOREIGN KEY ("calendar_alarm_id") REFERENCES "CalendarAlarm"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CalendarAlarmCalendarSms" ADD CONSTRAINT "CalendarAlarmCalendarSms_sms_template_id_fkey" FOREIGN KEY ("sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

