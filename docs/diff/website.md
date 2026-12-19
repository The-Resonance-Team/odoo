# Website (core)

## Scope

Odoo 20 `website` is the CMS foundation: page URL management, menus, SEO
metadata, publishing, visitors, languages, themes, redirects and the sitemap.
This slice ports its pure, DB-free decisions.

The rewrite adds `packages/addon-website`: one root entry point,
`packages/addon-website/index.ts`, with `lib/` private. Tests import only that
root file. `addon-website` is declared in tier 4 of
`.dependency-cruiser.cjs`: it sits above the base/mail/portal layer. The
stacked `xirothedev/wave41-portal` branch was not available on `origin`, so
this work is based on `origin/main` and imports no other addon yet.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-website` and unit-tested; it does
not mean the ORM wiring, views, data, controllers or DML around it are ported.
HTTP routing, ORM writes, mail and asset rendering are out of scope.

## Method mapping

### URL and domain helpers (`tools.py`, `website.py`, `odoo/tools/urls.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `distance` | `tools.py:12-47` | `distance` | **Ported**: limited Levenshtein-ish distance, -1 over the limit, symmetric; empty strings handled as in Odoo. |
| `similarity_score` | `tools.py:50-68` | `similarityScore` | **Ported**: set intersection minus distance and symmetric difference ratios. Empty inputs return -1 (Odoo divides by zero); noted in the doc comment. |
| `text_from_html` | `tools.py:70-95` | none | **Gap**: needs an HTML parser (lxml in Odoo). Page search takes plain text from the caller instead. |
| `images_from_html` | `tools.py:161-172` | none | **Out of scope**: HTML parsing and URL extraction for the editor. |
| `get_base_domain` | `tools.py:174-191` | `getBaseDomain` | **Ported**: netloc, optional www. strip. |
| `_is_dark_rgb`, `adapt_dark_palette_content` | `tools.py:98-159` | none | **Out of scope**: theme styling. |
| `add_form_signature`, `create_image_attachment` | `tools.py:193-229` | none | **Out of scope**: ORM and form hashing. |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py:20-80` | `urlJoin` | **Ported**: strict base/extra join, leading slash and control strip, repeated slash normalization, dot-segment rejection. |
| `_contains_dot_segments` | `odoo/tools/urls.py:7-11` | `containsDotSegments` | **Ported**: percent-decoded '.' and '..' segments. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_domain` | `118-119` | `websiteDomain` | **Ported**: website_id in [False, *ids]. |
| `_active_languages`, `_default_language` | `121-128` | `defaultLanguage` | **Ported** for `_default_language`: partner default when active, else first active. `_active_languages` is a search, out of scope. |
| `_onchange_language_ids` | `215-219` | `onchangeLanguageIds` | **Ported**: a removed default becomes the first language. |
| `_compute_menu` | `230-250` | none | **Out of scope**: prefetch, child cache update and menu assignment. The tree shape is ported on `website.menu`. |
| `_compute_blocked_third_party_domains` | `252-267` | `computeBlockedThirdPartyDomains` | **Ported**: custom list appended, comments dropped, `#ignore_default` replaces. |
| `_get_blocked_third_party_domains_list` | `269-270` | `getBlockedThirdPartyDomainsList` | **Ported**. |
| `_get_blocked_iframe_containers_classes` | `272-281` | `getBlockedIframeContainersClasses` | **Ported**: the five container classes. |
| `is_menu_cache_disabled` | `283-291` | `isMenuCacheDisabled` | **Ported** for the decision: record-like URL regex or group restriction. The search and cache are the caller's. |
| `_handle_domain`, `_normalize_domain_url` | `423-438` | `normalizeDomainUrl` | **Ported**: https prefix and trailing slash strip. |
| `_handle_homepage_url` | `440-444` | `normalizeHomepageUrl` | **Ported**. |
| `_check_domain` | `446-458` | `containsDotSegments` | **Ported** for the dot-segment constraint; the URL-parse error is a **Gap** (parsing is not validated). |
| `_check_homepage_url` | `460-464` | `validateHomepageUrl` | **Ported**: a truthy homepage URL starts with '/'. |
| `_ensure_default_website_consistency`, `unlink` | `466-534` | none | **Out of scope**: ORM writes, xmlids and bus notifications. |
| `_idna_url` | `541-542` | `idnaUrl` | **Ported**: lowercased base domain, www stripped, ASCII form. |
| `_is_indexable_url` | `544-560` | `isIndexableUrl` | **Ported**: identity of the IDNA domains. |
| Configurator (`_api_rpc` … `configurator_addons_apply`) | `562-1292` | none | **Out of scope**: IAP calls, rendering, attachments. |
| `_bootstrap_homepage` | `1294-1333` | none | **Out of scope**: ORM creation and menu copy. |
| `_get_scss_exports`, font helpers | `1335-1358` | none | **Out of scope**: asset compilation. |
| `copy_menu_hierarchy`, `new_page` | `1360-1450` | none | **Out of scope**: ORM copy and create. Their URL part uses `getUniquePath`/`getUniqueKey`. |
| `get_unique_path` | `1452-1476` | `getUniquePath`, `normalizeUrlForUniquePath` | **Ported**: NFKD and combining-mark strip, counter suffix. |
| `_is_tracking_enabled` | `1478-1483` | `isTrackingEnabled` | **Ported**: bots never tracked, views/pages follow `track`. |
| `_get_plausible_script_url`, `_get_plausible_server`, `_get_plausible_share_url` | `1485-1495` | `DEFAULT_PLAUSIBLE_SCRIPT_URL`, `DEFAULT_PLAUSIBLE_SERVER`, `getPlausibleShareUrl` | **Ported** for the defaults and URL composition; the config-parameter read is the caller's. |
| `get_unique_key` | `1497-1520` | `getUniqueKey` | **Ported**: website prefix, module prefix, counter suffix; the website domain filter is the caller's. |
| `search_url_dependencies` | `1522-1593` | none | **Out of scope**: ORM search across HTML fields. |
| `_force`, `viewref`, `_render_template`, `is_view_active`, `pager` | `1594-1705` | none | **Out of scope**: request/session, ORM and rendering. |
| `is_public_user` | `1599-1601` | `isPublicUser` | **Ported**: user equals the website public user. |
| `rule_is_enumerable` | `1707-1733` | `isRuleEnumerable` | **Ported**: GET/http/public/website, generators, converter for mandatory positional params. |
| `_enumerate_pages` | `1734-1883` | `pageSitemapEntry`, `sitemapPriority`, `normalizeSitemapUrl`, `controllerUrlMatches` | **Ported** for the page entry (homepage skip, priority, lastmod), URL normalization and controller query filtering. Routing map iteration, converter generation and SQL are out of scope. Callable dedup by unwrapped function identity is not ported (JS functions have no `functools.partial`/`MethodType` distinction). |
| `get_website_page_ids`, `_get_website_pages` | `1885-1926` | `getMostSpecificPages` | **Ported** for the most-specific selection (website_page.py) ; ACL and search are out of scope. |
| `search_pages` | `1928-1935` | none | **Out of scope**: enumerate + slugify. |
| `check_existing_page` | `1937-1982` | none | **Out of scope**: routing match, ORM search and rewrite lookup. |
| `get_suggested_controllers` | `1984-1994` | none | **Out of scope**: actions and translations. |
| `image_url` | `1996-2001` | `imageUrl` | **Ported**: sha512 of write_date, first 7 hex chars, optional size. |
| `get_cdn_url` | `2003-2013` | `getCdnUrl` | **Ported**: first matching filter joins the CDN base. |
| `get_client_action_url` | `2021-2029` | `getClientActionUrl` | **Ported**: query parameters in insertion order. |
| `_get_canonical_url` | `2044-2053` | `canonicalPath` | **Ported** for the homepage-to-'/' decision; the localized URL itself is http_routing and out of scope. |
| `_is_canonical_url` | `2055-2067` | `isCanonicalUrl` | **Ported** as the exact comparison; the quotable-character caveat is documented. |
| `_get_html_fields`, snippet asset methods | `2069-2176` | none | **Out of scope**: SQL and asset rendering. |
| Search scopes and helpers | `2178-2610` | `searchStrategy`, `headerSearchScope`, `websiteSearchDomain`, `findSearchMatches` (`website_page.py`) | **Ported** for the strategy threshold and header scope selection; the fuzzy SQL queries are out of scope. |
| `_allConsentsGranted` | `2617-2630` | `allConsentsGranted` | **Ported**: no cookie bar or optional cookie allowed. |
| `is_reachable` | `2632-2637` | `isReachableMenu` | **Ported**: visible, not /, empty, #, /? or /#. |
| `_should_remove_third_party_trackers` | `2651-2655` | `shouldRemoveThirdPartyTrackers` | **Ported**. |
| `_remove_third_party_trackers` | `2657-2680` | `removeThirdPartyTrackers` | **Ported**: src moved to data-nocookie-src and set to about:blank, approval flag. |
| `_is_tag_domains_watchlisted` | `2682-2696` | `isTagDomainsWatchlisted` | **Ported**: exact host or subdomain, www. ignored. |
| `_is_tag_classes_watchlisted` | `2697-2699` | `isTagClassesWatchlisted` | **Ported**. |
| `_control_third_party_trackers_in_html` | `2639-2649` | none | **Out of scope**: lxml parsing and serialization. |
| `_prepare_jsonld_vals` | `2704-2715` | `prepareOrganizationJsonld` | **Ported**. |

