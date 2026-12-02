-- Slice S1, addon `web_tour`: tours, steps, consumed users and the tour_enabled sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "Tour" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "url" TEXT,
    "rainbow_man_message" JSONB,
    "active" BOOLEAN,
    "custom" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Tour_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "TourStep" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "tour_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "trigger" TEXT NOT NULL,
    "content" TEXT,
    "tooltip_position" TEXT,
    "run" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "TourStep_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "TourConsumedUser" (
    "tour_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "TourConsumedUser_pkey" PRIMARY KEY ("tour_id","user_id")
);


-- CreateTable
CREATE TABLE "UserTourSetting" (
    "user_id" BIGINT NOT NULL,
    "tour_enabled" BOOLEAN,

    CONSTRAINT "UserTourSetting_pkey" PRIMARY KEY ("user_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "web_tour_tour_uniq_name" ON "Tour"("name");


-- CreateIndex
CREATE INDEX "TourStep_tour_id_idx" ON "TourStep"("tour_id");


-- CreateIndex
CREATE INDEX "TourConsumedUser_user_id_tour_id_idx" ON "TourConsumedUser"("user_id", "tour_id");


-- AddForeignKey
ALTER TABLE "TourStep" ADD CONSTRAINT "TourStep_tour_id_fkey" FOREIGN KEY ("tour_id") REFERENCES "Tour"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TourConsumedUser" ADD CONSTRAINT "TourConsumedUser_tour_id_fkey" FOREIGN KEY ("tour_id") REFERENCES "Tour"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "TourConsumedUser" ADD CONSTRAINT "TourConsumedUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UserTourSetting" ADD CONSTRAINT "UserTourSetting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "TourStep" ADD CONSTRAINT "TourStep_tooltip_position_check" CHECK (tooltip_position IS NULL OR tooltip_position IN ('bottom', 'top', 'right', 'left'));
ALTER TABLE "Tour" ADD CONSTRAINT "Tour_rainbow_man_message_object_check" CHECK (rainbow_man_message IS NULL OR jsonb_typeof(rainbow_man_message) = 'object');
