-- Slice S18, addon `pos_event`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosOrderLinePosEvent" (
    "pos_order_line_id" BIGINT NOT NULL,
    "event_ticket_id" BIGINT,

    CONSTRAINT "PosOrderLinePosEvent_pkey" PRIMARY KEY ("pos_order_line_id")
);


-- CreateTable
CREATE TABLE "EventRegistrationPosEvent" (
    "event_registration_id" BIGINT NOT NULL,
    "pos_order_line_id" BIGINT,
    "uuid" TEXT,

    CONSTRAINT "EventRegistrationPosEvent_pkey" PRIMARY KEY ("event_registration_id")
);


-- CreateTable
CREATE TABLE "EventRegistrationAnswerPosEvent" (
    "event_registration_answer_id" BIGINT NOT NULL,
    "uuid" TEXT,

    CONSTRAINT "EventRegistrationAnswerPosEvent_pkey" PRIMARY KEY ("event_registration_answer_id")
);


-- CreateIndex
CREATE INDEX "PosOrderLinePosEvent_event_ticket_id_idx" ON "PosOrderLinePosEvent"("event_ticket_id");


-- CreateIndex
CREATE INDEX "EventRegistrationPosEvent_pos_order_line_id_idx" ON "EventRegistrationPosEvent"("pos_order_line_id");


-- AddForeignKey
ALTER TABLE "PosOrderLinePosEvent" ADD CONSTRAINT "PosOrderLinePosEvent_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderLinePosEvent" ADD CONSTRAINT "PosOrderLinePosEvent_event_ticket_id_fkey" FOREIGN KEY ("event_ticket_id") REFERENCES "EventEventTicket"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationPosEvent" ADD CONSTRAINT "EventRegistrationPosEvent_event_registration_id_fkey" FOREIGN KEY ("event_registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationPosEvent" ADD CONSTRAINT "EventRegistrationPosEvent_pos_order_line_id_fkey" FOREIGN KEY ("pos_order_line_id") REFERENCES "PosOrderLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventRegistrationAnswerPosEvent" ADD CONSTRAINT "EventRegistrationAnswerPosEvent_event_registration_answer__fkey" FOREIGN KEY ("event_registration_answer_id") REFERENCES "EventRegistrationAnswer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

