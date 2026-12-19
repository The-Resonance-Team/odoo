# Website slides

## Scope

Odoo 20 `website_slides` ("eLearning", depends on `website`, `slides`,
`survey`, `digest`, `mail`, `utm`, `gamification`, `rating` and `portal`)
turns the base `slides` addon into a website: courses and lessons, attendees,
quizzes, embeds and karma. Its `models/` folder has 21 files and 3498 lines
(`slide_channel.py` 1178, `slide_slide.py` 1387, `slide_channel_partner.py`
281, the rest smaller), plus a `wizard/` invitation wizard, controllers,
views, data and frontend JS.

The behavior lives in `packages/addon-website-slides` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 3, above `addon-slides` (tier 2) and as a
peer of `addon-survey` and `addon-digest`; `addon-hr-skills-slides` (tier 4)
is above it. `package.json` declares no dependencies: every ported function is
pure and imports only its own modules.

The storage already exists in `packages/pkg-db/prisma/models/website_slides/`
(`website_slides.prisma`, `sidecars.prisma`) with the `slide_channel`,
`slide_slide`, `slide_channel_partner`, `slide_slide_partner`, `slide_question`
and `slide_embed` tables. Storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_slides/` unless stated otherwise). "Ported"
means the pure body is in `addon-website-slides` and unit-tested against plain
values; it does not mean the ORM wiring, the searches, the database, the
translations or the views are ported. There is no differential run against a
running Odoo in this slice.

## Method mapping

### `slide.channel` (`slide_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_cover_properties` | `42-57` | none | **Out of scope**: website cover-properties mixin and styling values. |
| `_default_access_token`, `_init_access_token` | `59-60`, `478-484` | none | **Out of scope**: random UUID and SQL initialization of stored tokens. |
| `_get_default_enroll_msg` | `62-63` | none | **Out of scope**: translated default message. |
| `_check_enroll` | `208-211` | `checkChannelEnroll` | **Ported**: `visibility != 'members' OR enroll = 'invite'` with SQL three-valued logic (a NULL enroll passes). Evidence: no Odoo unit test; cases derive from the SQL. |
| `_compute_enroll` | `213-215` | `enrollForVisibility` | **Ported**: members-only visibility forces `invite`, other visibilities keep the stored value (`readonly=False` compute). |
| `_compute_is_visible` | `217-226` | `isChannelVisible` | **Ported**: public, member, or connected for a signed-in user. |
| `_search_is_visible` | `228-235` | `channelVisibilityDomain` | **Ported** for the `in` domain; Odoo's `NotImplemented` is `null`. The search itself is the caller's. Evidence: `tests/test_attendee.py` visibility searches. |
| `_compute_partners`, `_search_partner_ids` | `237-257` | none | **Out of scope**: `_read_group` over memberships and relation search. |
| `_compute_slide_last_update` | `259-261` | none | **Out of scope**: stored date from context today. |
| `_compute_members_counts` | `262-278` | `membersCounts` | **Ported**: engaged is joined plus ongoing, completed apart, all includes invited. Evidence: `tests/test_statistics.py` `test_channel_statistics` members assertions. |
| `_compute_has_requested_access` | `280-289` | none | **Out of scope**: activity search per user. |
| `_compute_membership_values` | `291-307` | `membershipFlags` | **Ported**: joined/ongoing/completed are members, invited is not, public user is neither. |
| `_search_is_member`, `_search_is_member_invited`, `_search_is_member_channel_ids` | `309-324` | `memberSearchDomain` | **Ported** for the `id in channel_ids` domain; the membership `_read_group` is the caller's. |
| `_compute_category_and_slide_ids` | `326-331` | `partitionChannelSlides` | **Ported**. |
| `_compute_slides_statistics` | `333-354` | `channelSlidesStatistics` | **Ported**: active, published, non-category slides; votes likes minus dislikes; per-category counters feed `total_slides`. Evidence: `tests/test_statistics.py` `test_channel_statistics`. |
| `_compute_rating_stats` | `356-359` | none | **Out of scope**: rating mixin storage. |
| `_compute_allow_comment` | `361-367` | `channelAllowsComment` | **Ported**: every type except documentation allows comments. |
| `_compute_user_statistics` | `369-379` | `channelUserStatistics` | **Ported**: completed is 100%, else Python-rounded percentage over `total_slides or 1`. Evidence: `tests/test_statistics.py` `test_channel_user_statistics` (50 and 33 percent cases). |
| `_compute_can_upload` | `381-390` | `canUploadChannel` | **Ported**: responsible, upload-group intersection, else manager group. |
| `_compute_can_publish` | `392-404` | `canPublishChannel` | **Ported**: needs upload, then responsible or manager. |
| `_get_can_publish_error_message` | `406-408` | none | **Out of scope**: translated message. |
| `_compute_partner_has_new_content` | `411-427` | `partnerHasNewContent` | **Ported**: any slide published in the last seven days and not completed. The searches are the caller's. Evidence: `tests/test_statistics.py` `test_channel_new_content`. |
| `_compute_website_default_background_image_url` | `429-432` | `channelBackgroundImageUrl` | **Ported**: `website_slides/static/src/img/channel-<type>-default.jpg`. |
| `_compute_website_url` | `434-439` | `channelWebsiteUrl` | **Ported**: `/slides/<slug>` only for a saved record; the slug helpers are in `lib/slug.ts`. |
| `_compute_website_absolute_url` | `441-443` | none | **Out of scope**: website base URL mixin. |
| `_compute_action_rights` | `446-462` | `channelActionRights` | **Ported**: publisher all, non-member none, member by karma per action. |
| `_compute_prerequisite_user_has_completed` | `464-476` | `prerequisiteUserHasCompleted` | **Ported**: all prerequisites completed by the partner. |
| `_populate_description_short` | `486-507` | `populateDescriptionShort`, `isHtmlEmpty` | **Ported**: per-language fill when the short description is empty and the stored values agree; a one-language result is a string. `is_html_empty` is `odoo/tools/mail.py:532-545`. |
| `create` | `509-526` | `populateDescriptionShort` only | **Gap**: the ORM create, the automatic membership of the creator, the responsible member and the enroll-group members are not ported. |
| `copy_data` | `528-534` | `copyChannelData` | **Ported** for the enroll decision (members-only copy forces invite unless provided); the copy itself is the ORM's. |
| `write`, `unlink` | `536-565` | none | **Out of scope**: ORM writes and unlink ordering. |
| `action_archive`, `action_unarchive` | `567-595` | none | **Out of scope**: ORM writes; the ordering decision is documented in the source but not ported as a value. |
| `message_post` | `597-624` | none | **Out of scope**: mail thread, review uniqueness and karma. |
| `_get_customer_portal_message_types`, `_mail_get_partner_fields`, `_mail_get_operation_for_mail_message_operation` | `626-644` | none | **Out of scope**: mail and access rules. |
| `action_redirect_to_members` and the engaged/completed/invited wrappers | `646-682` | `channelMembersAction` | **Ported** for the domain, `sample`, the search-default context and the no-content help. **Gap**: the action xmlid lookup. Evidence: no Odoo unit test. |
| `action_channel_enroll`, `action_channel_invite` | `684-690` | `channelInviteWizardAction` | **Ported** for the wizard action; **Gap**: the mail template xmlid lookup. |
| `_action_channel_open_invite_wizard` | `692-719` | `channelInviteWizardAction` | **Ported**: the merged context, the single-channel default, the template flags and the English action name. |
| `_action_add_members` | `721-785` | none | **Out of scope**: ORM creates/writes, unarchive, completion recompute and chatter subscription. |
| `_filter_add_members` | `787-794` | `canAddMembers` | **Ported**: open courses accept, controlled ones need write access. The access check itself is the caller's. |
| `_add_groups_members` | `796-798` | none | **Out of scope**: group membership search. |
| `_get_earned_karma` | `800-841` | `planEarnedKarma` | **Ported**: completed quiz memberships earn the reward of their attempts (capped at the fourth), completed channel memberships earn the finishing karma. The searches and the partner grouping are the caller's. Evidence: `tests/test_gamification_karma.py`. |
| `_remove_membership` | `843-860` | none | **Out of scope**: unsubscribe and archive. |
| `_send_share_email` | `862-881` | none | **Out of scope**: mail templates. |
| `action_view_slides`, `action_view_ratings` | `883-896` | none | **Out of scope**: action xmlids and domains. |
| `action_request_access` | `898-912` | `requestAccessDecision` | **Ported**: the four errors and the done flags; creating the activity is the caller's. |
| `action_grant_access`, `action_refuse_access` | `914-935` | none | **Out of scope**: activity feedback. |
| `_rating_domain` | `937-939` | none | **Out of scope**: rating mixin. |
| `_action_request_access` | `941-956` | none | **Out of scope**: activity scheduling. |
| `_get_access_action` | `958-973` | none | **Gap**: the website redirect decision is not ported. |
| `_get_categorized_slides` | `975-1018` | `categorizeSlides` | **Ported**: uncategorized first, categories in natural order, per-group Python slicing, empty categories dropped unless `forceVoid`. |
| `_move_category_slides` | `1020-1030` | `moveCategorySlides` | **Ported** for the ordered ids; the sequence writes are the caller's. |
| `_resequence_slides` | `1032-1053` | none | **Out of scope**: sequence writes. |
| `get_backend_menu_id` | `1055-1057` | none | **Out of scope**: xmlid. |
| `_search_get_detail` | `1059-1098` | `channelSearchDetail` | **Ported**: the nested domain (website, visible, my, one AND per tag group, slide-category counter) and the detail dictionary. **Gap**: unslugging and searching the tags. |
| `_search_render_results` | `1100-1107` | `channelSearchRenderResult` | **Ported**: the tag read values, the image URL and the formatted duration. |
| `_get_placeholder_filename` | `1109-1114` | none | **Out of scope**: image placeholders. |
| `_allow_publish_rating_stats` | `1116-1117` | none | **Out of scope**: rating flag. |
| `_prepare_jsonld_vals`, `_build_course_detail_jsonld_vals`, `_get_breadcrumb_items`, `_get_jsonld_dict` | `1119-1178` | none | **Out of scope**: website structured data and SEO; `text_from_html` is not ported. |

### `slide.slide` (`slide_slide.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `YOUTUBE_VIDEO_ID_REGEX`, `GOOGLE_DRIVE_DOCUMENT_ID_REGEX`, `VIMEO_VIDEO_ID_REGEX` | `35-37` | private regexes | **Ported** in `lib/slide-content.ts`; Python's Unicode `\w` is reproduced with Unicode property classes. |
| `_check_exclusion_html_content_and_url` | `174-177` | `checkSlideContentExclusion` | **Ported**: both values set is an error, NULL passes. |
| `_compute_image_1920` | `180-186` | none | **Out of scope**: image storage. |
| `_compute_is_new_slide` | `188-190` | `isNewSlide` | **Ported**: published and strictly newer than seven days. Evidence: `tests/test_statistics.py` `test_channel_new_content`. |
| `_get_placeholder_filename` | `192-194` | none | **Out of scope**: image placeholders. |
| `_compute_category_id` | `196-220` | `assignCategoryIds` | **Ported**: stable sort by `(sequence, not is_category)` and assignment to the last category seen. Evidence: `tests/test_slide_channel.py` `TestSequencing.test_category_update`. |
| `_compute_mark_complete_actions` | `222-237` | `slideMarkCompleteActions` | **Ported**: published member slides can be uncompleted; only non-quiz question-less ones completed. |
| `_compute_questions_count` | `239-242` | none | **Gap**: `len(question_ids)` is not exported (container length). |
| `_compute_comments_count` | `244-254` | none | **Out of scope**: mail message search. |
| `_compute_total` | `256-259` | `totalViews` | **Ported**: website plus public views. Evidence: `tests/test_statistics.py` `test_slide_statistics_views`. |
| `_compute_like_info` | `261-274` | `likeInfo` | **Ported**: counts of the +1 and -1 votes. Evidence: `tests/test_statistics.py` `test_slide_user_statistics`. |
| `_compute_slide_views` | `276-286` | `slideViewsCount` | **Ported**: one view per membership. |
| `_compute_embed_counts` | `288-301` | `embedViewsCount` | **Ported**: the sum of the embed view counters. |
| `_compute_slides_statistics` | `303-320` | `categorySlidesStatistics` | **Ported**: per category, published non-category counts per type; empty categories are zero. Evidence: `tests/test_statistics.py` `test_slide_statistics_categories`. |
| `_compute_category_completed` | `322-328` | `categoryCompleted` | **Ported**: uncategorized is false, a category is the conjunction of its slides (vacuously true when empty). Evidence: `tests/test_slide_slide.py` `test_slide_user_has_completed_category`. |
| `_compute_category_completion_time` | `330-336` | `categoryCompletionTime` | **Ported**: the sum of published slides' completion time. Evidence: `tests/test_slide_slide.py` `test_compute_category_completion_time`. |
| `_compute_slide_icon_class` | `338-353` | `slideIconClass` | **Ported**: the icon map with `description` fallback. |
| `_compute_slide_type` | `355-383` | `slideType` | **Ported**: local document PDF, external document keeps pdf/sheet/doc/slides, the direct categories and the video sources. |
| `_compute_user_membership_id` | `385-398` | `userMembership` | **Ported**: the current partner's row or the empty-record defaults (vote 0, not completed). |
| `_compute_embed_code` | `400-441` | `embedCodes` | **Ported**: YouTube query plus light theme, Drive preview, Vimeo token as `h`, local document viewers (420x315) and the external fallback. **Intentional difference**: the Vimeo markup is one line (Odoo's template literal adds whitespace). |
| `_compute_video_source_type` | `443-456` | `videoSourceType` | **Ported**: YouTube first, then Drive, then Vimeo. Evidence: `tests/test_slide_slide.py` `TestVideoFromURL`. |
| `_compute_youtube_id` | `458-468` | `youtubeVideoId` | **Ported**: only for the YouTube source and an 11-character id. Evidence: same test. |
| `_compute_vimeo_id` | `470-485` | `vimeoVideoId` | **Ported**: `id/token` for restricted videos. Evidence: same test. |
| `_compute_google_drive_id` | `487-499` | `googleDriveDocumentId` | **Ported**: the `/d/<id>` of a Drive URL; choosing the first non-empty URL is the caller's. Evidence: same test. |
| `_on_change_url` | `501-516` | none | **Out of scope**: onchange transport and HTTP metadata. |
| `_on_change_document_binary_content` | `518-523` | `completionTimeForPdfPages`, `isPdfContent` | **Gap**: the PDF page count needs a PDF parser; the five-minutes-per-page formula and the header check are ported. |
| `_on_change_slide_category` | `525-531` | none | **Out of scope**: onchange transport; the write-time clearing is `prepareSlideWriteValues`. |
| `_compute_website_url` | `533-538` | `slideWebsiteUrl` | **Ported**: `/slides/slide/<slug>` for a saved record. |
| `_compute_website_absolute_url` | `540-541` | none | **Out of scope**: website base URL. |
| `_prepare_jsonld_vals`, `_get_breadcrumb_items`, `_get_jsonld_dict` | `543-583` | none | **Out of scope**: structured data. |
| `_compute_website_share_url` | `585-591` | `slideShareUrl` | **Ported**: `<base>/slides/slide/<id>/share` for a saved slide. |
| `_compute_can_publish` | `593-596` | `canPublishSlide` | **Ported**: follows the channel. |
| `_get_can_publish_error_message` | `598-600` | none | **Out of scope**: translated message. |
| `create` | `606-640` | `prepareSlideCreateValues` | **Ported** for the value preparation: no date without publish rights, a category is a published preview, a published slide is dated. **Gaps**: the ORM create, the external metadata fetch, the PDF onchange and the publication mail. |
| `write` | `642-683` | `prepareSlideWriteValues` | **Ported** for the value preparation: a category forces preview/publication, changing category clears the incompatible content unless explicitly written. **Gaps**: the ORM write, the metadata fetch and the publication/mail side effects. Evidence: `tests/test_slide_slide.py` `test_change_content_type`. |
| `copy_data` | `685-691` | none | **Gap**: the copied slide sequence is set to 0. |
| `unlink` | `693-699` | none | **Out of scope**: ORM unlink and category move. |
| `_can_return_content` | `701-712` | none | **Out of scope**: access control. |
| `message_post` | `714-718` | none | **Out of scope**: mail and karma. |
| `_get_access_action` | `720-731` | none | **Out of scope**: action redirect. |
| `_notify_get_recipients_groups` | `733-747` | none | **Out of scope**: mail notification buttons. |
| `_embed_increment` | `749-773` | `embedIncrementUrl` | **Ported**: a referer without a host is stored as the empty value (null). The search/create is the caller's. Evidence: `tests/test_embed_detection.py`. |
| `_post_publication` | `775-794` | none | **Out of scope**: mail templates. |
| `_send_share_email` | `796-815` | none | **Out of scope**: mail templates. |
| `action_like`, `action_dislike`, `_action_vote` | `817-850` | `nextVote`, `planVotes` | **Ported**: the vote toggles and the membership plan (updates plus creates). The access check and writes are the caller's. Evidence: `tests/test_statistics.py` `test_slide_user_statistics`. |
| `get_image_1024_src` | `852-858` | none | **Out of scope**: attachment access token. |
| `action_set_viewed` | `860-864` | none | **Gap**: the member guard and the membership creation are not ported. Evidence: `tests/test_statistics.py` `test_channel_user_statistics_view_check_member`. |
| `_action_set_viewed` | `866-883` | none | **Out of scope**: membership creation and attempt increment. |
| `action_mark_completed` | `885-889` | none | **Gap**: the guard is not ported (the `can_self_mark_completed` value is). |
| `_action_mark_completed` | `891-909` | none | **Out of scope**: membership writes and quiz karma. |
| `action_mark_uncompleted` | `911-923` | none | **Out of scope**: karma removal and membership write. |
| `_action_set_quiz_done` | `925-961` | `quizDoneError`, `quizDoneKarmaPlan` | **Ported**: the guard message and the karma point selection (attempt-indexed, capped, negated on uncomplete). The karma write is the caller's. Evidence: `tests/test_gamification_karma.py`. |
| `action_view_embeds` | `963-968` | none | **Out of scope**: action xmlid. |
| `_compute_quiz_info` | `970-1001` | `quizInfo` | **Ported**: question-less is a single zero gain; next gain by attempt; won karma when done or completed. |
| `_fetch_external_metadata` and the YouTube/Drive/Vimeo fetchers | `1003-1294` | none | **Out of scope**: HTTP APIs, JSON payloads and image downloads. |
| `_default_website_meta` | `1296-1306` | none | **Out of scope**: website SEO. |
| `_get_completion_time_pdf` | `1308-1319` | `completionTimeForPdfPages`, `isPdfContent` | **Ported** for the header check and the formula; **Gap**: reading the page count from the PDF bytes. |
| `_get_next_category` | `1321-1333` | `nextCategoryId` | **Ported**: first category when uncategorized slides are done, else the next category when the current one is done. |
| `get_backend_menu_id` | `1335-1337` | none | **Out of scope**: xmlid. |
| `_search_get_detail` | `1339-1358` | `slideSearchDetail` | **Ported**: the website domain, the detail dictionary and the order normalization. |
| `_search_render_results` | `1360-1377` | `slideSearchIcon` | **Ported** for the category icon map; **Gap**: the URL, course labels and tag read values. |
| `get_base_url` | `1379-1381` | none | **Out of scope**: channel base URL. |
| `_get_customer_portal_message_types`, `_mail_get_partner_fields` | `1383-1387` | none | **Out of scope**: portal/mail. |

### `slide.channel.partner` (`slide_channel_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_channel_partner_uniq` | `37-40` | none | **Out of scope**: a UNIQUE constraint needs the table. |
| `_check_completion` | `41-44` | `checkChannelPartnerCompletion` | **Ported**: 0 to 100 inclusive, NULL passes. |
| `get_base_url` | `46-48` | none | **Out of scope**: channel base URL. |
| `_compute_completion_date` | `50-60` | `completionDate` | **Ported**: stamp on completed, clear when leaving it. |
| `_compute_invitation_link` | `63-68` | `invitationLink` | **Ported** for the URL; **Gap**: the HMAC hash (`_get_invitation_hash`, `173-177`, needs the database secret). Evidence: `tests/test_attendee.py` uses `invitation_link` but asserts HTTP redirects. |
| `_compute_next_slide_id` | `70-104` | `nextSlideId` | **Ported**: the first published, active, non-category slide by `(sequence, id)` not completed by the partner. The SQL search is the caller's. Evidence: `tests/test_slide_channel.py` `test_channel_partner_next_slide`. |
| `_recompute_completion` | `106-156` | `recomputeCompletion` | **Ported**: completed/invited are skipped, the percentage is Python-rounded, the status follows it, an archived channel keeps the status, and the 100 crossing is reported for the karma hooks. The `_read_group`, writes and mail are the caller's. Evidence: `tests/test_statistics.py` `test_channel_user_statistics`, `tests/test_attendee.py`. |
| `unlink` | `158-171` | none | **Out of scope**: ORM unlink of the related slide memberships. |
| `_post_completion_update_hook` | `179-201` | `completionKarmaPlan` | **Ported**: per channel, each user of the attendees gains (or loses) the finishing karma; non-positive karma gives nothing. The batch karma write is the caller's. Evidence: `tests/test_gamification_karma.py` `test_karma_gain_multiple_course_multiple_users`. |
| `_send_completed_mail` | `203-266` | none | **Out of scope**: mail templates. |
| `_gc_slide_channel_partner` | `268-281` | `isExpiredInvitation`, `subtractMonths` | **Ported**: invited, no completion, and a missing or older-than-three-months invitation date. The search/unlink is the caller's. Evidence: `tests/test_attendee.py` `test_members_invitation_expiration`. |

### `slide.question` and `slide.answer` (`slide_question.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_answers_integrity` | `24-35` | none | **Gap**: the `ValidationError` aggregation is not ported; the per-question value it uses is. |
| `_compute_statistics` | `37-52` | `questionStatistics` | **Ported**: attempts summed, average over unique memberships (1 fallback), completions counted. |
| `_compute_answers_validation_error` | `54-60` | `answersValidationError` | **Ported**: needs one correct and one incorrect answer. Evidence: `tests/test_slide_question.py` `test_compute_answers_validation_error`. |
| `slide.answer` fields | `63-73` | none | **Out of scope**: storage. |

### `slide.embed` (`slide_embed.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_website_name` | `19-22` | `embedWebsiteName` | **Ported**: the URL or `Unknown Website`. Evidence: `tests/test_embed_detection.py`. |

### `slide.slide.partner` (`slide_slide_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_slide_partner_uniq` | `20-23` | none | **Out of scope**: UNIQUE needs the table. |
| `_check_vote` | `24-27` | `checkSlidePartnerVote` | **Ported**: -1, 0 or 1, NULL passes. Evidence: `tests/test_slide_slide.py` `test_slide_create_vote_constraint`. |
| `create`, `write`, `_recompute_completion` | `29-58` | none | **Out of scope**: ORM writes and completion recompute. |

### `slide.slide.resource` (`slide_slide_resource.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_url`, `_check_file_type` | `25-32` | `checkResourceValues` | **Ported**: a url resource needs a link, a file resource cannot have one (NULL passes). Evidence: `tests/test_slide_resource.py` `test_constraints`. |
| `_compute_reset_resources` | `35-43` | `resetResourceValues` | **Ported**: a file clears the link, a url clears the data. |
| `_compute_name` | `45-55` | `resourceName` | **Ported**: an unnamed (or `Resource`) file takes its file name, a url its link. |
| `_compute_download_url` | `57-68` | `resourceDownloadUrl`, `fileExtension` | **Ported**: the web/content URL with the file-name extension appended once. **Gap**: the mimetypes database for extensions longer than four characters (`odoo/tools/mimetypes.py:346-366`). Evidence: `tests/test_slide_resource.py` `test_download_file_name_extension`. |
| `_check_link_type` | `70-73` | `checkResourceValues` | **Ported**: a non-file resource cannot carry binary data. Evidence: `test_constraints`. |

### `res.partner` (`res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_slide_channel_values` | `30-43` | `partnerChannelValues` | **Ported**: non-invited courses, completed courses apart. The `_read_group` is the caller's. |
| `_search_slide_channel_completed_ids` | `45-50` | `partnerCoursesSearchDomain` | **Ported** for the outer `id in partner_ids` domain; **Gap**: the membership subselect. |
| `_search_slide_channel_ids` | `52-57` | `partnerCoursesSearchDomain` | Same as above. |
| `_compute_slide_channel_company_count` | `59-84` | `companyCourseCounts` | **Ported**: each enrollment count is added to the partner and every ancestor in the computed set. Evidence: `tests/test_res_partner.py` `test_descendants_courses` (5, 4, 2, 1). |
| `action_view_courses` | `86-95` | `partnerCoursesActionDomain` | **Ported** for the domain; **Gap**: the action xmlid and display name. Evidence: same test. |

### `res.users`, `res.groups`, `digest`, `gamification`, `mail`, `website`, `base.partner.merge`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.users.create` and `write` (auto subscription) | `res_users.py:10-34` | none | **Out of scope**: ORM writes and group commands. |
| `res.users.get_gamification_redirection_data` | `res_users.py:36-41` | none | **Gap**: appending the `/slides` entry is not ported. |
| `res.groups.write` (auto subscription) | `res_groups.py:9-17` | none | **Out of scope**: ORM write. |
| Digest KPI computes and settings | `digest.py:11-39` | none | **Out of scope**: KPI machinery and action URLs. |
| `gamification.challenge.challenge_category` | `gamification_challenge.py:9-13` | none | **Out of scope**: selection schema. |
| `gamification.karma.tracking._get_origin_selection_values` | `gamification_karma_tracking.py:9-13` | none | **Out of scope**: translated selection. |
| `mail.activity.request_partner_id`, `mail.message` store fields | `mail_activity.py:9-15`, `mail_message.py:9-21` | none | **Out of scope**: mail storage. |
| `website` search scopes, suggested controllers, settings copy | `website.py:14-42` | none | **Out of scope**: website integration. The slide search details are ported on their models. |
| `website.track.slide_channel_id` | `website_track.py:7-11` | none | **Out of scope**: storage. |
| `website.visitor._compute_slide_channel_statistics` | `website_visitor.py:24-30` | none | **Gap**: depends on the website visitor statistics mixin, not ported here. |
| `base.partner.merge.automatic.wizard._update_foreign_keys` | `base_partner_merge.py:10-24` | none | **Gap**: the duplicate-course error decision is not ported. |
| `res.config.settings` fields | `res_config_settings.py:9-14` | none | **Out of scope**: settings. |
| `slide.channel.tag` and group defaults | `slide_channel_tag.py:16-37` | `SLIDE_CHANNEL_TAG_DEFAULTS`, `SLIDE_CHANNEL_TAG_GROUP_DEFAULTS` | **Ported** as constants: sequence 10 and published true. **Gap**: the random color default. |

### `slide.channel.invite` wizard (`wizard/slide_channel_invite.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `emails_split` | `14` | `splitEmails` | **Ported**. |
| `_compute_channel_invite_url` | `37-41` | `channelInviteUrl` | **Ported**: `<base>/slides/<channel id>`. |
| `_compute_render_model` | `44-46` | none | **Out of scope**: mail composer. |
| `_compute_send_email` | `48-50` | `shouldSendInviteEmail` | **Ported**: non-public channel or enroll mode. |
| `action_invite` | `51-87` | `planChannelInvite` | **Ported** for the guards and the recipient split (re-invite invited attendees in invite mode, add the others); the member writes and mail creation are the caller's. |
| `_prepare_mail_values` | `89-133` | none | **Out of scope**: mail rendering. |

## Unknown

- No differential run against a live Odoo registry; every behavior above is
  verified against the source and plain-value unit tests only.
- ORM compute/store/depends wiring and recompute triggers, searches,
  `_read_group`, create/write/unlink, sudo and access rules.
- Translation lookup: the English source strings are returned.
- HTTP metadata fetches (YouTube, Google Drive, Vimeo), image downloads and
  the external API errors.
- Mail templates, chatter, activities and the karma bookkeeping writes.
- Controllers, views, data, security and frontend JS.
- The PDF page parser, the HMAC invitation hash, the mimetypes database for
  long extensions, and python-slugify when it is installed.
- Website structured data, SEO metadata and the website visitor statistics.
- UNIQUE constraints, which need a table.
- The `_search_render_results` data beyond the icon maps, and the tag
  unslug/search of the channel search detail.

## Intentional differences

- Odoo's `False` is `null` (many2one ids, chars, numbers); ids are `bigint`.
- The plans return values instead of performing DML: votes, completion,
  karma, invite recipients, category order.
- Vimeo embed markup is one line; Odoo's template literal keeps whitespace
  inside the HTML value.
- `_search_is_visible` returns `null` instead of Odoo's `NotImplemented`.
- `moveCategorySlides` throws an `Error` where Odoo's `list.index` raises
  `ValueError`.
- `fileExtension` treats extensions longer than four characters as unknown
  because the mimetypes database is not carried.
- The resource download URL uses the same `quote_plus` semantics but is
  assembled by hand rather than by `werkzeug.urls.url_encode`.

## Verified versus unknown

**Verified** by `packages/addon-website-slides/tests/` (207 tests across 17
files): the slug algorithm and paths; channel enrollment, visibility, search
domain, membership flags, access request and member adding; upload/publish
rights, karma action rights, comment policy and slide completion actions;
member counts, channel and category statistics, user completion percentage
(including Python half-to-even rounding), new content, background URL,
prerequisites and slide partitioning; member/website action contexts and the
invite wizard; completion dates, invitation links, completion recomputation,
next slide, invitation expiry and completion karma; category assignment,
categorized structures and category navigation; constants and default values,
HTML emptiness, description-short filling, channel copy and slide create/write
preparation; embed codes, embed referer normalization and website names; the
resource value computes, download URLs and constraints; the SQL check
predicates; partner course values, descendant counts and domains; the quiz
answer validation, statistics, reward selections, quiz info and earned karma;
the like/vote computations, view counters, membership lookup, new-slide flag
and category completion.

**Unknown**: everything listed under Unknown above.

## Evidence

- Odoo 20 at `67611077d3ee`: `addons/website_slides/models/slide_channel.py`
  (42-1178), `slide_slide.py` (35-1387), `slide_channel_partner.py` (37-281),
  `slide_question.py` (24-73), `slide_slide_partner.py` (20-58),
  `slide_slide_resource.py` (25-73), `slide_embed.py` (19-22),
  `slide_channel_tag.py` (16-37), `slide_tag.py` (11-14),
  `res_partner.py` (30-95), `res_users.py` (10-41), `res_groups.py` (9-17),
  `digest.py` (11-39), `website.py` (14-42), `website_visitor.py` (24-30),
  `base_partner_merge.py` (10-24);
  `addons/website_slides/wizard/slide_channel_invite.py` (14-133).
- Odoo tests read for expectations:
  `addons/website_slides/tests/test_statistics.py`,
  `test_slide_slide.py`, `test_slide_channel.py`, `test_slide_question.py`,
  `test_slide_resource.py`, `test_gamification_karma.py`,
  `test_res_partner.py`, `test_embed_detection.py`.
- Supporting Odoo code: `odoo/tools/misc.py:1627-1638,1797-1825`,
  `odoo/tools/mail.py:532-545`, `odoo/tools/mimetypes.py:346-366`,
  `odoo/addons/base/models/ir_http.py:195-221`,
  `addons/http_routing/models/ir_http.py:59-81`,
  `addons/website/models/ir_http.py:46-53`.
- Rewrite tests: `packages/addon-website-slides/tests/`.