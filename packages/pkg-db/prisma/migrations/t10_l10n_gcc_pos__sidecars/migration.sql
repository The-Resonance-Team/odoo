-- Slice S24, addon `l10n_gcc_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PosConfigL10nGccPos" (
    "pos_config_id" BIGINT NOT NULL,
    "l10n_gcc_dual_language_receipt" BOOLEAN,

    CONSTRAINT "PosConfigL10nGccPos_pkey" PRIMARY KEY ("pos_config_id")
);


-- AddForeignKey
ALTER TABLE "PosConfigL10nGccPos" ADD CONSTRAINT "PosConfigL10nGccPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

