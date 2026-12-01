-- Slice S1, addon `printer`: printers and the printer/report link.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "Printer" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "ip_address" TEXT,
    "type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Printer_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PrinterReport" (
    "printer_id" BIGINT NOT NULL,
    "report_id" BIGINT NOT NULL,

    CONSTRAINT "PrinterReport_pkey" PRIMARY KEY ("printer_id","report_id")
);


-- CreateIndex
CREATE INDEX "PrinterReport_report_id_printer_id_idx" ON "PrinterReport"("report_id", "printer_id");


-- AddForeignKey
ALTER TABLE "PrinterReport" ADD CONSTRAINT "PrinterReport_printer_id_fkey" FOREIGN KEY ("printer_id") REFERENCES "Printer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PrinterReport" ADD CONSTRAINT "PrinterReport_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "ActionReport"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "Printer" ADD CONSTRAINT "Printer_type_check" CHECK (type IS NULL OR type IN ('zpl', 'epos'));
