-- Slice S20, addon `website_event_track_live`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventTrackWebsiteEventTrackLive" (
    "event_track_id" BIGINT NOT NULL,
    "is_youtube_replay" BOOLEAN,
    "youtube_video_url" TEXT,

    CONSTRAINT "EventTrackWebsiteEventTrackLive_pkey" PRIMARY KEY ("event_track_id")
);


-- AddForeignKey
ALTER TABLE "EventTrackWebsiteEventTrackLive" ADD CONSTRAINT "EventTrackWebsiteEventTrackLive_event_track_id_fkey" FOREIGN KEY ("event_track_id") REFERENCES "event_track"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