### `website.page` (`models/website_page.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_parent_ids` | `72-80` | `computeParentIds` | **Ported** decision: circular hierarchy detected, parents from root to direct parent. The write is out. |
| `_compute_is_homepage` | `83-87` | `computeIsHomepage` | **Ported**: homepage URL, or '/' for a page of the website when there is no homepage URL. |
| `_compute_visible`, `_compute_website_url` | `89-92, 103-106` | none | **Out of scope**: trivial field computes. |
| `_compute_can_publish` | `108-115` | none | **Gap**: the designer group decision is left to the caller. |
| `_get_most_specific_pages` | `117-138` | `getMostSpecificPages` | **Ported**: URL order, website-specific first, unique-key generic pages. |
| `copy_data`, `clone_page`, `unlink` | `140-189` | none | **Out of scope**: ORM copy/unlink and menus. |
| `_handle_url_update` | `190-214` | `planUrlUpdate` | **Ported** decision: unique path, homepage follows the old URL in the default language. Writes are out. |
| `_update_field_translations`, `write` | `216-266` | `planVisibilityWrite` | **Ported** for the visibility/group decision; slugify, translations and writes are out. |
| `get_website_meta` | `268-270` | `getWebsiteMeta` | **Ported** through the SEO helpers; the view delegation is out. |
| `_search_get_detail` | `273-310` | `pageSearchAccess`, `websitePageSearchDetail` | **Ported** for the access reinforcement and mapping; the SQL domain and sudo search are out. |
| `_search_fetch` | `311-357` | `matchesPageSearch`, `isPageSearchCandidate` | **Ported** for the text and ACL filters; ordering, pagination and the view search are out. |
| `_get_response` | `375-418` | `shouldServePage` | **Ported** decision: designer or visible, and website page or most specific view. Rendering is out. |
| `_get_page_info` | `420-454` | `matchPageInfo` | **Ported** decision: direct case-insensitive URL match (website_id asc, NULLs last), then translated URL. The JSONB SQL and `request` are out. |

