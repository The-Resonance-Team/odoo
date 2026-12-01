-- Slice S1, addon `base_sparse_field`: sidecar for ir_model_fields.serialization_field_id.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "ModelFieldSerialization" (
    "field_id" BIGINT NOT NULL,
    "serialization_field_id" BIGINT NOT NULL,

    CONSTRAINT "ModelFieldSerialization_pkey" PRIMARY KEY ("field_id")
);


-- CreateIndex
CREATE INDEX "ModelFieldSerialization_serialization_field_id_idx" ON "ModelFieldSerialization"("serialization_field_id");


-- AddForeignKey
ALTER TABLE "ModelFieldSerialization" ADD CONSTRAINT "ModelFieldSerialization_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ModelFieldSerialization" ADD CONSTRAINT "ModelFieldSerialization_serialization_field_id_fkey" FOREIGN KEY ("serialization_field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

