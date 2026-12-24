# website_slides_forum

## Scope

Pure, database-free ports of Odoo 20 `website_slides_forum` bridge behavior
(`odoo-old/addons/website_slides_forum`, pinned `67611077d3ee`).

The addon links `slide.channel` courses to `forum.forum`. This package ports
the access-grant decision for linked channels, the forum/channel field computes,
the channel/forum privacy write plan, the forum redirect action payload, and the
profile-parameter patch. ORM recordsets, access enforcement, search domains,
actions, env refs, HTTP routing, views, security and translations stay with the
caller.

## Method mapping

| Odoo method / symbol | Source lines | Rewrite entry point | Status / evidence |
| --- | --- | --- | --- |
| `forum.forum._compute_can_access` | `models/forum_forum.py:18-40` | `channelGrantsForumAccess`, `canAccessForumFromSlideChannels` | Ported, verified. `tests/forum.test.ts` asserts the officer shortcut and the published/visibility/member channel grant for the public/connected/members scenarios from `test_website_slides_forum.py`; `super()._compute_can_access()` fallback is not ported (caller defers when override returns false). |
| `forum.forum._search_can_access` | `models/forum_forum.py:42-57` | `forumAccessDomainFragment` | Ported, verified. `tests/forum.test.ts` asserts the officer/public/logged-in domain fragment; composition with `super()._search_can_access()` remains an ORM concern. |
| `forum.forum._compute_slide_channel_id` | `models/forum_forum.py:59-65` | `computeSlideChannelId` | Ported, verified. `tests/forum.test.ts` asserts first-channel selection and the empty case. |
| `forum.forum._compute_image_1920` | `models/forum_forum.py:67-71` | `computeForumImage` | Ported, verified. `tests/forum.test.ts` asserts channel-image inheritance only when the forum image is empty. |
| `slide.channel._forum_uniq` | `models/slide_channel.py:13-16` | `SLIDE_CHANNEL_FORUM_UNIQ` | Ported, verified. `tests/channel.test.ts` asserts the constraint name/message. |
| `slide.channel.action_redirect_to_forum` | `models/slide_channel.py:18-27` | `buildForumRedirectAction` | Ported, verified. `tests/channel.test.ts` asserts the action xmlid, view mode, context and forum domain; env xmlid resolution stays with the caller. |
| `slide.channel.create` | `models/slide_channel.py:29-33` | `FORUM_PRIVACY_ON_CHANNEL_CREATE` | Ported, verified. `tests/channel.test.ts` asserts the linked forum privacy value (`False`); record creation and `mail_create_nosubscribe` context are ORM concerns. |
| `slide.channel.write` | `models/slide_channel.py:35-46` | `planChannelForumWrites`, `FORUM_PRIVACY_ON_CHANNEL_UNLINK`, `SLIDES_OFFICER_GROUP_XMLID` | Ported, verified. `tests/channel.test.ts` asserts new-forum opening, old-forum lock on reassignment/unlink, same-forum/no-forum cases and the officer group xmlid; ORM write/super() stay with the caller. |
| `WebsiteSlidesForum._prepare_user_profile_parameters` | `controllers/main.py:12-24` | `prepareUserProfileForumPatch` | Ported, verified. `tests/profile.test.ts` asserts forum/no_forum patching and the no-channel-id no-op; HTTP request/env browsing and super() merge stay with the caller. |

## Gaps

- `forum.forum` field declarations and relations (`slide_channel_ids`,
  `slide_channel_id`, `visibility` related to channel, `image_1920` field)
  are schema/storage concerns, not pure helpers.
- `slide.channel` field declarations/relations (`forum_id`, `forum_total_posts`
  related) and the SQL uniqueness constraint enforcement are storage concerns;
  only the constraint metadata is exported.
- `forum.forum._compute_can_access` / `_search_can_access` defer to
  `super()` for forums not granted by linked slide channels; the base forum
  access rule is outside this addon.
- `slide.channel.create/write` ORM side effects (record creation, context,
  actual writes, `env.ref` resolution) are not ported; only the pure write plan
  is expressed.
- `action_redirect_to_forum` action-record resolution and `ensure_one()` are
  ORM/controller concerns; only the action payload is ported.
- Controller HTTP integration (`request.env`, channel browse, super() merge)
  is not ported; only the forum patch decision is expressed.
- Website builder/static template (`static/src/website_builder/slides_forum_page_option.xml`),
  views, security, demo data and translations are out of scope.
- Odoo integration tests (`tests/test_website_slides_forum.py`) require DB/ACL
  fixtures and were not executed; local tests verify the extracted pure decisions.
