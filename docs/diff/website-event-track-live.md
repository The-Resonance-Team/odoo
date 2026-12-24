# website_event_track_live

Pure `website_event_track_live` behavior lives in
`packages/addon-website-event-track-live/lib/` and is exported from
`@odoo/addon-website-event-track-live`. Recordsets, the ORM, the request, the
YouTube player, the DOM and QWeb rendering are supplied by the caller. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Ported, verified" means the unit tests assert the behavior derived from the
cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/website_event_track_live` has no `tests/` directory. Its Python is
`models/event_track.py` (41 lines), `controllers/session.py` (21 lines) and
`controllers/track_live.py` (37 lines); its JavaScript is three frontend
interactions. Views, QWeb templates, SCSS, demo data and translations are out
of scope.

## Method mapping

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `youtube_video_url` and `is_youtube_replay` fields | `models/event_track.py:12-16` | none | Out of scope: plain stored fields. Their values are inputs of the ported helpers. |
| `_compute_youtube_video_id` | `models/event_track.py:19-29` (regex `:23`, length check `:25`) | `extractYoutubeVideoId` | Ported, verified: the second regex group is kept only at 11 characters; the greedy prefix makes the last candidate win exactly like `re.match`; an invalid match leaves the field empty (`null` here, `False` in Odoo). Evidence: `tests/youtube.test.ts`. |
| `_compute_website_image_url` override | `models/event_track.py:31-36` | `selectYoutubeThumbnailTracks`, `youtubeThumbnailUrl` | Ported, verified for the selection (no website image and a video id) and the `https://img.youtube.com/vi/<id>/maxresdefault.jpg` URL. Gap: the `super()` compute for the other tracks stays with the caller. Evidence: `tests/youtube.test.ts`. |
| `_compute_is_youtube_chat_available` | `models/event_track.py:38-41` | `isYoutubeChatAvailable` | Ported, verified: a video URL, not a replay, and soon or live. Evidence: `tests/youtube.test.ts`. |
| `_event_track_page_get_values` widescreen default | `controllers/session.py:12-15` | `defaultWidescreenOption` | Ported, verified: the option is only defaulted when absent and is a YouTube URL on a replay, soon, live or done track. Gaps: the super values and the later `bool()`/`'0'` parsing in website_event_track. Evidence: `tests/track-page.test.ts`. |
| `_event_track_page_get_values` mobile chat | `controllers/session.py:16-20` | `isMobileChatDisabled` | Ported, verified: the case-sensitive `Android|iPad|iPhone` match; resolving the `User-Agent`/`user-agent` header is the caller's. Evidence: `tests/track-page.test.ts`. |
| `get_next_track_suggestion` | `controllers/track_live.py:11-23` | `NEXT_TRACK_SUGGESTION_FILTER`, `NEXT_TRACK_SUGGESTION_LIMIT`, `planNextTrackSuggestion` | Ported, verified for the `youtube_video_url != False` restriction, `limit=1` and the no-suggestion decision (`False` over RPC, `null` here). Gaps: `_fetch_track` access and website checks, the `_get_track_suggestions` heuristic and `_get_event_tracks_domain` are website_event_track's. Evidence: `tests/track-suggestion.test.ts`. |
| `_prepare_track_suggestion_values` | `controllers/track_live.py:25-36` | `prepareTrackSuggestionValues` | Ported, verified: the snake_case RPC payload read by the QWeb template. Evidence: `tests/track-suggestion.test.ts`. |
| `onPlayerStateChange` (JavaScript) | `static/src/interactions/website_event_track_live.js:34-49` | `YT_PLAYER_STATE`, `youtubePlayerStateEvent` | Ported, verified: ended, playing and paused dispatch `video-ended`, `video-playing` and `video-paused`; other states do nothing. Evidence: `tests/player.test.ts`. |
| `showSuggestion` (JavaScript) | `static/src/interactions/website_event_track_live.js:114-135` | `planSuggestionCover` | Ported, verified: nothing when an outro exists, the suggestion template with the RPC result, else the replay template with the dataset and Odoo's `wesite_image_url` spelling. Gaps: rendering and the replay listener. Evidence: `tests/track-suggestion.test.ts`. |
| `updateTimer` (JavaScript) | `static/src/interactions/website_event_track_suggestion.js:44-51` | `nextSuggestionTimer` | Ported, verified: above 1 the timer decrements and displays ` <timer>`; at 1 or below it redirects. Evidence: `tests/track-suggestion.test.ts`. |
| Player setup, replay and RPC (JavaScript) | `website_event_track_live.js:20-106`, `website_event_track_suggestion.js:14-42` | none | Out of scope: DOM, the YT iframe API, timers and redirects are browser services. |
| Views, QWeb templates, SCSS, demo data, translations | `views/*`, `static/src/xml/*`, `static/src/scss/*`, `data/*`, `i18n/*` | none | Out of scope. |

## Gaps

- The stored fields (`youtube_video_url`, `youtube_video_id`, `is_youtube_replay`,
  `is_youtube_chat_available`) and their form/list views stay with the storage
  layer.
- `_compute_website_image_url`'s `super()` compute (the website image URL or
  the default `event_track_default_<id % 2>.jpeg`) is not ported; only the
  YouTube-thumbnail branch is.
- `is_track_soon`, `is_track_live`, `is_track_done` and `is_track_upcoming`
  come from website_event_track's `_compute_track_time_data`, which is not
  ported here: they are caller inputs.
- `_get_track_suggestions` (the ranking heuristic) and
  `_get_event_tracks_domain` are website_event_track's; only the YouTube
  restriction, the limit and the payload are ported.
- `_fetch_track`'s existence, access and website checks are controller and
  storage behavior.
- The YouTube player setup, the suggestion RPC, DOM updates, the redirect and
  the replay listener are browser services.
- The mobile chat regex is Odoo's naive mirror of YouTube's behavior; it is not
  verified against YouTube.
- QWeb views, SCSS, demo data and translations are not ported.

## Unknown

- The effect of the `wesite_image_url` typo on the replay cover in Odoo: the
  template reads `current_track.website_image_url`, so the background image is
  empty. The port reproduces the payload Odoo builds, not the typo's visual
  result.
- Whether YouTube's chat embed is disabled for mobile user agents Odoo's regex
  does not match.
- The exact URL forms YouTube accepts; the port only reproduces Odoo's regex.

## Intentional differences

- Absent Char values are `null` instead of `False`, and Python truthiness is an
  explicit `Boolean()`.
- The RPC payload keeps Odoo's snake_case keys because the QWeb template reads
  them; the other helpers take and return camelCase plain values.
- `defaultWidescreenOption` returns a boolean default. Odoo assigns the result
  of `youtube_video_url and (...)`, which is `''` for an empty URL and a
  boolean otherwise; the super controller's `bool()` coercion makes the
  decisions identical.