### `website.menu` (`models/website_menu.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_field_is_mega_menu` | `47-49` | none | **Out of scope**: trivial field compute (mega menu content truthiness). |
| `_inverse_field_is_mega_menu` | `51-60` | `planMegaMenuWrite` | **Ported** decision: render the default template, clear, or nothing. Rendering is out. |
| `_compute_display_name` | `62-71` | `computeMenuDisplayName` | **Ported**: website suffix in multi-website display. |
| `_compute_url` | `73-78` | `computeMenuUrl` | **Ported**: # for mega menus and containers, page URL, manual URL, # fallback. |
| `_inverse_url` | `80-131` | `resolveMenuUrlInput` | **Ported** decision: anchor handling (referer prefix), page link, controller/external manual link, internal page URL rewrite. Searches and writes are out. |
| `_search_url` | `134-141` | `searchMenuUrl` | **Ported** decision: # values and negative operators delegate, else OR on page/manual URL. |
| `_validate_parent_menu` | `143-171` | `validateMenuHierarchy` | **Ported**: depth > 2, mega menu parent/child, container as submenu. Odoo test: `test_menu.py:test_07_menu_hierarchy_validation`. |
| `_validate_mega_menu_content` | `173-180` | `hasMegaMenuBranding` | **Ported**: ` data-oe-model=` presence. |
| `create`, `write`, `unlink`, `_unlink_except_master_tags` | `182-254` | none | **Out of scope**: ORM, multi-website duplication and cache invalidation. |
| `_compute_visible` | `256-273` | `computeMenuVisible` | **Ported** decision: internal users see all, page/controller page visibility and view handling for others. |
| `_clean_url` | `275-284` | `cleanMenuUrl` | **Ported**: mailto, leading slash, #top/#bottom kept. Odoo test: `test_menu.py` `_clean_url` anchors. |
| `_is_active` | `286-341` | `isMenuActive` | **Ported**: unslug path, exact page path, query subset, domain, child match, mega never active. Odoo test: `test_menu.py:test_06_menu_active`. |
| `get_tree` | `343-366` | `buildMenuTree` | **Ported**: fields, children and homepage flag. |

