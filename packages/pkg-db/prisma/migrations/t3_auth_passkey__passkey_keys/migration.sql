-- Slice S1, addon `auth_passkey`: passkey credentials.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "PasskeyKey" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "user_id" BIGINT,
    "name" TEXT NOT NULL,
    "credential_identifier" TEXT NOT NULL,
    "public_key" TEXT,
    "sign_count" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PasskeyKey_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE UNIQUE INDEX "auth_passkey_key_unique_identifier" ON "PasskeyKey"("credential_identifier");


-- CreateIndex
CREATE INDEX "PasskeyKey_user_id_idx" ON "PasskeyKey"("user_id");


-- AddForeignKey
ALTER TABLE "PasskeyKey" ADD CONSTRAINT "PasskeyKey_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

