-- Slice S1, addon `populate`: blueprints, sessions, jobs and generated-record rows.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "PopulateBlueprint" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "inherit_id" BIGINT,
    "name" TEXT NOT NULL,
    "definition_xml" TEXT,
    "definition_json" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PopulateBlueprint_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PopulateSession" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "blueprint_id" BIGINT NOT NULL,
    "seed" INTEGER,
    "worker_count" INTEGER,
    "scaling_factor" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PopulateSession_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PopulateJob" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "parent_id" BIGINT,
    "blueprint_id" BIGINT NOT NULL,
    "session_id" BIGINT NOT NULL,
    "seed" INTEGER,
    "record_count" INTEGER,
    "parent_path" TEXT,
    "ref" TEXT,
    "domain" TEXT,
    "model_name" TEXT NOT NULL,
    "method_name" TEXT,
    "operation" TEXT NOT NULL,
    "context" JSONB,
    "instructions" JSONB,
    "is_done" BOOLEAN,
    "parallel" BOOLEAN,
    "batched" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PopulateJob_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PopulateModelData" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "job_id" BIGINT NOT NULL,
    "res_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PopulateModelData_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "PopulateBlueprint_inherit_id_idx" ON "PopulateBlueprint"("inherit_id");


-- CreateIndex
CREATE INDEX "PopulateSession_blueprint_id_idx" ON "PopulateSession"("blueprint_id");


-- CreateIndex
CREATE INDEX "PopulateJob_parent_id_idx" ON "PopulateJob"("parent_id");


-- CreateIndex
CREATE INDEX "PopulateJob_blueprint_id_idx" ON "PopulateJob"("blueprint_id");


-- CreateIndex
CREATE INDEX "PopulateJob_session_id_idx" ON "PopulateJob"("session_id");


-- CreateIndex
CREATE INDEX "PopulateJob_parent_path_idx" ON "PopulateJob"("parent_path");


-- CreateIndex
CREATE INDEX "populate_job_records_idx" ON "PopulateJob"("model_name", "ref", "session_id", "blueprint_id");


-- CreateIndex
CREATE UNIQUE INDEX "populate_job_unique_ref_per_session" ON "PopulateJob"("ref", "session_id") WHERE (parent_id IS NULL AND operation = 'create');


-- CreateIndex
CREATE UNIQUE INDEX "populate_model_data_job_records_idx" ON "PopulateModelData"("job_id", "res_id");


-- AddForeignKey
ALTER TABLE "PopulateBlueprint" ADD CONSTRAINT "PopulateBlueprint_inherit_id_fkey" FOREIGN KEY ("inherit_id") REFERENCES "PopulateBlueprint"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PopulateSession" ADD CONSTRAINT "PopulateSession_blueprint_id_fkey" FOREIGN KEY ("blueprint_id") REFERENCES "PopulateBlueprint"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PopulateJob" ADD CONSTRAINT "PopulateJob_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "PopulateJob"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PopulateJob" ADD CONSTRAINT "PopulateJob_blueprint_id_fkey" FOREIGN KEY ("blueprint_id") REFERENCES "PopulateBlueprint"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PopulateJob" ADD CONSTRAINT "PopulateJob_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "PopulateSession"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PopulateModelData" ADD CONSTRAINT "PopulateModelData_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "PopulateJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PopulateJob" ADD CONSTRAINT "PopulateJob_operation_check" CHECK (operation IS NULL OR operation IN ('create', 'write', 'function'));
ALTER TABLE "PopulateBlueprint" ADD CONSTRAINT "populate_blueprint_has_definition" CHECK (definition_xml IS NOT NULL OR definition_json IS NOT NULL);
ALTER TABLE "PopulateJob" ADD CONSTRAINT "populate_job_record_count_invariant" CHECK (record_count > 0 OR (operation IN ('write', 'function') AND record_count = 0));
ALTER TABLE "PopulateJob" ADD CONSTRAINT "populate_job_create_job_without_domain" CHECK (operation <> 'create' OR domain IS NULL OR domain = '');
