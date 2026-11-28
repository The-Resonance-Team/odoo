-- CreateTable
CREATE TABLE "AccessRule" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN,
    "model_id" BIGINT NOT NULL,
    "role_id" BIGINT,
    "operation" TEXT NOT NULL,
    "domain" TEXT,
    "note" JSONB,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "AccessRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccessRule_model_id_idx" ON "AccessRule"("model_id");

-- CreateIndex
CREATE INDEX "AccessRule_role_id_idx" ON "AccessRule"("role_id");

-- AddForeignKey
ALTER TABLE "AccessRule" ADD CONSTRAINT "AccessRule_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "AccessRule" ADD CONSTRAINT "AccessRule_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

