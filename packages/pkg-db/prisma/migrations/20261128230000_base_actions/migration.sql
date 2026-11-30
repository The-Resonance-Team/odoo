-- CreateTable
CREATE TABLE "Action" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT,
    "binding_type" TEXT NOT NULL,
    "binding_view_types" TEXT,
    "help" JSONB,
    "explanation" TEXT,
    "binding_model_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "Action_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionWindow" (
    "action_id" BIGINT NOT NULL,
    "domain" TEXT,
    "context" TEXT NOT NULL,
    "record_id" INTEGER,
    "model_name" TEXT NOT NULL,
    "target" TEXT,
    "view_mode" TEXT NOT NULL,
    "mobile_view_mode" TEXT,
    "usage" TEXT,
    "limit" INTEGER,
    "filter" BOOLEAN,
    "cache" BOOLEAN,

    CONSTRAINT "ActionWindow_pkey" PRIMARY KEY ("action_id")
);

-- CreateTable
CREATE TABLE "ActionWindowView" (
    "id" BIGSERIAL NOT NULL,
    "action_id" BIGINT NOT NULL,
    "view_mode" TEXT NOT NULL,
    "sequence" INTEGER,
    "multi" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ActionWindowView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionWindowRole" (
    "action_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,

    CONSTRAINT "ActionWindowRole_pkey" PRIMARY KEY ("action_id","role_id")
);

-- CreateTable
CREATE TABLE "ActionUrl" (
    "action_id" BIGINT NOT NULL,
    "url" TEXT NOT NULL,
    "target" TEXT NOT NULL,

    CONSTRAINT "ActionUrl_pkey" PRIMARY KEY ("action_id")
);

-- CreateTable
CREATE TABLE "ActionClient" (
    "action_id" BIGINT NOT NULL,
    "tag" TEXT NOT NULL,
    "target" TEXT,
    "model_name" TEXT,
    "context" TEXT NOT NULL,
    "params_store" TEXT,

    CONSTRAINT "ActionClient_pkey" PRIMARY KEY ("action_id")
);

-- CreateTable
CREATE TABLE "ActionServer" (
    "action_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "model_id" BIGINT NOT NULL,
    "parent_id" BIGINT,
    "crud_model_id" BIGINT,
    "link_field_id" BIGINT,
    "update_field_id" BIGINT,
    "update_related_model_id" BIGINT,
    "sequence_id" BIGINT,
    "selection_value_id" BIGINT,
    "automated_name" TEXT,
    "usage" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "update_property" TEXT,
    "update_path" TEXT,
    "update_m2m_operation" TEXT,
    "update_boolean_value" TEXT,
    "evaluation_type" TEXT,
    "resource_ref" TEXT,
    "property_selection" TEXT,
    "webhook_url" TEXT,
    "code" TEXT,
    "value" TEXT,
    "html_value" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ActionServer_pkey" PRIMARY KEY ("action_id")
);

-- CreateTable
CREATE TABLE "ActionServerRole" (
    "action_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,

    CONSTRAINT "ActionServerRole_pkey" PRIMARY KEY ("action_id","role_id")
);

-- CreateTable
CREATE TABLE "ActionServerWebhookField" (
    "action_id" BIGINT NOT NULL,
    "field_id" BIGINT NOT NULL,

    CONSTRAINT "ActionServerWebhookField_pkey" PRIMARY KEY ("action_id","field_id")
);

-- CreateTable
CREATE TABLE "ActionServerHistory" (
    "id" BIGSERIAL NOT NULL,
    "action_id" BIGINT NOT NULL,
    "code" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ActionServerHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionReport" (
    "action_id" BIGINT NOT NULL,
    "model_name" TEXT NOT NULL,
    "report_type" TEXT NOT NULL,
    "report_name" TEXT NOT NULL,
    "paperformat_id" BIGINT,
    "print_report_name" JSONB,
    "multi" BOOLEAN,
    "save_as_attachment" BOOLEAN,
    "attachment_use" BOOLEAN,
    "attachment" TEXT,
    "domain" TEXT,

    CONSTRAINT "ActionReport_pkey" PRIMARY KEY ("action_id")
);

-- CreateTable
CREATE TABLE "ActionReportRole" (
    "action_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,

    CONSTRAINT "ActionReportRole_pkey" PRIMARY KEY ("action_id","role_id")
);

