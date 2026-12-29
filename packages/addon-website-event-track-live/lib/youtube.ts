// Pure ports of the YouTube helpers of website_event_track_live.
// Source: odoo-old/addons/website_event_track_live/models/event_track.py
// (pinned 67611077d3ee)
//   _compute_youtube_video_id          :19-29 (regex :23)
//   _compute_website_image_url        :31-36
//   _compute_is_youtube_chat_available :38-41
// The ORM, the stored fields and the recordsets stay with the caller: each
// helper takes and returns plain values.

/**
 * The video-id regex (`event_track.py:23`, written for Python's re.match).
 * `.*` is greedy, so the last matching prefix of the URL wins; the id stops at
 * the first `#`, `&` or `?`.
 */
const YOUTUBE_VIDEO_ID_PATTERN =
  /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|live\/|watch\?v=|&v=)([^#&?]*).*/;

/** The length Odoo accepts for a YouTube video id (`event_track.py:25`). */
const YOUTUBE_VIDEO_ID_LENGTH = 11;

/**
 * `_compute_youtube_video_id` (`event_track.py:19-29`): the second group of
 * the URL regex, kept only when it is exactly 11 characters. Anything else is
 * empty (`null`; Odoo assigns `False` to the Char field).
 */
export function extractYoutubeVideoId(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  const match = YOUTUBE_VIDEO_ID_PATTERN.exec(url);
  const videoId = match?.[2];
  if (videoId !== undefined && videoId.length === YOUTUBE_VIDEO_ID_LENGTH) {
    return videoId;
  }
  return null;
}

/** The thumbnail URL Odoo assigns (`event_track.py:36`). */
export function youtubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
}

export interface YoutubeThumbnailTrack {
  /** `track.website_image`, an Image field: empty is falsy. */
  readonly hasWebsiteImage: boolean;
  readonly youtubeVideoId: string | null;
}

/**
 * `_compute_website_image_url` (`event_track.py:31-36`): only tracks with no
 * website image and a YouTube id get the YouTube thumbnail; the base compute
 * runs for the others and stays with the caller.
 */
export function selectYoutubeThumbnailTracks<T extends YoutubeThumbnailTrack>(
  tracks: readonly T[],
): T[] {
  return tracks.filter((track) => !track.hasWebsiteImage && Boolean(track.youtubeVideoId));
}

export interface YoutubeChatInput {
  readonly youtubeVideoUrl: string | null | undefined;
  readonly isYoutubeReplay: boolean;
  readonly isTrackSoon: boolean;
  readonly isTrackLive: boolean;
}

/**
 * `_compute_is_youtube_chat_available` (`event_track.py:38-41`): a video URL,
 * not a replay, and the track soon or live.
 */
export function isYoutubeChatAvailable(input: YoutubeChatInput): boolean {
  return (
    Boolean(input.youtubeVideoUrl) &&
    !input.isYoutubeReplay &&
    (input.isTrackSoon || input.isTrackLive)
  );
}
