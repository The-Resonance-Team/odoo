# Website forum

## Scope

Odoo 20 `website_forum` is the forum addon: forums, posts (questions and
answers), tags, votes, comments, moderation queues, karma rights, website
search, structured data and the public/website-editor frontend. This slice
ports its pure, database-free behavior into `packages/addon-website-forum`.
Implementation lives in `lib/` and is private; the package root has ten entry
points: `index.ts`, `karma.ts`, `moderation.ts`, `content.ts`,
`notifications.ts`, `jsonld.ts`, `search.ts`, `controllers.ts`, `frontend.ts`
and `profile.ts`. Tests import only those entry points.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-forum` sits in tier 1. The package imports no other package,
so no tier relationship is exercised.

Out of scope: models, tables, views, QWeb templates, assets, translations,
mail delivery, HTTP routing, the website configurator, tours, demo/data XML
and ORM reads/writes.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, under `addons/website_forum/` unless stated otherwise.
`forum_forum.py`, `forum_post.py`, ... are short for
`addons/website_forum/models/<file>`.

"Ported, verified" means the pure body is in `addon-website-forum` and a
package test asserts it; the Odoo test that covers the same expectation is
named where one exists. "Ported" without verified means the body is ported
but only source-derived cases are tested. "Gap" means a pure part was left
out, with the reason. A recordset is one plain value in the port: ids,
dates, state strings and karma numbers are supplied by the caller.

## Method mapping

### `forum_forum.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_welcome_message` | `:30-57` | `defaultWelcomeMessage` (`index`) | **Ported, verified** by `tests/forum.test.ts`: the caller's translated strings fill the HTML with the login link and dismiss button. `_()` translations stay with the caller. |
| field selections and defaults | `:62-142` | `FORUM_MODE_SELECTION`, `FORUM_PRIVACY_SELECTION`, `FORUM_DEFAULT_ORDER_SELECTION`, `FORUM_DEFAULTS`, `FORUM_KARMA_DEFAULTS` | **Ported, verified** by `tests/forum.test.ts`. The ORM field declarations are out of scope. |
| `_compute_website_url` | `:145-149` | `forumWebsiteUrl` | **Ported, verified**: no URL without an id; the slug is the caller's. |
| `_get_breadcrumb_items` | `:151-156` | `forumBreadcrumbItems` | **Ported, verified**: `/forum` then the forum on detail pages. |
| `_get_jsonld_dict` | `:158-166` | `forumJsonLdDict` (`jsonld`) | **Ported, verified**: the collection page only on list pages with records. |
| `_compute_can_access` | `:168-188` | `computeCanAccess` | **Ported, verified**: admin, public user and group-based private access. |
| `_search_can_access` | `:190-204` | `canAccessSearchSupported` + `computeCanAccess` | **Ported, verified** for the `('=', True)` guard and the access predicate. **Gap**: building the Odoo `Domain`/SQL search. |
| `_compute_has_pending_post` | `:206-219` | `computeHasPendingPost` | **Ported, verified**: a pending root post by the user. |
| `_compute_can_moderate` | `:221-224` | `computeCanModerate` | **Ported, verified**. |
| `_compute_tag_most_used_ids` | `:226-246` | `computeTagMostUsedIds` | **Ported, verified**: `posts_count > 0`, order posts desc, name, id, limit 5. Odoo test `test_forum_internals.py:111-124` (`test_tags_usage_most_used`). The access subselect and SQL are the caller's. |
| `_compute_tag_unused_ids` | `:248-256` | `computeTagUnusedIds` | **Ported, verified**: zero-post tags. Odoo test `test_forum_internals.py:126-140`. |
| `_compute_last_post_id` | `:258-266` | `computeLastPostId` | **Ported, verified**: max id of active root posts. Odoo test `test_forum_internals.py:96-110`. |
| `_compute_forum_statistics` | `:268-288` | `computeForumStatistics` | **Ported, verified**: posts, views, answers and one favourite per row with favourites. The `_read_group` is the caller's. |
| `_compute_count_posts_waiting_validation` | `:290-293` | `computeCountPostsWaitingValidation` | **Ported, verified**. |
| `_compute_count_flagged_posts` | `:295-302` | `computeCountFlaggedPosts` | **Ported, verified**. |
| `create`, `unlink` | `:305-316` | — | **Out of scope**: ORM create/unlink and the website counter update. |
| `write` | `:318-337` | `normalizeForumWriteValues`, `forumAnswersToToggle` | **Ported, verified**: a public/connected privacy clears the authorized group; reactivation keeps offensive answers archived. Odoo test `test_forum_post.py:106-145` (`test_validate_flagged_post_with_offensive_answer`). The remaining writes are ORM. |
| `_set_default_faq` | `:339-346` | — | **Out of scope**: QWeb rendering. |
| `_tag_to_write_vals` | `:348-367` | `tagWriteCommands` | **Ported, verified**: `_name` creates with enough karma, existing names are reused by id, plain tokens are ids, and the `[6, 0, ids]` command leads. Odoo test `test_forum_internals.py:158-179` (`test_tag_creation_multi_forum`). The tag search is the caller's. |
| `_get_tags_first_char` | `:369-379` | `getTagsFirstChar` | **Ported, verified**: sorted unique upper-case first letters. |
| `go_to_website` | `:381-387` | — | **Out of scope**: website client action. |
| `_search_get_detail` | `:389-409` | `forumSearchDetail` (`search`) | **Ported, verified** for the fields, mapping, icon, order and sequence; the website domain is passed in. |
| `_search_render_results` | `:411-417` | — | **Gap**: reads tags and builds the image URL through the ORM. |

### `forum_post.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| field selections and defaults | `:29-173` | `POST_STATE_SELECTION` (`index`) | **Ported, verified** for the state selection by `tests/post.test.ts`. The other field declarations are out of scope. |
| `_compute_is_follower` | `:187-193` | `computeIsFollower` (`index`) | **Ported, verified**; shared with `forum.tag`. |
| `_inverse_is_follower` | `:195-201` | `inverseFollowerIds` | **Ported, verified**: append if absent, remove otherwise. |
| `_get_current_partner` | `:203-209` | `getCurrentPartner` | **Ported, verified**: an inactive user is the public partner. |
| `_check_parent_id` | `:211-214` | `hasParentCycle` | **Ported, verified**: walking the parent chain reaches the post. |
| `_compute_plain_content` | `:216-219` | `computePlainContent` | **Ported, verified** for the 500-char cap and the empty value; `html2plaintext` is injected. **Gap**: the core lxml HTML-to-text tool is not ported. |
| `_compute_website_url` | `:221-226` | `computePostWebsiteUrl` | **Ported, verified**: answers get `#answer_<id>`. |
| `_compute_relevancy` | `:228-235` | `computeRelevancy` | **Ported, verified**: `copysign(1, votes) * |votes-1|^p / (days+2)^d`, with Python's flooring timedelta days. |
| `_compute_user_vote` | `:237-242` | `computeUserVote` | **Ported, verified**. |
| `_compute_vote_count` | `:244-252` | `computeVoteCount` | **Ported, verified**: upvotes minus downvotes. |
| `_compute_user_favourite` | `:254-256` | `computeUserFavourite` | **Ported, verified**. |
| `_inverse_user_favourite` | `:258-263` | `inverseUserFavourite` | **Ported, verified**. |
| `_search_user_favourite` | `:265-270` | `isUserFavouriteSearch` | **Ported, verified** for the `('in', (True,))` guard; the search is the caller's. |
| `_compute_favorite_count` | `:272-275` | `computeFavoriteCount` | **Ported, verified**. |
| `_compute_self_reply` | `:277-280` | `computeSelfReply` | **Ported, verified**. |
| `_compute_child_count` | `:282-285` | `computeChildCount` | **Ported, verified**. |
| `_compute_uid_has_answered` | `:287-290` | `computeUidHasAnswered` | **Ported, verified**. |
| `_compute_has_validated_answer` | `:292-295` | `computeHasValidatedAnswer` | **Ported, verified**. |
| `_compute_post_karma_rights` | `:297-328` | `computePostKarmaRights` (`karma`) | **Ported, verified** for all 24 computed fields: own/all thresholds, vote exceptions, view and biography rules. Odoo tests `test_forum_karma_access.py` (`test_answer_question`, `test_edit_post`, `test_comment_edit_view_access`, ...). |
| `_search_can_view` | `:330-333` | `isCanViewSearch` | **Ported, verified** for the `('in', (True,))` guard. **Gap**: the SQL search domain. |
| `_default_website_meta` | `:355-366` | `defaultWebsiteMeta` | **Ported, verified**: OpenGraph title/description/image, summary card and meta description. |
| `_ensure_parent_can_accept_post` | `:368-380` | `checkParentCanAcceptPost` | **Ported, verified**: flagged parent, one answer in questions mode. Odoo test `test_forum_post.py:37-66` (`test_prevent_multiple_answers_questions_mode`). |
| `create` | `:382-410` | `checkAnswerParentState`, `postAccessKarmaError`, `isPostPending`, `updateContent` | **Ported, verified** for the parent state, karma messages, pending decision and content filtering. **Out of scope**: ORM create, karma granting and notification. |
| `unlink` | `:412-418` | — | **Out of scope**: ORM unlink and karma removal. |
| `write` | `:420-483` | `postWriteKarmaError`, `postWriteTrustedKeys` | **Ported, verified** for the guard order and trusted keys. **Out of scope**: the write, karma updates and notifications. |
| `_get_access_action` | `:485-497` | — | **Out of scope**: action/redirect shape belongs to the route layer. |
| `_unlink_if_enough_karma` | `:499-502` | `postUnlinkKarmaError` | **Ported, verified**. |
| `_update_content` | `:504-522` | `updateContent` (`content`) | **Ported, verified**: nofollow rewrite below the dofollow karma, image/link/background refusal below the editor karma. Odoo test `test_forum_post.py:181-193` (`test_forum_post_link`). The port rewrites each anchor independently where Odoo's greedy regex can span anchors; Odoo's test result is the same. HTML sanitization is the caller's. |
| `_post_comment` | `:524-537` | `commentNotificationQuestionId` (`karma`) | **Gap**: ORM create, `plaintext2html`, follower update and last-activity write. The notification target is ported. |
| `_post_notification` | `:539-555` | — | **Out of scope**: mail notification. |
| `_notify_get_email_from` | `:557-567` | — | **Gap**: needs `ir.mail_server` and the mail address helpers. |
| `_notify_content_update` | `:569-583` | `contentUpdateNotification` (`notifications`) | **Ported, verified** for the body, subtype and partner selection. Odoo tests `test_forum_notifications.py:60-90`. Sending and QWeb are the caller's. |
| `_notify_state_update` | `:585-630` | `stateUpdateNotification`, `pendingModeratorPartnerIds` | **Ported, verified** for the template, subject, subtype and audiences (answer/question/pending). Odoo tests `test_forum_notifications.py:32-58`. QWeb rendering and sending are the caller's. |
| `reopen` | `:632-651` | `reopenAllowed`, `reopenKarmaDelta` (`moderation`) | **Ported, verified** for the guard and karma plan; the write is the caller's. |
| `close` | `:653-682` | `closeAllowed`, `closeKarmaDelta`, `closeWriteValues` | **Ported, verified** for the guard, karma and write values. Odoo tests `test_forum_karma_access.py:228-250` (`test_close_post_*`). |
| `validate` | `:684-701` | `validateKarmaError`, `validatePlan` | **Ported, verified**: pending posts get their creation karma. Odoo test `test_forum_karma_access.py:370-400` (`test_validate_a_post`). |
| `_refuse` | `:703-708` | `refuseKarmaError`, `refuseWriteValues` | **Ported, verified**. Odoo test `test_forum_karma_access.py:350-368`. |
| `_flag` | `:710-731` | `flagKarmaError`, `flagOutcome`, `flagWriteValues` | **Ported, verified** for the outcome codes and write values. Odoo test `test_forum_karma_access.py:315-340` (`test_flag_a_post`). |
| `_mark_as_offensive` | `:733-748` | `markOffensiveKarmaError`, `markOffensivePlan` | **Ported, verified**: author karma delta and archived values. Odoo test `test_forum_karma_access.py:342-368`. |
| `mark_as_offensive_batch` | `:750-761` | `filterSpamPosts` | **Ported, verified** for the `create_uid`/`country_id`/`post_id` selection; the write is the caller's. |
| `vote` | `:763-776` | `nextVoteValue`, `voteResult` (`karma`) | **Ported, verified**: the 0 -> 1 -> 0 -> -1 state machine. Odoo test `test_forum_karma_access.py:430-490` (`test_vote`). |
| `convert_answer_to_comment` | `:778-796` | `convertAnswerToCommentPlan` (`karma`) | **Ported, verified** for the question refusal, karma error and comment values. Odoo test `test_forum_karma_access.py:264-292`. Create/unlink are the caller's. |
| `unlink_comment` | `:798-813` | `unlinkCommentKarmaError` | **Ported, verified**: own/all follows the comment author. |
| `_set_viewed` | `:815-817` | — | **Out of scope**: SQL increment write. |
| `_update_last_activity` | `:819-825` | — | **Out of scope**: ORM write. |
| `_get_breadcrumb_items` | `:827-836` | `forumPostBreadcrumbItems` | **Ported, verified**. |
| `_prepare_jsonld_vals` | `:838-842` | `prepareJsonLdVals` (`jsonld`) | **Ported, verified**: answers use the reply shape. |
| `_prepare_question_jsonld_vals` | `:844-860` | `prepareQuestionJsonLdVals` | **Ported, verified**. |
| `_prepare_reply_jsonld_vals` | `:862-876` | `prepareReplyJsonLdVals` | **Ported, verified**: `Answer` and `Comment` variants. |
| `_build_qapage_jsonld_vals` | `:878-900` | `buildQaPageJsonLdVals` | **Ported, verified**: one accepted answer, at most five suggested, flagged answers skipped. |
| `_build_discussionforumposting_jsonld_vals` | `:902-924` | `buildDiscussionForumPostingJsonLdVals` | **Ported, verified**: first five visible replies as `Comment`. |
| `_get_jsonld_dict` | `:926-939` | `getJsonLdDict` | **Ported, verified**: mode dispatch on detail pages, collection page otherwise. |
| `go_to_website` | `:941-946` | — | **Out of scope**: website client action. |
| `_search_get_detail` | `:948-1007` | `postSearchDetail` (`search`) | **Ported, verified** for the domain leaves (state, view, parent, forum, tags, filters, author, my filters), the sorting override and the `is_published` removal. |
| `_search_render_results` | `:1009-1015` | — | **Gap**: reads tags, author name and image URL through the ORM. |
| `_get_related_posts` | `:1017-1059` | `getRelatedPostIds`, `jaccardSimilarity` (`index`) | **Ported, verified**: Jaccard ranking then last activity. Odoo test `test_forum_post.py:9-35` (`test_get_related_posts`). The SQL query is the caller's. |

