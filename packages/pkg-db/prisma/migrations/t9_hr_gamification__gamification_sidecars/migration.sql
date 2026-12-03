-- Slice S7, addon `hr_gamification`: gamification sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "GamificationBadgeUserHrGamification" (
    "gamification_badge_user_id" BIGINT NOT NULL,
    "employee_id" BIGINT,

    CONSTRAINT "GamificationBadgeUserHrGamification_pkey" PRIMARY KEY ("gamification_badge_user_id")
);


-- CreateIndex
CREATE INDEX "GamificationBadgeUserHrGamification_employee_id_idx" ON "GamificationBadgeUserHrGamification"("employee_id");


-- AddForeignKey
ALTER TABLE "GamificationBadgeUserHrGamification" ADD CONSTRAINT "GamificationBadgeUserHrGamification_gamification_badge_use_fkey" FOREIGN KEY ("gamification_badge_user_id") REFERENCES "GamificationBadgeUser"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "GamificationBadgeUserHrGamification" ADD CONSTRAINT "GamificationBadgeUserHrGamification_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

