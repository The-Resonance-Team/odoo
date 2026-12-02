-- Slice S2, addon `portal`: portal entries.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "PortalEntry" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "category" TEXT,
    "description" JSONB,
    "is_config_card" BOOLEAN,
    "name" JSONB NOT NULL,
    "placeholder_count" TEXT,
    "sequence" INTEGER,
    "show_in_portal" BOOLEAN,
    "url" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "PortalEntry_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "ViewPortal" (
    "view_id" BIGINT NOT NULL,
    "customize_show" BOOLEAN,

    CONSTRAINT "ViewPortal_pkey" PRIMARY KEY ("view_id")
);


-- AddForeignKey
ALTER TABLE "ViewPortal" ADD CONSTRAINT "ViewPortal_view_id_fkey" FOREIGN KEY ("view_id") REFERENCES "View"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PortalEntry" ADD CONSTRAINT "PortalEntry_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object');
ALTER TABLE "PortalEntry" ADD CONSTRAINT "PortalEntry_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
