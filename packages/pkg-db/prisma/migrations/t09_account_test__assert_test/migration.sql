-- Slice S4, addon `account_test`: assert test.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountingAssertTest" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code_exec" TEXT NOT NULL,
    "desc" JSONB,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountingAssertTest_pkey" PRIMARY KEY ("id")
);


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountingAssertTest" ADD CONSTRAINT "AccountingAssertTest_desc_object_check" CHECK ("desc" IS NULL OR jsonb_typeof("desc") = 'object');
ALTER TABLE "AccountingAssertTest" ADD CONSTRAINT "AccountingAssertTest_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
