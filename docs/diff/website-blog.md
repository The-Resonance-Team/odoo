# Website blog

## Scope

Odoo 20's `website_blog` addon holds the blog, tag and post models, the public
blog controllers, the website search integration, the blog snippet filter and
the frontend/blog-builder JavaScript. This slice ports the pure, database-free
behavior of those files into `packages/addon-website-blog`.

The package is a tier 1 addon in `.dependency-cruiser.cjs` (it imports no other
addon or pkg package; every port takes plain values). It has three public entry
points:

- `packages/addon-website-blog/index.ts`: the model behavior (`blog.blog`,
  `blog.post`, structured data, the snippet filter, `website` scopes and
  `website.visitor` statistics) plus the HTML/date helpers.
- `packages/addon-website-blog/listing.ts`: the blog controller listing and
  navigation decisions and the `blog.post` search detail.
- `packages/addon-website-blog/builder.ts`: the table of contents, dynamic
  snippet options and share links of the frontend JavaScript.

Its `lib/` is private and tests import only the entry point they exercise.

The storage already exists in
`packages/pkg-db/prisma/models/website_blog/website_blog.prisma` and
`sidecars.prisma` (`blog.blog`, `blog.post`, `blog.tag`,
`blog.tag.category`, the post/tag relation and the `website.track` sidecar,
including the two unique-name indexes). Storage is not behavior: this slice
adds the pure decisions and leaves every read and write to the caller.

