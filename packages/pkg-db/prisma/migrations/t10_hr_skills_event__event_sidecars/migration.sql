-- Slice S17, addon `hr_skills_event`: event sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "HrResumeLineHrSkillsEvent" (
    "hr_resume_line_id" BIGINT NOT NULL,
    "event_id" BIGINT,

    CONSTRAINT "HrResumeLineHrSkillsEvent_pkey" PRIMARY KEY ("hr_resume_line_id")
);


-- CreateIndex
CREATE INDEX "HrResumeLineHrSkillsEvent_event_id_idx" ON "HrResumeLineHrSkillsEvent"("event_id");


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsEvent" ADD CONSTRAINT "HrResumeLineHrSkillsEvent_hr_resume_line_id_fkey" FOREIGN KEY ("hr_resume_line_id") REFERENCES "HrResumeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsEvent" ADD CONSTRAINT "HrResumeLineHrSkillsEvent_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

