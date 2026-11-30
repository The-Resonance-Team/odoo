-- Slice S1, addon `bus`: bus message table.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "BusMessage" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "channel" TEXT,
    "message" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "BusMessage_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "BusMessage_created_at_idx" ON "BusMessage"("created_at");

