-- Slice S4, addon `snailmail_account`: invoice sending.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "PartnerSnailmailAccount" (
    "partner_id" BIGINT NOT NULL,
    "invoice_sending_method" JSONB,

    CONSTRAINT "PartnerSnailmailAccount_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerSnailmailAccount" ADD CONSTRAINT "PartnerSnailmailAccount_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