### SEO and structured data (`models/mixins.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_is_seo_optimized` | `33-36` | `computeIsSeoOptimized` | **Ported**. |
| `_default_website_meta` | `37-69` | `defaultWebsiteMeta` | **Ported**: title prefix, og:url join, logo/social image, twitter card. |
| `get_website_meta` | `71-97` | `getWebsiteMeta`, `stripUrlOrigin` | **Ported**: custom title/description/image, origin strip, root join, twitter image mirror. |
| `_get_website_meta_translations` | `99-131` | none | **Out of scope**: SQL and per-request cache. |
| `get_website_meta_i18n_value` | `133-143` | `getWebsiteMetaI18nValue` | **Ported** decision: '' without lang/field, raw value when not translated, translation otherwise. |
| `_get_jsonld_dict`, `_get_breadcrumb_items` | `313-323, 346-354` | none | **Out of scope**: environment and record lookups; their base values are inputs of `buildJsonld`. |
| `_render_jsonld` | `325-344` | `buildJsonld`, `renderJsonld` | **Ported**: falsy schemas dropped, breadcrumb appended above one item, scriptsafe JSON. |
| `_build_breadcrumb_jsonld` | `356-377` | `buildBreadcrumbJsonld` | **Ported**: positions from 1, absolute items. |
| `_build_collectionpage_jsonld_vals`, `_build_listitem_jsonld_vals` | `379-426` | none | **Gap**: pure record shaping, not ported in this slice. |
| `_build_postaladdress_jsonld_vals` | `428-447` | `buildPostalAddressJsonld` | **Ported**: filled fields only, {} when empty. |
| `_to_iso_datetime` | `449-466` | `toIsoDatetime` | **Ported**: UTC seconds for datetimes, date strings kept, null otherwise. |

