-- Slice S1, addon `microsoft_account`: sidecar for the Microsoft calendar tokens on res_users.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "UserMicrosoftToken" (
    "user_id" BIGINT NOT NULL,
    "calendar_refresh_token" TEXT,
    "calendar_token" TEXT,
    "calendar_token_validity" TIMESTAMPTZ(6),

    CONSTRAINT "UserMicrosoftToken_pkey" PRIMARY KEY ("user_id")
);


-- AddForeignKey
ALTER TABLE "UserMicrosoftToken" ADD CONSTRAINT "UserMicrosoftToken_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