-- CreateTable
CREATE TABLE "ActionTodo" (
    "id" BIGSERIAL NOT NULL,
    "action_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "state" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "ActionTodo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Action_path_key" ON "Action"("path");

-- CreateIndex
CREATE INDEX "Action_binding_model_id_idx" ON "Action"("binding_model_id");

-- CreateIndex
CREATE INDEX "ActionWindow_model_name_idx" ON "ActionWindow"("model_name");

-- CreateIndex
CREATE INDEX "ActionWindowView_action_id_idx" ON "ActionWindowView"("action_id");

-- CreateIndex
CREATE UNIQUE INDEX "ActionWindowView_action_id_view_mode_key" ON "ActionWindowView"("action_id", "view_mode");

-- CreateIndex
CREATE INDEX "ActionWindowRole_role_id_action_id_idx" ON "ActionWindowRole"("role_id", "action_id");

-- CreateIndex
CREATE INDEX "ActionServer_model_id_idx" ON "ActionServer"("model_id");

-- CreateIndex
CREATE INDEX "ActionServer_parent_id_idx" ON "ActionServer"("parent_id");

-- CreateIndex
CREATE INDEX "ActionServer_crud_model_id_idx" ON "ActionServer"("crud_model_id");

-- CreateIndex
CREATE INDEX "ActionServer_link_field_id_idx" ON "ActionServer"("link_field_id");

-- CreateIndex
CREATE INDEX "ActionServer_update_field_id_idx" ON "ActionServer"("update_field_id");

-- CreateIndex
CREATE INDEX "ActionServer_update_related_model_id_idx" ON "ActionServer"("update_related_model_id");

-- CreateIndex
CREATE INDEX "ActionServer_sequence_id_idx" ON "ActionServer"("sequence_id");

-- CreateIndex
CREATE INDEX "ActionServer_selection_value_id_idx" ON "ActionServer"("selection_value_id");

-- CreateIndex
CREATE INDEX "ActionServerRole_role_id_action_id_idx" ON "ActionServerRole"("role_id", "action_id");

-- CreateIndex
CREATE INDEX "ActionServerWebhookField_field_id_action_id_idx" ON "ActionServerWebhookField"("field_id", "action_id");

-- CreateIndex
CREATE INDEX "ActionServerHistory_action_id_idx" ON "ActionServerHistory"("action_id");

-- CreateIndex
CREATE INDEX "ActionReport_paperformat_id_idx" ON "ActionReport"("paperformat_id");

-- CreateIndex
CREATE INDEX "ActionReportRole_role_id_action_id_idx" ON "ActionReportRole"("role_id", "action_id");

-- CreateIndex
CREATE INDEX "ActionTodo_action_id_idx" ON "ActionTodo"("action_id");

-- AddForeignKey
ALTER TABLE "Action" ADD CONSTRAINT "Action_binding_model_id_fkey" FOREIGN KEY ("binding_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionWindow" ADD CONSTRAINT "ActionWindow_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionWindowView" ADD CONSTRAINT "ActionWindowView_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionWindow"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionWindowRole" ADD CONSTRAINT "ActionWindowRole_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionWindow"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionWindowRole" ADD CONSTRAINT "ActionWindowRole_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionUrl" ADD CONSTRAINT "ActionUrl_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionClient" ADD CONSTRAINT "ActionClient_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_crud_model_id_fkey" FOREIGN KEY ("crud_model_id") REFERENCES "ModelMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_link_field_id_fkey" FOREIGN KEY ("link_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_update_field_id_fkey" FOREIGN KEY ("update_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_update_related_model_id_fkey" FOREIGN KEY ("update_related_model_id") REFERENCES "ModelMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServer" ADD CONSTRAINT "ActionServer_selection_value_id_fkey" FOREIGN KEY ("selection_value_id") REFERENCES "ModelFieldSelection"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServerRole" ADD CONSTRAINT "ActionServerRole_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServerRole" ADD CONSTRAINT "ActionServerRole_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServerWebhookField" ADD CONSTRAINT "ActionServerWebhookField_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServerWebhookField" ADD CONSTRAINT "ActionServerWebhookField_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionServerHistory" ADD CONSTRAINT "ActionServerHistory_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionReport" ADD CONSTRAINT "ActionReport_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionReportRole" ADD CONSTRAINT "ActionReportRole_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionReport"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionReportRole" ADD CONSTRAINT "ActionReportRole_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ActionTodo" ADD CONSTRAINT "ActionTodo_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "Action"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

