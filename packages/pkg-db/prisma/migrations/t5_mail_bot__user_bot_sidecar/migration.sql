-- Slice S2, addon `mail_bot`: user bot sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "UserMailBot" (
    "user_id" BIGINT NOT NULL,
    "odoobot_failed" BOOLEAN,
    "odoobot_state" TEXT,

    CONSTRAINT "UserMailBot_pkey" PRIMARY KEY ("user_id")
);


-- AddForeignKey
ALTER TABLE "UserMailBot" ADD CONSTRAINT "UserMailBot_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "UserMailBot" ADD CONSTRAINT "UserMailBot_odoobot_state_check" CHECK (odoobot_state IS NULL OR odoobot_state IN ('not_initialized', 'onboarding_emoji', 'onboarding_attachement', 'onboarding_command', 'onboarding_ping', 'onboarding_canned', 'idle', 'disabled'));