### Publishing (`models/mixins.py`, `models/website_page_properties.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_is_published` | `483-484` | `defaultIsPublished` | **Ported**: false. |
| `_get_extra_tracking_values` | `157-166` | none | **Gap**: small mapping, not ported. |
| `website_publish_button` | `599-604` | `websitePublishButtonValue` | **Ported** decision: flip the value; the write is out. |
| `create` | `609-628` | `planPublishCreate` | **Ported** decision: access error, archived unpublished, scheduled unpublished. ORM is out. |
| `write` | `629-664` | `checkPublishWrite`, `planPublishWrite` | **Ported** decision: publish right, publish clears schedule, archive and schedule unpublish. ORM is out. |
| `_finalize_publication` | `676-783` | `shouldFinalizePublication`, `finalizePublicationWrite` | **Ported** decision: newly published records get a date and lose the schedule. Mail notifications are out. |
| `_compute_can_publish` | `785-796` | none | **Gap**: ACL-dependent capability, not ported. |
| `_compute_website_published` | `816-822` | `computeWebsitePublished` | **Ported**. |
| `_search_website_published` | `828-839` | `searchWebsitePublishedDomain` | **Ported**: in [True] only, website-scoped when a website is set. |
| `_cron_publish_scheduled_pages`, `_manage_next_scheduled_action` | `489-597` | none | **Out of scope**: cron and ORM. |
| `_compute_menu_ids`, inverses, related computes | `website_page_properties.py:47-106, 245-289` | none | **Out of scope**: ORM writes, menus and redirects. |
| `_get_menu_domain` | `website_page_properties.py:30-45` | `getMenuLookup`, `getMenuDomain` | **Ported**: website and main-menu scope, page id or URL. |
| `_compute_is_homepage` (base) | `website_page_properties.py:108-116` | `computeIsHomepageProperties` | **Ported**: homepage URL or '/'. |
| `_update_homepage`, `_inverse_is_homepage` | `website_page_properties.py:119-130, 238-243` | `planHomepageUpdate` | **Ported** decision: write the URL when the homepage is not '/', clear otherwise, no change for '/'. |
| `_compute_can_publish` (properties) | `website_page_properties.py:132-149` | `computeCanPublishProperties` | **Ported**: always false for views, the target value otherwise. |
| `_compute_is_published` (properties) | `website_page_properties.py:150-174` | `computeIsPublishedProperties` | **Ported**: view visibility, target field, else false. |
| `_is_ir_ui_view_unpublished`, `_is_ir_ui_view_published` | `website_page_properties.py:179-187` | `isIrUiViewUnpublished`, `isIrUiViewPublished` | **Ported**. |
| `_compute_url_in_website_default_lang`, `_compute_is_homepage` (page) | `website_page_properties.py:223-236` | `computeIsHomepagePage` | **Ported** for the homepage comparison in the default language; the translation read is the caller's. |

### `website.visitor` (`models/website_visitor.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_access_token` | `34-56` | `getAccessToken`, `pythonRepr` | **Ported**: partner id when logged in, else sha1(repr((remote_addr, user agent, sid)))[:32]. |
| `_compute_partner_id` | `92-103` | `computePartnerId` | **Ported**: a 32-char token is anonymous, otherwise the id. |
| `_compute_email_phone`, `_compute_page_statistics`, `_get_visitor_statistics`, `_compute_last_visited_page_id` | `105-179` | none | **Out of scope**: read_group and partner search. |
| `_compute_time_statistics` | `181-184` | `computeTimeStatistics` | **Ported** decision: connected under five minutes. `_format_time_ago` is injected. |
| `_check_for_message_composer`, `_prepare_message_composer_context` | `186-197` | `checkForMessageComposer`, `prepareMessageComposerContext` | **Ported**. |
| `action_send_mail` | `199-218` | none | **Out of scope**: mail composer action. |
| `_upsert_visitor` | `220-299` | `shouldIncrementVisitCount` | **Ported** for the visit counter decision (> 8 hours). The SQL upsert is out. |
| `_merge_visitor`, `_cron_unlink_old_visitors`, SQL updates | `301-373` | `inactiveVisitorsDomain`, `shouldIncrementVisitCount` | **Ported** for the inactivity domain and visit decision; the ORM/SQL is out. |
| `_get_visitor_timezone` | `375-382` | `getVisitorTimezone` | **Ported**: valid cookie, else user timezone when logged, else none. |

