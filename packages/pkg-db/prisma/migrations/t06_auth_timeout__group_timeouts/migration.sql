-- Slice S2, addon `auth_timeout`: group timeouts.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "RoleAuthTimeout" (
    "role_id" BIGINT NOT NULL,
    "lock_timeout" INTEGER,
    "lock_timeout_inactivity" INTEGER,
    "lock_timeout_inactivity_mfa" BOOLEAN,
    "lock_timeout_mfa" BOOLEAN,

    CONSTRAINT "RoleAuthTimeout_pkey" PRIMARY KEY ("role_id")
);


-- AddForeignKey
ALTER TABLE "RoleAuthTimeout" ADD CONSTRAINT "RoleAuthTimeout_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