### `forum_post_vote.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| vote selection and default | `:12-33` | `VOTE_SELECTION`, `VOTE_DEFAULTS` (`karma`) | **Ported, verified** by `tests/vote.test.ts`. The uniqueness constraint is storage and out of scope. |
| `_get_karma_value` | `:35-52` | `voteKarmaValue` | **Ported, verified**: the delta between the new and old vote karma and the reason. |
| `create` | `:54-70` | `normalizeVoteValues` | **Ported, verified** for dropping `user_id`/`recipient_id` for non-admins. Odoo test `test_forum_karma_access.py:40-120` (`test_crud_rights`). The create and karma write are the caller's. |
| `write` | `:72-88` | `normalizeVoteValues`, `nextVoteValue` | **Ported, verified** for the owner normalization and vote transition. The write is the caller's. |
| `_check_general_rights` | `:90-102` | `checkVoteGeneralRights` | **Ported, verified**: no own-post vote, no other user's vote; admins bypass. |
| `_check_karma_rights` | `:104-109` | `checkVoteKarmaRights` | **Ported, verified**. |
| `_vote_update_karma` | `:111-126` | `voteUpdateKarma` | **Ported, verified**: answer or question karma pair and the source label. |

### `forum_tag.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields and constraints | `:12-33` | — | **Out of scope**: schema, unique constraint and index. |
| `_compute_is_follower`, `_inverse_is_follower`, `_search_is_follower` | `:45-67` | `computeIsFollower`, `inverseFollowerIds` (`index`) | **Ported, verified** for the membership and inverse; the search domain is the caller's. |
| `_compute_posts_count` | `:69-72` | `computeChildCount`-style length | **Gap**: the stored count is `len(post_ids)` over a domain-filtered many2many; the domain/read is ORM plumbing. |
| `_compute_website_url` | `:74-77` | `tagWebsiteUrl` (`index`) | **Ported, verified**. |
| `create` | `:79-86` | `tagCreateKarmaError` (`index`) | **Ported, verified** for the karma message; the create is the caller's. Odoo test `test_forum_internals.py:158-179`. |
| `_search_get_detail` | `:91-112` | `tagSearchDetail` (`search`) | **Ported, verified** for the base domain, mapping and order filtering. |