Out of scope: QWeb views and templates, the `data/` XML, security, i18n,
static assets and SCSS, tours, the HTTP route layer, and ORM/DML. The
controller methods are mapped for their pure decisions only.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_blog/` unless stated otherwise). Line numbers
are that checkout's. Odoo test references are `addons/website_blog/tests/`.

"Ported" means the pure body is in `addon-website-blog` and unit-tested; it
does not mean the ORM wiring, searches, writes, requests, rendering or mail
sending around it are ported.

The repo convention applies throughout: Odoo naive datetimes are `Date`
values whose UTC fields carry the wall clock, Odoo `False` is `null`, and a
calendar date is a `'YYYY-MM-DD'` string.

## Method mapping

### `blog.blog` (`models/website_blog.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_sequence` | `31-32` | `computeDefaultSequence` (`lib/blog.ts`) | **Ported, verified**: the maximum sequence plus one, one for an empty search. The `search(order="sequence desc", limit=1)` is the caller's. Evidence: `tests/blog.test.ts` (derived; no Odoo test). |
| `_compute_website_url` | `45-50` | `computeBlogWebsiteUrl` | **Ported, verified**: `/blog/<slug>`; `ir.http._slug` is the caller's. Evidence: `tests/blog.test.ts`. |
| `_compute_blog_post_count` | `52-54` | `computeBlogPostCount` | **Ported, verified**: the length of `blog_post_ids`. Evidence: `tests/blog.test.ts`. |
| `write` (`active` propagation) | `56-65` | `planBlogActiveWrite` | **Ported, verified** for the plan: archiving or unarchiving a blog does the same to every post, `null` when `active` is absent. The `active_test=False` search and the post writes are the caller's. Evidence: `tests/blog.test.ts`. |
| `message_post` (subtype override) | `67-76` | `replySubtype` | **Ported, verified**: a reply whose parent subtype is the published message is posted as a note. The `mail.message.browse`, `env.ref` and ids are inputs; `super().message_post` is the caller's. Evidence: `tests/blog.test.ts`. |
| `all_tags` | `78-110` | `groupBlogTags` | **Ported, verified** after the SQL read: rows below `min_limit` are dropped, per-blog tags keep the SQL count-desc order, `join` returns the id-ordered union, and every requested blog gets an entry. The raw SQL, `cr.fetchall` and `BlogTag.browse` are the caller's. Evidence: `tests/blog.test.ts`. |
| `_prepare_jsonld_vals` | `112-125` | `buildBlogJsonLd` (`lib/structured-data.ts`) | **Ported, verified**: the Blog type, id, name, url, publisher id and the optional subtitle description. `get_base_url` and `_get_localized_absolute_url` are inputs. Evidence: `tests/structured-data.test.ts`. |
| `_get_breadcrumb_items` | `127-139` | `buildBlogBreadcrumbs` | **Ported, verified**: parent items, then "Blog Posts" at `/blog`, then the blog on a detail page. The parent mixin items and the translated label are inputs. Evidence: `tests/blog.test.ts`. |
| fields (`sequence`, `name`, `subtitle`, `active`, `content`, `blog_post_ids`, `blog_post_count`) | `34-43` | none | **Storage only**: the columns exist in `pkg-db`; no ORM field or compute wiring is ported. The `_order = 'name'` is likewise the query layer's. |
| `_name_uniq` of `blog.tag.category` and `blog.tag` | `143-146`, `160-163` | none | **Storage only**: both unique-name indexes exist in `pkg-db` (`blog_tag_category__name_uniq`, `blog_tag__name_uniq`); the error messages and the constraint trigger stay with the ORM. |

### `blog.post` (`models/website_blog.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_website_url` | `180-184` | `computeBlogPostUrl` (`lib/blog-post.ts`) | **Ported, verified**: `/blog/<blog slug>/<post slug>`; the slugs are inputs. Evidence: `tests/blog-post.test.ts`. |
| `_default_content` | `186-195` | `defaultBlogPostContent` | **Ported, verified**: the text section with the HTML-escaped placeholder. Evidence: `tests/blog-post.test.ts`, `tests/html.test.ts` for the escape. |
| fields and defaults (`name`, `author_id`, `author_avatar`, `author_name`, `active`, `blog_id`, `recommended_next_post_id`, `tag_ids`, `content`, `teaser`, `teaser_manual`, `visits`, `website_id`, `comment_count`) | `197-219` | none | **Storage only**: the columns exist in `pkg-db`; the defaults (current partner, first blog, `visits` 0, `active` true) and the related/compute fields are ORM wiring. `_default_content` is the one pure default ported above. |
| `_compute_comment_count` | `221-229` | `computeCommentCounts` | **Ported, verified** given the per-post counts: a post without comments counts zero. The `mail.message._read_group` and the portal fetch domain are the caller's. Evidence: `tests/blog-post.test.ts`. |
| `_compute_teaser` | `231-237` | `computeTeaser` | **Ported, verified**: the manual teaser wins, otherwise the first 200 characters of the plain content plus `'...'` (always appended). `text_from_html` is ported in `lib/html.ts` with a simplified tree. Odoo test: `test_website_blog_teaser_content` asserts `"Test Content..."`; the `test_teaser_manual` cases are covered with per-language values. Evidence: `tests/blog-post.test.ts`. |
| `_set_teaser` | `239-249` | `planTeaserWrite` | **Ported, verified** for the plan: when the english manual teaser is empty it is first filled with `''`, then the teaser is stored. `update_field_translations` and the write are the caller's. Evidence: `tests/blog-post.test.ts` (the translation flow of `test_teaser_manual` reflected as the source-empty decision). |
| `_check_for_action_post_publish` | `251-263` | `shouldNotifyPublishedPost` | **Ported, verified** for the decision: notify when (forced or published) and active and not yet published. `message_post_with_source`, the template and the subtype are the caller's. Evidence: `tests/blog-post.test.ts` (the future-publication flow of `test_website_blog_followers` is the surrounding write). |
| `create` | `265-266` | none | **Out of scope**: a context flag (`mail_create_nolog`) around the ORM create. |
| `write` | `268-272` | `computeBlogPostWriteValues` | **Ported, verified**: a strict `False` `active` also sets `is_published` false; any other value is passed through. The write is the caller's. Evidence: `tests/blog-post.test.ts`. |
| `_get_access_action` | `274-287` | `planAccessAction` | **Ported, verified** for the action choice: a share user without `force_website` on an unpublished post keeps the backend action, everybody else gets the website URL action. Choosing the user from `access_uid` and `super()` are the caller's. Evidence: `tests/blog-post.test.ts`. |
| `_notify_get_recipients_groups` | `289-299` | `applyPublishedRecipientGroups` | **Ported, verified**: on a published post every group data gets `has_button_access` true. Evidence: `tests/blog-post.test.ts`. |
| `_notify_thread_by_inbox` | `301-307` | `shouldNotifyThreadByInbox` | **Ported, verified**: comments are not tracked as needaction. Evidence: `tests/blog-post.test.ts`. |
| `_default_website_meta` | `309-320` | `buildBlogPostWebsiteMeta`, `extractCoverImage` (`lib/structured-data.ts`) | **Ported, verified**: the opengraph overrides (description, article type, dates, tags, cover image, title) and the meta description. `json_scriptsafe.loads` is `JSON.parse`; the cover image is `url(...)` stripped and quote-trimmed. Odoo test: `test_blog_social_image` covers the three cover formats. Evidence: `tests/structured-data.test.ts`. |
| `_mail_get_operation_for_mail_message_operation` | `322-330` | `overrideMailOperation` | **Ported, verified**: an external user creating a message while the comment option is off gets `write`; otherwise super applies (null). The website view active check is an input. Evidence: `tests/blog-post.test.ts`; the permission flow is `test_blog_post_comment_permissions`. |
| `_search_get_detail` | `332-382` | `blogPostSearchDetail`, `buildBlogPostDomain`, `groupTagIdsByCategory` (`listing.ts`) | **Ported, verified** for the resolved-id body: the domain (blog, per-category tag leaves, date window, publication state by designer group), the static search/fetch fields, mapping, icon, group name and sequence. `_unslug`, the user group and the translated group name are inputs. Odoo test: `TestBlogSearch` (same-category OR, cross-category AND, single tag) is reproduced through the domain. Evidence: `tests/blog-listing.test.ts`. |
| `_search_render_results` | `384-389` | `enrichBlogSearchResults` | **Ported, verified** given per-post extras: each result gains its tag names and image url. The `tag_ids.read` and `_get_image_url` are the caller's. Evidence: `tests/blog-post.test.ts`. |
| `_get_customer_portal_message_types` | `391-392` | `CUSTOMER_PORTAL_MESSAGE_TYPES` | **Ported, verified**: `['comment', 'email']`. Evidence: `tests/blog-post.test.ts`. |
| `_prepare_jsonld_vals` | `394-439` | `buildBlogPostJsonLd` | **Ported, verified**: BlogPosting type and id, headline, url, modified date (seconds ISO), publisher and blog ids, published date when set, keywords, teaser description, the cover-or-content image fallback, language, word count and the three author branches (website organization, other company, person). `_get_localized_absolute_url`, `_get_image_url`, `website_id.image_url` and `sudo()` are inputs. Odoo test: `test_blog_post_jsonld_image_from_content`. Evidence: `tests/structured-data.test.ts`. |
| `_get_breadcrumb_items` | `441-449` | `buildBlogPostBreadcrumbs` (`lib/blog.ts`) | **Ported, verified**: the blog crumbs (or plain parent items without a blog), then the post on a detail page. The `blog_id` context browse is the caller's. Evidence: `tests/blog.test.ts`. |
| `_get_jsonld_dict` | `451-468` | `jsonLdSchemaKinds` | **Partially ported**: the branching (detail appends the post; the index appends the current blog and the collection page when posts exist) is ported and tested. `_build_collectionpage_jsonld_vals` lives in `website` and stays a gap. Evidence: `tests/structured-data.test.ts`. |

### `website.track`, `website.visitor`, `res.partner`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website.track.blog_post_id` | `models/website_track.py:8-12` | none | **Storage only**: the sidecar column exists in `pkg-db`; the field declaration is ORM. |
| `website.visitor._compute_blog_post_statistics` | `models/website_visitor.py:21-27` | `computeBlogPostStatistics` (`lib/visitor.ts`) | **Ported, verified**: both the post ids and their count per visitor, zeros for a visitor without statistics. `_get_visitor_statistics` is the caller's. Evidence: `tests/visitor.test.ts`. |
| `res.partner.blog_post_ids` | `models/res_partner.py:8-10` | none | **Storage only**: an o2m field declaration; the relation is the `authorId` column in `pkg-db`. |