### Languages, settings and request (`models/res_lang.py`, `res_config_settings.py`, `ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_frontend` | `res_lang.py:18-54` | `assignHreflangs` | **Ported** for the hreflang assignment (group shortening, es_419 special case); the LangDataDict is out. |
| `write`, `action_activate_langs` | `res_lang.py:11-16, 56-65` | none | **Out of scope**: constraint and wizard action. |
| `_onchange_language_ids` | `res_config_settings.py:187-196` | `resConfigOnchangeLanguageIds` | **Ported**: fallback default, removed default, count. |
| `_onchange_shared_key` | `res_config_settings.py:117-125` | `parsePlausibleShareUrl` | **Ported**: auth key from the query, site from the last path segment. |
| `_compute_auth_signup_uninvited` | `res_config_settings.py:140-147` | `authSignupUninvited` | **Ported**: 'b2b' fallback. |
| Other settings computes/inverses/actions | `res_config_settings.py:12-116, 127-186, 198-269` | none | **Out of scope**: related fields, writes and window actions. |
| `_auth_method_public` | `ir_http.py:170-182` | `getPublicUserForAuth` | **Ported** decision: session user, website public user, default public user. |
| `_match` (`get_current_website_id`) | `ir_http.py:184-214` | `getCurrentWebsiteId` | **Ported**: forced website wins when valid, unknown forced website dropped, context website next. |
| `_get_default_lang` | `ir_http.py:274-279` | `getDefaultLang` | **Ported**: website default language, base fallback. |
| `_is_allowed_cookie` | `ir_http.py:427-447` | `isAllowedCookie` | **Ported** decision: no bar allows, optional entry decides, legacy cookie cleared. |
| `_serve_page`, `_serve_redirect` | `ir_http.py:287-330` | `findServedRedirect` | **Ported** for the redirect candidate decision (types, accepted URLs, website, url_from desc). HTTP redirects and rendering are out. |
| `routing_map`, `_url_for`, `_generate_routing_rules`, `_pre_dispatch`, `_frontend_pre_dispatch`, error handlers, session info | `ir_http.py:42-268, 361-425` | none | **Out of scope**: HTTP routing, request and session. |
| `_get_visitor_from_request` | `ir_http.py:449-488` | none | **Out of scope**: request, ORM and locking; `getAccessToken` covers the token. |
| `ModelConverter.to_url`, `generate` | `ir_http.py:490-507` | none | **Out of scope**: routing and ORM search. |

### Views and themes (`models/ir_ui_view.py`, `models/theme_models.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_template_domain` | `ir_ui_view.py:394-406` | `getTemplateDomain` | **Ported**: website filter on (False, current). |
| `_get_template_order` | `ir_ui_view.py:432-435` | `getTemplateOrder` | **Ported**. |
| `_handle_visibility` | `ir_ui_view.py:435-480` | `handleVisibility` | **Ported** decision: designer bypass, connected/public, password unlock, other visibility access. Crypt and session are the caller's. |
| `get_default_lang_code` | `ir_ui_view.py:488-494` | `getDefaultLangCode` | **Ported**. |
| Other view save/embedded/translation methods | `ir_ui_view.py:43-390, 408-431, 482-486, 496-770` | none | **Out of scope**: ORM save, rendering and translations. |
| `_toggle_asset`, `_toggle_view` | `theme_models.py:332-368` | `toggleAssetDecision`, `toggleViewDecision` | **Ported** decisions: theme records always written, unchanged non-theme records without a specific copy skipped. Writes are out. |
| `enable_view` | `theme_models.py:378-389` | `enableViewTargets` | **Ported**: header/footer/header-width exclusivity. |
| `set_page_option` | `theme_models.py:395-411` | `setPageOptionTarget` | **Ported** decision: homepage page of the website, '/' fallback. Write is out. |
| `_reset_default_config`, `_post_copy`, theme write | `theme_models.py:273-330, 413-457` | none | **Out of scope**: asset customization and ORM writes. |
| `_check_module_xor_page_view` | `website_configurator_feature.py:27-31` | `validateFeatureSelection` | **Ported**: exactly one of module and page view. |

