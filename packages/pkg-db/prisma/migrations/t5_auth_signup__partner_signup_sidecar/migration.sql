-- Slice S2, addon `auth_signup`: partner signup sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "PartnerAuthSignup" (
    "partner_id" BIGINT NOT NULL,
    "signup_type" TEXT,

    CONSTRAINT "PartnerAuthSignup_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerAuthSignup" ADD CONSTRAINT "PartnerAuthSignup_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