### `website.snippet.filter` (`models/website_snippet_filter.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_hardcoded_sample` | `12-58` | `blogPostSamples`, `mergeSamples` (`lib/snippet-filter.ts`) | **Ported, verified**: the six blog samples with their cover properties, names, subtitles and one-day-apart dates, and the modulo merge with the parent samples (later keys win). `fields.Date.today()` and the translations are inputs. Evidence: `tests/snippet-filter.test.ts`. |
| `default_get` | `60-63` | `computeFieldNames` | **Ported, verified**: with `field_names` present and the context model `blog.post`, the field list becomes `name,teaser,subtitle`; otherwise the parent defaults are returned unchanged. Evidence: `tests/snippet-filter.test.ts`. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_suggested_controllers` | `10-13` | `getSuggestedControllers` (`lib/website.ts`) | **Ported, verified**: appends the Blog controller tuple. The URL service is an input. Evidence: `tests/website.test.ts`. |
| `configurator_set_menu_links` | `15-34` | `planConfiguratorMenuLinks`, `buildBlogCreateValues`, `buildBlogMenuValues` | **Partially ported**: the blog create values, the menu values and the plan (first blog rewrites the existing `/blog` menu, the others create one) are ported and tested. The creates, writes and `super()` are the caller's. Evidence: `tests/website.test.ts`. |
| `_get_search_scopes` | `36-40` | `getSearchScopes` | **Ported, verified**: adds the `blogs` scope to the parent scopes. Evidence: `tests/website.test.ts`. |
| `_search_get_details` | `42-46` | `appendBlogSearchDetail` | **Ported, verified**: the blog post detail is appended for `blogs`, `blog_post` and `all`. Evidence: `tests/website.test.ts`. |

### Controllers (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_blog_post_per_page`, `_post_comment_per_page` | `23-24` | `BLOG_POST_PER_PAGE`, `POST_COMMENT_PER_PAGE` (`lib/navigation.ts`) | **Ported, verified** as the constants 12 and 10. Evidence: `tests/blog-listing.test.ts`, `tests/navigation.test.ts`. |
| `tags_list` | `26-33` | `toggleTagId`, `joinSlugs` | **Partially ported**: the toggle (remove when present, append otherwise, on a copy) and the comma join are ported and tested. `blog.tag.browse` and `ir.http._slug` are the caller's. Evidence: `tests/navigation.test.ts`. |
| `nav_list` | `35-54` | `groupPublishedDatesByMonth` | **Partially ported**: grouping by year with the month start/end server datetimes (the end is the start plus one month, day clamped). Babel month/year names and the timezone conversion are the caller's. Evidence: `tests/navigation.test.ts`, `tests/dates.test.ts`. |
| `_get_blog_post_search_options` | `56-64` | `getBlogPostSearchOptions` | **Ported, verified**: the fuzzy flag inversion, the string blog id or null, the comma-joined tag ids (empty string when none), the date bounds and the state. Evidence: `tests/blog-listing.test.ts`. |
| `_prepare_blog_values` | `66-171` | `buildBlogPostDomain`, `filterTruthyIds`, `planTagSlugRedirect`, `computeBlogStateCounts`, `computeBlogPagerOffset`, `computeBlogSearchLimit`, `buildBlogIndexPagerArgs`, `groupTagsByCategory` | **Partially ported**: the domain build, the falsy tag-id filter, the self-healing tag slug redirect, the published/scheduled/unpublished counts, the 12-per-page offset and limit, the pager args and the tag grouping (categories and uncategorized tags sorted upper-case) are ported and tested. The search (`_search_with_fuzzy`), pager, prefetch, url building and render values are the caller's. Odoo test: `test_url_with_falsy_value` is the falsy id case. Evidence: `tests/blog-listing.test.ts`. |
| `sitemap_blog` | `178-190` | `sitemapBlogEntries` (`lib/navigation.ts`) | **Partially ported**: the `/blog` entry only with several blogs, one entry per blog and the plain substring match. The lazy search is the caller's. Evidence: `tests/navigation.test.ts`. |
| `blog` | `206-241` | `planBlogRouteRedirect` | **Partially ported**: the two redirect decisions in Odoo's order (a single blog redirects the index; a GET with several tags keeps the first). `QueryURL`, the search and the rendering are the caller's. Evidence: `tests/blog-listing.test.ts`. |
| `blog_feed` | `243-256` | `clampFeedLimit` | **Partially ported**: `min(int(limit), 50)`; the Atom template render is the caller's. Evidence: `tests/navigation.test.ts`. |
| `old_blog_post` | `258-260` | `oldBlogPostUrl` | **Ported, verified** for the target path; the 301 response is the caller's. Evidence: `tests/navigation.test.ts`. |
| `sitemap_blog_post` | `262-280` | `sitemapBlogPostEntries` | **Partially ported**: the canonical URL, the query match and the lastmod day (write date, else create date). The search is the caller's. Evidence: `tests/navigation.test.ts`. |
| `blog_post` | `282-334` | `selectNextPost`, `planBlogPostRedirect` (`lib/next-post.ts`) | **Partially ported**: the next-post selection (recommended post only when published and on this website or none, otherwise the wrapped next post, empty with one post) and the two redirects are ported and tested. The tag search, session `posts_viewed` visits and rendering are the caller's. Odoo test: `test_next_article` covers all four selection cases. Evidence: `tests/next-post.test.ts`. |
| `http.route` declarations | `192-204`, `242`, `257`, `261`, `281` | none | **Out of scope**: the HTTP routing layer. |