### Redirects (`models/website_rewrite.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_is_url_from_exist` | `79-92` | `computeIsUrlFromExist` | **Ported** decision: page with the exact URL, else route on the stripped URL. Searches are out. |
| `_check_url_to` | `100-138` | `validateRewrite` | **Ported**: empty target, # URL, same base URL, leading slash, params both ways, '/', existing route, invalid route (passed in). Odoo test: `test_redirect.py:test_01_website_redirect_validation`. |
| `_compute_display_name` | `140-143` | `computeRewriteDisplayName` | **Ported**. |
| `_generate_name` | `145-149` | `generateRewriteName` | **Ported**: '<url> not found' or '<from> to <to>'. |
| `create` | `151-164` | `defaultRedirectType` | **Ported** decision: 404 without target, 301 with. ORM and routing invalidation are out. |
| `write`, `unlink`, `_invalidate_routing` | `166-187` | `rewriteNeedsRoutingInvalidation` | **Ported** decision: 308/404 before or after. Cache invalidation is out. |
| `_onchange_route_id`, `refresh_routes`, `get_import_templates`, `website.route._refresh` | `23-50, 95-98, 189-197` | none | **Out of scope**: routing map and actions. |

### Sitemap controller (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sitemap_index` | `163-181` | `sitemapIndexLoc` | **Ported** decision: '/' when a published homepage page exists, else the first reachable menu URL, query-filtered. Odoo test: `test_sitemap.py:test_enumerate_pages_homepage_filtering` covers the homepage enumeration. |
| `sitemap_xml_index` | `408-470` | `planSitemapChunks`, `isSitemapCacheValid`, `sitemapBaseUrl` | **Ported** decisions: 45000 locations per file, 12-hour cache, md5[:8] of the URL root. Attachments, rendering and HTTP are out. |
| `robots` | `388-396` | none | **Out of scope**: template rendering; `_get_allowed_robots_routes` is a **Gap**. |
| `llms_txt` | `398-406` | none | **Out of scope**: response rendering. |

### Other reference models

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website_technical_page._get_static_routes` | `models/website_technical_page.py:32-67` | none | **Gap**: pure route metadata selection, not ported in this slice. |
| `website.controller.page` computes | `models/website_controller_page.py` | none | **Out of scope**: URL routing pages and ORM. |
| `res.company.website_id`, `res.partner.google_map_*`, `res.users.website_id` | `models/res_company.py`, `res_partner.py`, `res_users.py` | none | **Out of scope**: ORM relations, ACL and Google Maps URL calls. |

## Deviations and gaps

- `similarityScore` returns -1 for an empty string where Odoo raises
  `ZeroDivisionError`; callers exclude empty inputs.
- `matchPageInfo` implements the SQL `=ilike` pattern (case-insensitive, `%`
  and `_` wildcards, backslash escape) and the website_id ascending order with
  NULLs last. The JSONB translated-URL query is replaced by the caller's
  translation map.
- `renderJsonld` returns equivalent JSON with Python's separator spacing and
  script-safe escapes; Python-specific values (datetimes) are converted by the
  caller, e.g. with `toIsoDatetime`.
- The sitemap callable deduplication is not ported: it unwraps
  `functools.partial` and bound methods, notions that do not exist in JS.
- `text_from_html`, `images_from_html` and the lxml-based tracker control are
  gaps: no HTML parser is pulled into this pure package.
