-- CreateTable
CREATE TABLE "ModelMetadata" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "technical_name" TEXT NOT NULL,
    "order" TEXT NOT NULL,
    "state" TEXT,
    "fold_name" TEXT,
    "info" TEXT,
    "explanation" TEXT,
    "is_abstract" BOOLEAN,
    "is_transient" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ModelMetadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelFieldMetadata" (
    "id" BIGSERIAL NOT NULL,
    "model_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "technical_model_name" TEXT NOT NULL,
    "relation_name" TEXT,
    "relation_field_name" TEXT,
    "relation_model_field_name" TEXT,
    "relation_field_id" BIGINT,
    "related_field_id" BIGINT,
    "field_description" JSONB NOT NULL,
    "help" JSONB,
    "field_type" TEXT NOT NULL,
    "copied" BOOLEAN,
    "related" TEXT,
    "required" BOOLEAN,
    "readonly" BOOLEAN,
    "index" TEXT,
    "translate" TEXT,
    "company_dependent" BOOLEAN,
    "size" INTEGER,
    "state" TEXT NOT NULL,
    "on_delete" TEXT,
    "domain" TEXT,
    "group_expand" BOOLEAN,
    "selectable" BOOLEAN,
    "relation_table" TEXT,
    "column1" TEXT,
    "column2" TEXT,
    "compute" TEXT,
    "depends" TEXT,
    "stored" BOOLEAN,
    "currency_field" TEXT,
    "sanitize" BOOLEAN,
    "sanitize_overridable" BOOLEAN,
    "sanitize_tags" BOOLEAN,
    "sanitize_attributes" BOOLEAN,
    "sanitize_style" BOOLEAN,
    "sanitize_form" BOOLEAN,
    "strip_style" BOOLEAN,
    "strip_classes" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ModelFieldMetadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelFieldSelection" (
    "id" BIGSERIAL NOT NULL,
    "field_id" BIGINT NOT NULL,
    "value" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ModelFieldSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelInheritance" (
    "id" BIGSERIAL NOT NULL,
    "model_id" BIGINT NOT NULL,
    "parent_id" BIGINT NOT NULL,
    "parent_field_id" BIGINT,

    CONSTRAINT "ModelInheritance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelFieldRole" (
    "field_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,

    CONSTRAINT "ModelFieldRole_pkey" PRIMARY KEY ("field_id","role_id")
);

-- CreateTable
CREATE TABLE "ExternalIdentifier" (
    "id" BIGSERIAL NOT NULL,
    "module" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "record_id" BIGINT,
    "no_update" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ExternalIdentifier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigurationParameter" (
    "id" BIGSERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ConfigurationParameter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModelMetadata_technical_name_key" ON "ModelMetadata"("technical_name");

-- CreateIndex
CREATE INDEX "ModelMetadata_state_idx" ON "ModelMetadata"("state");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_model_id_idx" ON "ModelFieldMetadata"("model_id");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_technical_model_name_idx" ON "ModelFieldMetadata"("technical_model_name");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_name_idx" ON "ModelFieldMetadata"("name");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_state_idx" ON "ModelFieldMetadata"("state");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_relation_field_id_idx" ON "ModelFieldMetadata"("relation_field_id");

-- CreateIndex
CREATE INDEX "ModelFieldMetadata_related_field_id_idx" ON "ModelFieldMetadata"("related_field_id");

-- CreateIndex
CREATE UNIQUE INDEX "ModelFieldMetadata_technical_model_name_name_key" ON "ModelFieldMetadata"("technical_model_name", "name");

-- CreateIndex
CREATE INDEX "ModelFieldSelection_field_id_idx" ON "ModelFieldSelection"("field_id");

-- CreateIndex
CREATE UNIQUE INDEX "ModelFieldSelection_field_id_value_key" ON "ModelFieldSelection"("field_id", "value");

-- CreateIndex
CREATE INDEX "ModelInheritance_parent_id_idx" ON "ModelInheritance"("parent_id");

-- CreateIndex
CREATE INDEX "ModelInheritance_parent_field_id_idx" ON "ModelInheritance"("parent_field_id");

-- CreateIndex
CREATE UNIQUE INDEX "ModelInheritance_model_id_parent_id_key" ON "ModelInheritance"("model_id", "parent_id");

-- CreateIndex
CREATE INDEX "ModelFieldRole_role_id_field_id_idx" ON "ModelFieldRole"("role_id", "field_id");

-- CreateIndex
CREATE INDEX "ExternalIdentifier_model_name_record_id_idx" ON "ExternalIdentifier"("model_name", "record_id");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalIdentifier_module_name_key" ON "ExternalIdentifier"("module", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ConfigurationParameter_key_key" ON "ConfigurationParameter"("key");

-- AddForeignKey
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_relation_field_id_fkey" FOREIGN KEY ("relation_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_related_field_id_fkey" FOREIGN KEY ("related_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelFieldSelection" ADD CONSTRAINT "ModelFieldSelection_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelInheritance" ADD CONSTRAINT "ModelInheritance_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelInheritance" ADD CONSTRAINT "ModelInheritance_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelInheritance" ADD CONSTRAINT "ModelInheritance_parent_field_id_fkey" FOREIGN KEY ("parent_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelFieldRole" ADD CONSTRAINT "ModelFieldRole_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ModelFieldRole" ADD CONSTRAINT "ModelFieldRole_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- PostgreSQL-only source checks; Prisma drift checks cannot verify expressions.
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_size_check"
CHECK ("size" >= 0);
ALTER TABLE "ModelFieldMetadata" ADD CONSTRAINT "ModelFieldMetadata_manual_name_check"
CHECK ("state" <> 'manual' OR "name" LIKE 'x\_%' ESCAPE '\');
ALTER TABLE "ExternalIdentifier" ADD CONSTRAINT "ExternalIdentifier_no_spaces_check"
CHECK ("name" NOT LIKE '% %');