### Frontend and builder JavaScript

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `BlogTableOfContents.generateTOC` (levels) | `static/src/interactions/blog_table_of_contents.js:60-115` | `computeTocLevels` (`lib/toc.ts`) | **Ported, verified** for the display level: a level never grows by more than one from its ancestor heading. The DOM link creation, id assignment and interaction startup are out of scope. Evidence: `tests/toc.test.ts`. |
| `BlogTableOfContents.process` | `.../blog_table_of_contents.js:123-142` | `computeActiveTocTarget` | **Ported, verified**: the 50px probe, the first target above the top and the last passed offset; no activation on mobile or without targets. Offsets from `getBoundingClientRect` and `window` are inputs. Evidence: `tests/toc.test.ts`. |
| `refreshOffsets`, `activate`, `clear`, `onResize` | `.../blog_table_of_contents.js:117-121`, `144-156`, `158-167` | none | **Out of scope**: DOM measurement and class toggling. |
| `WebsiteBlog.setup` (sticky position) | `static/src/interactions/website_blog.js:32-40` | `computeStickyDefaultPosition`, `computeStickyTop` | **Partially ported**: 16 by default, 0 for the compact list and split grid views, minus the TOC offset when present, and the `position || defaultPosition` top. The DOM queries and the style write are the caller's. Evidence: `tests/toc.test.ts`. |
| `_adaptToHeaderChange` | `.../website_blog.js:134-142` | `computeAdaptedStickyPosition` | **Partially ported**: the default position plus the fixed header offset. The style set and content update are the caller's. Evidence: `tests/toc.test.ts`. |
| `onShareArticleClick` | `.../website_blog.js:95-120` | `buildShareUrl` (`lib/share.ts`) | **Partially ported**: the twitter text URL and the facebook/linkedin article URLs; google has no branch and yields an empty URL. The DOM title read and `window.open` are the caller's. Evidence: `tests/share.test.ts`. |
| `onNextBlogClick`, `onNextBlogKeydown`, `onBlogSheetTriggerClick`, `forumScrollAction` | `.../website_blog.js:50-92`, `122-127` | none | **Out of scope**: DOM classes, placeholder insertion, scrolling and navigation. |
| `_isCompactListOrSplitGridView`, `_hasBlogTableOfContent` | `.../website_blog.js:151-167` | none | **Out of scope**: DOM queries; their boolean results are inputs to the sticky helper. |
| `getHeadingId` | `static/src/website_builder/blog_post_page_option_plugin.js:13-20` | `parseHeadingId` | **Ported, verified**: the numeric id behind the prefix, 0 for foreign or missing ids. Evidence: `tests/toc.test.ts`. |
| `BlogPostPageOptionPlugin.assignHeadingIds` | `.../blog_post_page_option_plugin.js:67-95` | `assignHeadingIds` | **Ported, verified**: stale ids on non-headings removed, duplicate heading ids reassigned, missing ids continue the running maximum, anchors preserved or set to true. The DOM mutation is the caller's. Evidence: `tests/toc.test.ts`. |
| `normalize` | `.../blog_post_page_option_plugin.js:51-56` | none | **Out of scope**: DOM traversal. |
| `BlogPageOption` setup flag | `static/src/website_builder/blog_page_option_plugin.js:13-18` | `blogPageHasRecommendedNextPost` | **Ported, verified** as the boolean pass-through of the DOM query. Evidence: `tests/dynamic-snippet.test.ts`. |
| `SetRecommendedNextPostAction.getValue` | `.../blog_page_option_plugin.js:67-69` | `parseRecommendedNextPostId` | **Ported, verified**: `parseInt(dataset) || 0`. Evidence: `tests/dynamic-snippet.test.ts`. |
| `updateRecommendedNextPost`, `apply`, `clean` | `.../blog_page_option_plugin.js:58-78` | none | **Out of scope**: ORM write. |
| `floating_snippet_scope_providers` | `.../blog_page_option_plugin.js:22-33` | none | **Out of scope**: builder UI resources. |
| `BlogPostTagsOption` setup | `static/src/website_builder/blog_post_tags_option.js:9-17` | none | **Out of scope**: DOM dataset read. |
| `DynamicSnippetBlogPostsOption` predicates | `static/src/website_builder/dynamic_snippet_blog_posts_option.js:20-72` | `showPictureSizeOption`, `showTeaserOption`, `showDateOption`, `showCategoryOption`, `showNewTagOption`, `showHoverEffectOption`, `showCoverImageOption` (`lib/dynamic-snippet.ts`) | **Ported, verified**: every template-key predicate with its exact template list. The XML option templates are out of scope. Evidence: `tests/dynamic-snippet.test.ts`. |
| `DynamicSnippetBlogPostsOptionPlugin.getModelNameFilter`, `onSnippetDropped` | `.../dynamic_snippet_blog_posts_option_plugin.js:18-32` | `getModelNameFilter`, `snippetOptionKey` | **Ported, verified** for the model name and the option key choice (dynamic or carousel, dynamic first). The dependency call setting defaults is the caller's. Evidence: `tests/dynamic-snippet.test.ts`. |
| `DynamicSnippetBlogPostsCarouselOption` | `.../dynamic_snippet_blog_posts_carousel_option.js:1-13` | none | **Out of scope**: subclass registration. |
| `BlogSearchbarOptionPlugin` resources | `static/src/website_builder/blog_searchbar_option_plugin.js:8-24` | `BLOG_SEARCHBAR_ORDER_BY_ITEMS` | **Ported, verified**: the two date orderings bound to the blogs search option. Evidence: `tests/dynamic-snippet.test.ts`. |
| `AuthorAvatarSyncPlugin` mutation handlers | `static/src/website_builder/author_avatar_sync_plugin.js:13-32` | `computeAuthorAvatarUrl` (`lib/blog-post.ts`) | **Partially ported**: the avatar image path is ported. The mutation filtering, dom-reference map and DOM src write are the caller's. Evidence: `tests/blog-post.test.ts`. |
| `new_content.js` systray item | `static/src/js/systray_items/new_content.js` | none | **Out of scope**: backend UI. |

