-- Slice S2, addon `privacy_lookup`: privacy log.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "PrivacyLog" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "additional_note" TEXT,
    "anonymized_email" TEXT NOT NULL,
    "anonymized_name" TEXT NOT NULL,
    "date" TIMESTAMPTZ(6) NOT NULL,
    "execution_details" TEXT,
    "records_description" TEXT,
    "user_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PrivacyLog_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "PrivacyLog_user_id_idx" ON "PrivacyLog"("user_id");


-- AddForeignKey
ALTER TABLE "PrivacyLog" ADD CONSTRAINT "PrivacyLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

