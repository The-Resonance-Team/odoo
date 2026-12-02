-- Slice S1, addon `auth_totp`: trusted-device keys and the TOTP counter sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "TotpDevice" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "scope" TEXT,
    "expiration_date" TIMESTAMPTZ(6),
    "index" VARCHAR(8) NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),

    CONSTRAINT "TotpDevice_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "UserTotpState" (
    "user_id" BIGINT NOT NULL,
    "totp_last_counter" INTEGER,

    CONSTRAINT "UserTotpState_pkey" PRIMARY KEY ("user_id")
);


-- CreateIndex
CREATE INDEX "TotpDevice_user_id_index_idx" ON "TotpDevice"("user_id", "index");


-- AddForeignKey
ALTER TABLE "TotpDevice" ADD CONSTRAINT "TotpDevice_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserTotpState" ADD CONSTRAINT "UserTotpState_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "TotpDevice" ADD CONSTRAINT "TotpDevice_index_length_check" CHECK (char_length("index") = 8);