### `forum_post_comment.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` | `:18-24` | `commentCreateKarmaError` (`karma`) | **Ported, verified**. Odoo test `test_forum_karma_access.py:200-220` (`test_comment_crash`). |
| `write` | `:26-34` | `commentWriteKarmaError` | **Ported, verified**: the post cannot change, edit karma. Odoo test `test_comment_edit_view_access`. |
| `_unlink_if_enough_karma` | `:36-38` | `commentUnlinkKarmaError` | **Ported, verified**. |
| `_convert_to_answer` | `:40-80` | `convertCommentToAnswerPlan` | **Ported, verified**: own/all threshold with Odoo's `and/or` fallback, existing-answer skip, post values. The create/unlink are the caller's. |
| `_notify_followers` | `:82-90` | `commentNotificationQuestionId`, `commentNotificationSubject` | **Ported, verified** for the target and subject. Odoo tests `test_forum_notifications.py:92-120`. Sending is the caller's. |

### `forum_post_reason.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `reason_type` selection and default | `:9-14` | `REASON_TYPE_SELECTION`, `REASON_TYPE_DEFAULT` (`moderation`) | **Ported, verified** by `tests/moderation.test.ts`. |

### `website.py`, `res_users.py` and gamification

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website.create` | `website.py:12-15` | `forumCountForWebsite` (`index`) | **Ported, verified** for the counter part; create is ORM. |
| `get_suggested_controllers` | `website.py:17-20` | `websiteSuggestedControllers` | **Ported, verified**. |
| `configurator_get_footer_links` | `website.py:22-25` | `websiteFooterLinks` | **Ported, verified**. |
| `configurator_set_menu_links` | `website.py:27-31` | — | **Out of scope**: menu search/unlink. |
| `_get_search_scopes` | `website.py:33-37` | `websiteSearchScopes` | **Ported, verified**. |
| `_search_get_details` | `website.py:39-45` | `websiteSearchDetailBuilders` | **Ported, verified** for the per-type dispatch; the detail builders are `forumSearchDetail`, `postSearchDetail` and `tagSearchDetail`. |
| `_update_forum_count` | `website.py:47-59` | `forumCountForWebsite` | **Ported, verified**: a forum without a website counts for every website (`website_domain` is `[False, *ids]`). Odoo test `test_forum_internals.py:60-96` (`test_website_forum_count`). The search is the caller's. |
| `res.users.open_website_url` | `res_users.py:12-13` | — | **Gap**: delegates to the website partner behavior, outside this slice. |
| `res.users.get_gamification_redirection_data` | `res_users.py:15-21` | `gamificationRedirectionData` (`index`) | **Ported, verified**. |
| `gamification.challenge.challenge_category` | `gamification_challenge.py:7-9` | `challengeCategorySelection` | **Ported, verified**. |
| `gamification.karma.tracking._get_origin_selection_values` | `gamification_karma_tracking.py:8-9` | `karmaTrackingOriginSelection` | **Ported, verified**. |

### `mail_thread.py`, `ir_attachment.py`, `ir_http.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mail.thread._notify_by_email_get_base_mail_values` | `mail_thread.py:10-27` | — | **Gap**: Python `ast.literal_eval` of the headers repr and mail internals; no pure JS equivalent for the repr round trip. |
| `mail.thread._notify_get_recipients_groups` | `mail_thread.py:29-39` | `recipientGroupsButtonAccess` (`notifications`) | **Ported, verified** for the access-button flag on active forum posts; the mail plumbing is the caller's. |
| `ir.attachment._can_bypass_rights_on_media_dialog` | `ir_attachment.py:9-17` | `canBypassMediaDialogRights` (`content`) | **Ported, verified** for the forum branch (post id and full-editor rights); the super fallback is out of scope. |
| `ir.http.get_frontend_session_info` | `ir_http.py:8-14` | `getCurrentPartner` input | **Gap**: session plumbing. The public partner value is an input of the rights ports. |

### Controllers

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_user_values` | `website_forum.py:28-51` | `isMyOtherForum` (`profile`) | **Ported, verified** for the my-other-forums predicate (same website, other forum, created or favourited post). Odoo test `test_forum_controller.py:60-120`. The rest is rendering context. |
| `_prepare_mark_as_offensive_values` | `:53-65` | `REASON_TYPE_SELECTION` | **Out of scope** except the reason type selection, already ported: rendering context. |
| `sitemap_forum` | `:68-75` | `sitemapForumEntry` (`controllers`) | **Ported, verified**. |
| `forum` | `:77-87` | `forumIndexRedirect` | **Ported, verified**: a single forum redirects. |
| `sitemap_forum_all` | `:89-97` | `sitemapLoc` | **Ported, verified**. |
| `_get_forum_post_search_options` | `:99-118` | `forumPostSearchOptions` (`search`) | **Ported, verified**. |
| `questions` | `:120-201` | `questionSorting`, `questionsUrlArgs` (`controllers`) | **Ported, verified** for the sorting fallback and pager args. **Gap**: the `_order_to_sql` validity check; the search and pager are the caller's. |
| `forum_faq`, `forum_faq_karma` | `:203-215` | — | **Out of scope**: rendering. |
| `tag_read` | `:218-229` | `tagReadDomain` (`search`) | **Ported, verified**. |
| `tags` | `:232-289` | `tagCharError`, `tagListOrder`, `tagListDomain`, `tagFiltersError`, `tagFirstCharsList`, `filterTagsByChar` (`search`) | **Ported, verified** for the character validation, order, domain, filters, sidebar characters and prefix filter. The searches are the caller's. |
| `old_question` | `:292-295` | `oldQuestionRedirect` (`controllers`) | **Ported, verified**. |
| `sitemap_forum_post` | `:297-308` | `sitemapLoc` | **Ported, verified**. |
| `_prepare_question_template_vals` | `:310-324` | — | **Out of scope**: rendering. |
| `question` | `:326-348` | `questionVisible`, `questionAnswerRedirect` | **Ported, verified**: pending posts hidden from low-karma non-authors, answer URLs redirect to the question anchor. Odoo test `test_forum_controller.py:190-215`. |
| `question_toggle_favorite` | `:349-356` | `toggleFavouritePlan` | **Ported, verified** for the toggled state and the follow-on-favourite decision. The RPC write is the caller's. |
| `question_ask_for_close` | `:358-369` | — | **Out of scope**: rendering. |
| `question_edit_answer` | `:371-381` | `answerToEdit` | **Ported, verified**: first answer of the user, else not found. |
| `question_close`, `question_reopen`, `question_delete`, `question_undelete` | `:383-410` | `closeAllowed`, `reopenAllowed` (`moderation`) | **Ported** for the model decisions; the redirect strings are route glue. |
| `forum_post` | `:412-420` | `isSingleEmail` (`content`) | **Ported, verified**: the email gate. |
| `post_create` | `:423-452` | `postCreateContentError` (`content`), `postCreateRedirect`, `hasPendingPostRedirect` | **Ported, verified** for the empty-content messages, pending redirect and target URL. The create is the caller's. |
| `post_comment` | `:454-461` | `postCommentRedirect`, `commentCreateKarmaError` | **Ported, verified** for the redirect and karma gate. The write is the caller's. |
| `post_toggle_correct` | `:463-474` | `toggleCorrect` (`controllers`) | **Ported, verified**: no parent redirects, own post errors, siblings clear. The writes are the caller's. |
| `post_delete` | `:476-484` | `postDeleteRedirect` | **Ported, verified**. |
| `post_edit` | `:486-499` | `postEditTagsJson` | **Ported, verified**. |
| `post_save` | `:501-523` | `postSaveTitleError` | **Ported, verified**: blank titles refused, absent titles unchecked. The write is the caller's. |
| `post_upvote`, `post_downvote` | `:525-539` | `isOwnPost`, `voteUpvoteArg`, `voteDownvoteArg` (`karma`) | **Ported, verified**: own post error and the toggle argument. |
| moderation queues (`validation_queue`, `flagged_queue`, `offensive_posts`, `closed_posts`) | `:541-614` | `computeCanModerate` (`index`), `POST_STATE_SELECTION` | **Ported** for the karma gate and state selection; the ORM domains and rendering are the caller's. |
| `post_accept` | `:616-630` | `moderationQueueUrl` (`moderation`) | **Ported, verified**: the queue URL by state. |
| `post_refuse` | `:631-635` | `refuseKarmaError` | **Ported, verified**. |
| `post_flag` | `:637-640` | `flagOutcome` | **Ported, verified**. |
| `post_json_ask_for_mark_as_offensive`, `post_http_ask_for_mark_as_offensive` | `:642-656` | `markOffensiveKarmaError` | **Ported, verified** for the karma gate; rendering is the caller's. |
| `post_mark_as_offensive` | `:658-669` | `markOffensivePlan` | **Ported** for the action plan; the redirect URLs are route glue. |
| `open_partner` | `:671-680` | `openPartnerRedirect` | **Ported, verified**. |
| `_prepare_user_profile_values` | `:682-700` | — | **Out of scope**: rendering and forum selection context. |
| `_prepare_open_forum_user` | `:702-834` | `postDisplayLimit`, `profileVoteCounts`, `recentActivity`, `activitiesActiveTab`, `activitySearchMatches` (`profile`) | **Ported, verified** for the display limit, vote totals, activity entries/sort, active tab and ilike search. The searches and rendering are the caller's. |
| `convert_comment_to_answer` | `:836-844` | `convertCommentToAnswerPlan` (`karma`) | **Ported** for the plan; the create/unlink and redirect are the caller's. |
| `convert_answer_to_comment` | `:846-854` | `convertAnswerToCommentPlan` | **Ported** for the plan; the create/unlink and redirect are the caller's. |
| `delete_comment` | `:856-858` | `unlinkCommentKarmaError` | **Ported** for the karma check; the unlink is the caller's. |
| `legacy.view_user_forum_profile` | `controllers/legacy.py:11-12` | `legacyProfileRedirect` (`controllers`) | **Ported, verified**. |
| `website.track` | `controllers/website.py:8-15` | `trackIncrementsViews` | **Ported, verified**: only forum posts increment views; the increment itself is out of scope. |
| `website_mail._subscribe_partner` | `controllers/website_mail.py:7-14` | `subscriptionTargetIsFollower` | **Ported, verified**: forum records follow through `is_follower`. |
| `website_mail.is_follower` | `controllers/website_mail.py:16-39` | `followedRecordIds` | **Ported, verified** for the per-model id filtering; the RPC envelope is the caller's. |