### Data, views and assets

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `views/`, `data/*.xml`, `security/`, `i18n/`, `static/src/**/*.xml`, `static/src/**/*.scss`, `static/tests/`, `static/src/tours/`, `README.md` | none | **Out of scope**: QWeb views and templates, seed/demo data, access rules, translations, assets, tours and tests that drive a browser. |

## Gaps

- **ORM layer**: compute/store/depends/precompute wiring, recompute triggers, `create`/`write`/`default_get`, related fields, `update_field_translations`, the mail followers and notification sending, and `message_post_with_source` rendering are not ported. The pure decisions they call are.
- **Content sanitizer and field guard**: the `content` fields' sanitizer override (`sanitize_overridable`, attributes/forms) and the `ir.model.fields` unlink guard asserted by `test_cannot_delete_field_used_in_website_blog` belong to the website/ir.model layers and are not in this addon's port.
- **HTTP controllers**: the `http.route` layer, `QueryURL` serialization, request and session (`posts_viewed`, `touch`), the pager, prefetch, fuzzy search (`_search_with_fuzzy`), template rendering and the actual redirect responses. Only the decisions are ported.
- **Website search integration**: `_search_with_fuzzy`, the `_search_render_results` reads (`tag_ids.read`, `_get_image_url`) and the website domain are the caller's; the port takes their results.
- **Website mixins**: `get_base_url`, `_get_localized_absolute_url`, `_get_image_url`, `website_id.image_url`, `website_domain` and `_build_collectionpage_jsonld_vals` stay with the `website` package; the port takes plain values.
- **Mail**: recipient group construction, subtype records, message posting and inbox tracking are the mail package's; the port only decides the overrides.
- **Statistics read**: `website.visitor._get_visitor_statistics` and the SQL of `blog.blog.all_tags` are the caller's; only the folding of their rows is ported.
- **Locale and timezone**: `nav_month`'s babel month/year names and the user-timezone conversion of `read_group` are not ported; the port works on the already-grouped UTC month starts and the caller formats them.
- **Feed**: the Atom template of `blog_feed` and the post search are not ported; only the limit clamp is.
- **Comments pager**: `_post_comment_per_page` is ported as a constant; the comment pager and mail thread rendering are not.
- **Mail thread attributes**: `_CUSTOMER_HEADERS_LIMIT_COUNT`, `_mail_post_access` and the track field name are class configuration for the mail/website layers and are not ported.
- **Frontend interactions**: the DOM generation and event wiring of the table of contents, the sticky style application, next-post scroll and navigation, share window opening, the bottom sheet, and the builder ORM writes and avatar DOM sync.
- **Translations**: every label and message is the English source string; the `_()`/`_lt()` wrappers are the caller's.

## Verified versus unknown

**Verified** by `packages/addon-website-blog/tests/` (86 tests across 15 files):
the Odoo test expectations of `test_website_blog_teaser_content`
(teaser text), `test_blog_post_jsonld_image_from_content` (image fallback),
`test_blog_social_image` (the three cover formats), `TestBlogSearch`
(same-category OR, cross-category AND, single tag) and `test_next_article`
(all four next-post cases), plus the derived cases for every ported helper:
domains, tag grouping, counts, paging, redirect plans, breadcrumbs, JSON-LD,
snippet samples, visitor statistics, TOC ids/levels/active target/sticky
position, share URLs and dynamic snippet predicates. Expected values are
transcribed from the Odoo source or asserted by the cited Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: the ORM compute/store wiring and recompute triggers; database
collation behind tag and name searches; multi-record recordsets and batching;
translations; the user timezone of archive grouping; fuzzy-search scoring and
ranking; HTML parsing edge cases (the port's tag scanner is not lxml);
`urljoin` corner cases for unusual image sources; browser measurement and
event behavior; and every controller or builder side effect listed in Gaps.
