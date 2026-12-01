-- Slice S1, addon `web`: embedded action settings per user.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "UserSettingsEmbeddedAction" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_settings_id" BIGINT NOT NULL,
    "action_id" BIGINT NOT NULL,
    "res_id" INTEGER,
    "res_model" TEXT NOT NULL,
    "embedded_actions_order" TEXT,
    "embedded_actions_visibility" TEXT,
    "embedded_visibility" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "UserSettingsEmbeddedAction_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "UserSettingsEmbeddedAction_action_id_idx" ON "UserSettingsEmbeddedAction"("action_id");


-- CreateIndex
CREATE UNIQUE INDEX "res_users_settings_embedded_action_unique" ON "UserSettingsEmbeddedAction"("user_settings_id", "action_id", "res_id");


-- AddForeignKey
ALTER TABLE "UserSettingsEmbeddedAction" ADD CONSTRAINT "UserSettingsEmbeddedAction_user_settings_id_fkey" FOREIGN KEY ("user_settings_id") REFERENCES "UserSettings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserSettingsEmbeddedAction" ADD CONSTRAINT "UserSettingsEmbeddedAction_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionWindow"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