### JavaScript

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WebsiteForum.getRecordInfo` | `interactions/website_forum.js` setup | `parsePostRecordInfo` (`frontend`) | **Ported, verified**: the id is the last dash segment on `/post/` pages only. |
| `WebsiteForum.setup` editor gate | same | `hasFullEdit` | **Ported, verified**: `#karma >= data-karma`. Odoo test `website_forum_editor.test.js` (full edit at 1, not at -1). |
| `WebsiteForum.setup` register URL | same | `forumRegisterLoginUrl` | **Ported, verified**: `/odoo?redirect=<encoded href>`. |
| `WebsiteForum.onFormSubmit` | same | `formValidity`, `socialShareStorageValue` | **Ported, verified**: required title/content, and Odoo's last-assignment override; the share target is stored for the next page. |
| `WebsiteForum.onExpandAnswerClick` | same | `expandAnswerAction` | **Ported, verified**: expand toggles three classes, discard adds/removes. |
| `WebsiteForum.onKarmaRequiredClick` | same | `karmaRequiredMessage` | **Ported, verified**: the score message plus the forum guidelines link. |
| `WebsiteForum.onFlagClick` | same | `flagErrorMessage` | **Ported, verified**: already flagged / not flaggable messages. |
| `WebsiteForum.onVotePostClick` | same | `voteDisplayState`, `voteErrorMessage` | **Ported, verified**: disabled buttons, class sets for 1/0/-1 and the own-post message. |
| `WebsiteForum.onTagFollowClick`, `onValidationQueueClick`, `onToggleValidateClick`, `onToggleFavouriteClick`, `onDeleteCommentClick`, `onCloseIntroClick`, `onFlagValidatorClick`, `onFlagMarkAsOffensiveClick`, `onCollapseShown` | same | `FORUM_WELCOME_COOKIE_MAX_AGE` (`frontend`) | **Gap/out of scope**: DOM class and RPC effects. The one-year welcome cookie duration is ported as a constant; the dialog, fetch and scrolling behavior need the DOM. |
| `WebsiteForumShare.start` | `interactions/website_forum_share.js:13-35` | `socialSharePlan` | **Ported, verified**: target-type message template and pending state hiding the share icons. Odoo test `website_forum_share.test.js`. |
| `WebsiteForumSpam.setup` | `interactions/website_forum_spam.js:16-21` | `parseSpamIds` | **Ported, verified**: the dataset defaults to `[]`. Odoo test `website_forum_spam.test.js` ("spamIds returns empty array"). |
| `WebsiteForumSpam.onSpamSearchInput` | same `:31-50` | `spamSearchDomain` | **Ported, verified** for the search domain. **Gap**: the HTML preview (first element text, 250 chars) needs DOM parsing. |
| `WebsiteForumSpam.onMarkSpamClick` | same `:52-60` | `filterSpamPosts` (`moderation`) | **Ported, verified** for the selected key/values. The RPC and reload are the caller's. |
| `WebsiteForumSpam.onSelectAllSpamClick` | same `:23-26` | — | **Out of scope**: DOM checkbox state. |
| `WebsiteProfileForumActivity.selectTab` | `interactions/website_forum_activity.js:35-38` | `activityTabFromHref` (`frontend`) | **Ported, verified** for the href suffix; the DOM class bindings are out of scope. |
| `WebsiteForumTagsWrapper.setup` | `components/website_forum_tags_wrapper.js:14-21` | `tagsWrapperDefaultValue` | **Ported, verified**. |
| `WebsiteForumTagsWrapper.showCreateOption` | same `:23-36` | `showCreateTagOption` | **Ported, verified**: karma, two characters, no duplicate choice or selected value. |
| `WebsiteForumTagsWrapper.onCreateOption` | same `:38-42` | `createTagChoices` | **Ported, verified**. |
| `WebsiteForumWysiwyg.getEditorConfig` | `components/website_forum_wysiwyg/website_forum_wysiwyg.js:44-70` | `pluginIdsForMode` | **Ported, verified** for the plugin id sets; the editor configuration object is out of scope. |
| `WebsiteForumWysiwyg.cleanImageClasses` | same `:72-78` | `cleanImageClassNames` | **Ported, verified**: OPW 769721. |
| `WebsiteForumWysiwyg.getTextAreaContent` | same `:80-89` | `wysiwygContent` | **Ported, verified**: attribute or value, sanitize, empty becomes `<p><br></p>`. |
| `WebsiteForumWysiwyg.onSubmitButtonClick` | same `:91-102` | — | **Out of scope**: editor save and DOM click. |
| `useResizer` | `components/website_forum_wysiwyg/resizer_hook.js:9-26` | `resizerHeight` | **Ported, verified**: the dragged height with a 100px minimum. |
| `ForumFontTypePlugin.resources` | `plugins/font_type_plugin.js:3-16` | `fontTypeItems`, `powerboxItems` | **Ported, verified**: headings excluded. Odoo test `website_forum_editor.test.js` ("H1 to H6 are not available as fonts"). |
| `plugin_sets.js` | `plugins/plugin_sets.js:4-16` | `pluginIdsForMode` | **Ported, verified** for the removed and full-edit-only id sets. |
| `AddForumFormController.computePath` | `js/systray_items/forum_forum_add_form.js:8-10` | `addForumFormPath` (`controllers`) | **Ported, verified**. |
| `new_content.js`, `loader_loading.js`, `flag_mark_as_offensive.js`, website builder plugins, tours, templates and SCSS | various | — | **Out of scope**: registry patches, DOM setup, modal components, assets and tour data. |

