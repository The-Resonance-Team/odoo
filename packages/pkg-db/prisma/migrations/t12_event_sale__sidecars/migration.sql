-- Slice S20, addon `event_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventRegistrationEventSale" (
    "event_registration_id" BIGINT NOT NULL,
    "sale_order_id" BIGINT,
    "sale_order_line_id" BIGINT,

    CONSTRAINT "EventRegistrationEventSale_pkey" PRIMARY KEY ("event_registration_id")
);


-- CreateTable
CREATE TABLE "SaleOrderLineEventSale" (
    "sale_order_line_id" BIGINT NOT NULL,
    "event_id" BIGINT,
    "event_slot_id" BIGINT,
    "event_ticket_id" BIGINT,

    CONSTRAINT "SaleOrderLineEventSale_pkey" PRIMARY KEY ("sale_order_line_id")
);


-- CreateIndex
CREATE INDEX "EventRegistrationEventSale_sale_order_id_idx" ON "EventRegistrationEventSale"("sale_order_id");


-- CreateIndex
CREATE INDEX "EventRegistrationEventSale_sale_order_line_id_idx" ON "EventRegistrationEventSale"("sale_order_line_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineEventSale_event_id_idx" ON "SaleOrderLineEventSale"("event_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineEventSale_event_slot_id_idx" ON "SaleOrderLineEventSale"("event_slot_id");


-- CreateIndex
CREATE INDEX "SaleOrderLineEventSale_event_ticket_id_idx" ON "SaleOrderLineEventSale"("event_ticket_id");


-- AddForeignKey
ALTER TABLE "EventRegistrationEventSale" ADD CONSTRAINT "EventRegistrationEventSale_event_registration_id_fkey" FOREIGN KEY ("event_registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationEventSale" ADD CONSTRAINT "EventRegistrationEventSale_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationEventSale" ADD CONSTRAINT "EventRegistrationEventSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventSale" ADD CONSTRAINT "SaleOrderLineEventSale_sale_order_line_id_fkey" FOREIGN KEY ("sale_order_line_id") REFERENCES "sale_order_line"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventSale" ADD CONSTRAINT "SaleOrderLineEventSale_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventSale" ADD CONSTRAINT "SaleOrderLineEventSale_event_slot_id_fkey" FOREIGN KEY ("event_slot_id") REFERENCES "EventSlot"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SaleOrderLineEventSale" ADD CONSTRAINT "SaleOrderLineEventSale_event_ticket_id_fkey" FOREIGN KEY ("event_ticket_id") REFERENCES "EventEventTicket"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