## Gaps

- **ORM searches and writes**: `create`/`write`/`unlink`, `_search_can_access`,
  `_search_can_view`, `_search_user_favourite`, `_search_is_follower`,
  `_inverse_*` writes, `_set_viewed`, `_update_last_activity`,
  `_inverse_user_favourite` storage and the mail-thread hooks stay with the
  storage layer. The pure decisions around them are ported.
- **Mail delivery**: `_post_notification`, `_notify_get_email_from`,
  `_post_comment` and `forum.post.comment._notify_followers` need mail
  templates, `ir.mail_server`, `plaintext2html` and the mail gateway. The
  notification plans (subtype, template, subject, partners) are ported.
- **Headers repr**: `mail.thread._notify_by_email_get_base_mail_values` uses
  Python `ast.literal_eval`; no faithful pure JS equivalent is claimed.
- **HTML tools**: `tools.html2plaintext` (lxml) is injected into
  `computePlainContent`; `html_sanitize` is the caller's. `is_html_empty`,
  used by the create checks, is ported.
- **Search and rendering helpers**: `_search_render_results` of forum,
  post and tag, the JSON-LD collection page builder, the fuzzy search, the
  pager and all QWeb rendering.
- **Frontend DOM behavior**: validation-queue updates, accept-answer styling,
  favourite toggling, comment deletion dialogs, the intro cookie write, the
  spam preview and select-all, the editor instance itself, tours and assets.
- **Website and session plumbing**: `res.users.open_website_url`,
  `ir.http.get_frontend_session_info`, the website configurator menu, the
  website page tracking write, and the HTTP controllers themselves.