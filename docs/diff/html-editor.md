# HTML editor

## Scope

Odoo 20 `html_editor` is the WYSIWYG editor: a Python addon with history,
QWeb field converters, attachment/media helpers, an svg shape controller and
collaboration channels, plus a large OWL/DOM JavaScript client.

This slice ports the pure, database-free behavior into
`packages/addon-html-editor`. The package has two entry points:
`index.ts` for the server-side Python helpers and `client.ts` for the
browser-side JavaScript utilities that take plain values. Implementation lives
in `lib/` and is private; tests import only the entry points. It sits in
**tier 1** of `.dependency-cruiser.cjs` because it imports no addon and no
`pkg-*`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/html_editor/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-html-editor` and unit-tested
(299 tests in 23 files, `bun check` clean); it does not mean the ORM, bus, DOM,
browser services, assets, QWeb rendering, controllers or DML around it are
ported. Recordsets, elements, events and services are replaced by plain
values (tag names, class lists, strings, style maps, node shapes).

## Method mapping

### `models/diff_utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `OPERATION_SEPARATOR`, `LINE_SEPARATOR`, patch markers | `13-21` | `OPERATION_SEPARATOR`, `LINE_SEPARATOR`, `PATCH_OPERATION_*` | **Ported, verified** by the patch round-trips in `tests/diff.test.ts`. |
| `PATCH_OPERATIONS` | `23-27` | `PATCH_OPERATIONS` | **Ported, verified** through `generatePatch`. |
| `HTML_ATTRIBUTES_TO_REMOVE` | `29` | `HTML_ATTRIBUTES_TO_REMOVE` | **Ported**: the history attribute is stripped before diffing. |
| `HTML_TAG_ISOLATION_REGEX`, `ADDITION_COMPARISON_REGEX`, `DELETION_COMPARISON_REGEX`, `EMPTY_OPERATION_TAG`, `SAME_TAG_REPLACE_FIXER`, `UNNECESSARY_REPLACE_FIXER` | `30-39` | `HTML_TAG_ISOLATION_REGEX`, `EMPTY_OPERATION_TAG`, `SAME_TAG_REPLACE_FIXER`, `UNNECESSARY_REPLACE_FIXER` (addition/deletion patterns used inline) | **Ported, verified** through `generateComparison`. |
| `apply_patch` | `42-104` | `applyPatch` | **Ported, verified** by the Odoo patch cases in `tests/diff.test.ts`. |
| `generate_comparison` | `106-230` | `generateComparison` | **Ported, verified** by all `test_replace*`/`test_same_tag*` Odoo cases. |
| `_format_line_index` | `232-245` | internal `formatLineIndex` | **Ported** as a private helper. |
| `_patch_generator` | `247-298` | internal `patchGenerator` | **Ported, verified** through `generatePatch`. |
| `generate_patch` | `300-307` | `generatePatch` | **Ported, verified**: exact patch strings from the Odoo tests. |
| `_remove_html_attribute` | `309-316` | internal `removeHtmlAttributes` | **Ported** as a private helper. |
| `_indent` | `318-329` | `indentHtml` | **Ported**, but Odoo uses BeautifulSoup prettify; `indentHtml` is a pure one-space-per-depth approximation, so exact prettify whitespace is not guaranteed. |
| `generate_unified_diff` | `331-348` | `generateUnifiedDiff` | **Ported**, verified for the unified diff shape in `tests/diff.test.ts`; no Odoo test asserts the exact output. |

### `models/html_field_history_mixin.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_versioned_fields` | `21-27` | none | **Caller contract**: the caller supplies the versioned field names. |
| `_compute_metadata` | `29-41` | `computeHistoryMetadata` | **Ported, verified** in `tests/history.test.ts` (patch dropped, null history). |
| `create` | `43-46` | none | **Out of scope**: ORM create. |
| `write` (revision decision) | `48-112` | `recordFieldEdit`, `buildRevision`, `insertRevision`, `nextRevisionId` | **Ported, verified** for unchanged/changed values, id increments and the size cap. The ORM write, sanitize check and multi-record loop stay with the caller. |
| `html_field_history_get_content_at_revision` | `114-133` | `contentAtRevision` | **Ported, verified** by reconstructing the Odoo multi-revision chain. |
| `html_field_history_get_comparison_at_revision` | `135-150` | `comparisonAtRevision` | **Ported, verified**. |
| `html_field_history_get_unified_diff_at_revision` | `152-167` | `unifiedDiffAtRevision` | **Ported, verified**. |

### `tools.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `diverging_history_regex` | `18` | `DIVERGING_HISTORY_REGEX` | **Ported, verified** in `tests/history-divergence.test.ts`. |
| `handle_history_divergence` | `21-35` | none | **Gap**: it writes `vals`, adapts translated values and needs a record/env. |
| `_handle_history_divergence` | `38-85` | `historyCommitIds`, `lastHistoryCommitId`, `isHistoryDivergent`, `keepLatestHistoryCommit`, `htmlFieldWriteNotification` | **Ported, verified** for id parsing, divergence and keeping the latest id; the bus send and `ValidationError` are the caller's. |
| `normalize_icon_text` | `88-89` | `normalizeIconText` | **Ported, verified** (case and accent insensitivity). |
| `ICONS_INDEX` | `93-96` | `buildIconIndex` | **Ported, verified**: the icon catalogue is a plain input. |
| `translated_icon_tags` | `100-110` | `searchIcons` translated input | **Caller contract**: reading the po files and the language cache is the caller's; the normalized translated map is an argument. |
| `search_icons` | `113-128` | `searchIcons` | **Ported, verified** by the empty-needle, all-words and translated-tag Odoo cases. |

### `controllers/svg_utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_shape_svg` | `12-19` | none | **Gap**: file system access. |
| `update_svg_colors` | `21-63` | `parseSvgColorOptions`, `svgColorMapping`, `substituteSvgColors`, `updateSvgColors` | **Ported, verified** for palette splitting, hex/rgb(a) validation, `o-color-N` resolution through a callback, case-insensitive substitution and option passthrough. The asset bundle CSS lookup is the caller's. |
| `make_shaped_image` | `65-98` | none | **Gap**: image decoding, XML editing and binary composition. |

### `models/ir_qweb_fields.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `IrQweb._compile_directive_placeholder`, `_directives_eval_order` | `40-53` | none | **Out of scope**: QWeb compiler. |
| `IrQwebField.attributes` | `66-84` | `translationState` | **Ported, verified** for the translation state decision; placeholder and branding attributes are the caller's. |
| `IrQwebField.value_from_string` | `86-88` | `valueFromString` | **Ported, verified**. |
| `IrQwebField.from_html` | `90-92` | `textFieldValue` | **Ported, verified** (stripped text or false). |
| `IrQwebFieldInteger.from_html` | `100-104` | `parseIntegerValue` | **Ported, verified** in `tests/qweb-fields.test.ts`. |
| `IrQwebFieldFloat.from_html` | `112-117` | `parseFloatValue` | **Ported, verified**. |
| `IrQwebFieldMany2one.attributes` | `125-142` | `many2oneBrandingAttributes` | **Ported, verified** for id/model/allowreset/domain; the field domain description is the caller's. |
| `IrQwebFieldMany2one.from_html` | `144-163` | none | **Out of scope**: browses and writes the many2one record. |
| `IrQwebFieldContact.attributes`, `get_record_to_html` | `171-181` | none | **Gap**: options JSON and contact rendering. |
| `IrQwebFieldDate.attributes` | `189-209` | none | **Gap**: babel date formatting and locale data. |
| `IrQwebFieldDate.from_html` | `211-219` | `parseDateValue` | **Ported, verified** (format parsing, ISO date, false when empty). |
| `IrQwebFieldDatetime.attributes` | `227-251` | none | **Gap**: locale formatting and timezone display. |
| `IrQwebFieldDatetime.from_html` | `253-280` | `parseDatetimeValue` | **Ported, verified** for parsing and the user timezone to UTC conversion (`Intl` replaces `ZoneInfo`). |
| `IrQwebFieldText.from_html` | `288-290` | `htmlToText` | **Ported, verified** by the Odoo `TestHTMLToText` cases. |
| `IrQwebFieldSelection.from_html` | `298-307` | `parseSelectionValue` | **Ported, verified**. |
| `IrQwebFieldHtml.attributes` | `315-341` | `htmlFieldSanitizeAttributes` | **Ported, verified** for every sanitize/prevent-edition branch; group membership and `_check_sanitize_overridable` are callback inputs. |
| `IrQwebFieldHtml.from_html` | `343-349` | `htmlFieldContent` | **Ported, verified** (text then child markup, joined by newlines). |
| `IrQwebFieldImage.from_html` | `367-395` | `parseImageUrl` | **Ported, verified** for attachment id, model/id/field, redirect, local static and remote branches; reading the binary is the caller's. |
| `IrQwebFieldImage.load_local_url`, `load_remote_url` | `397-443` | none | **Gap**: file system, network and Pillow validation. |
| `IrQwebFieldMonetary.from_html` | `449-456` | `parseMonetaryValue` | **Ported, verified**. |
| `IrQwebFieldDuration.attributes`, `from_html` | `464-476` | `parseDurationValue` (from_html) | **Ported, verified** for the float value; the branding attribute is the caller's. |
| `html_to_text` | `478-519` | `htmlToText` | **Ported, verified** by all Odoo `TestHTMLToText` expectations. |
| `_PADDED_BLOCK`, `_MISC_BLOCK` | `521-527` | internal block sets | **Ported** as private constants. |
| `_collapse_whitespace`, `_realize_padding`, `_wrap`, `_element_to_text` | `529-581` | internal helpers | **Ported** as private helpers, verified through `htmlToText`. |

### `models/ir_attachment.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SUPPORTED_IMAGE_MIMETYPES` | `9-17` | `SUPPORTED_IMAGE_MIMETYPES`, `isSupportedImageMimetype` | **Ported, verified** in `tests/attachments.test.ts`. |
| field declarations | `23-26` | none | **Out of scope**: schema. |
| `_compute_local_url` | `34-40` | `attachmentLocalUrl` | **Ported, verified**. |
| `_compute_image_src` | `42-70` | `attachmentImageSrc` | **Ported, verified** for url type, redirect, checksum and query branches. |
| `_compute_image_size` | `72-83` | none | **Gap**: Pillow. |
| `_get_media_info` | `85-88` | none | **Out of scope**: ORM read. |
| `_get_media_fields` | `91-96` | `MEDIA_FIELDS` | **Ported**, the field list as data. |
| `_can_bypass_rights_on_media_dialog`, `_get_mimetype_exempt_groups` | `98-108` | none | **Out of scope**: override hooks returning defaults. |

### `models/ir_http.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CONTEXT_KEYS` | `4` | `CONTEXT_KEYS` | **Ported, verified** in `tests/collaboration.test.ts`. |
| `_get_editor_context` | `11-18` | `editorContext` | **Ported, verified**: query keys missing from the context become true; `request` is the caller's. |
| `_pre_dispatch` | `20-23` | none | **Out of scope**: request dispatch. |

### `models/ir_websocket.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_build_bus_channel_list` | `11-45` | `parseEditorCollaborationChannel`, `buildEditorCollaborationChannel` | **Ported, verified** for channel parsing/building with the optional peer id. User/record/ACL checks and the bus subscription are the caller's. |

### `models/ir_ui_view.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_view_get_inherited_children`, `_views_get`, `get_related_views` | `16-102` | none | **Gap**: recordset navigation, XML arch parsing and group filtering. |

### `static/src/main/link/utils.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `tldWhitelist` | `3-25` | internal `TLD_WHITELIST` | **Ported** as a private data list. |
| `urlRegexBase`, `httpCapturedRegex` | `27-30` | internal | **Ported** as private constants. |
| `URL_REGEX` | `32` | `URL_REGEX` | **Ported, verified** by the Odoo `regex.test.js` URL cases (valid, invalid, inside text). |
| `EMAIL_REGEX` | `33` | `EMAIL_REGEX` | **Ported, verified**. |
| `PHONE_REGEX` | `34` | `PHONE_REGEX` | **Ported, verified** by the Odoo phone cases. |
| `cleanZWChars` | `36-38` | `cleanZWChars` | **Ported, verified**. |
| `deduceURLfromText` | `50-79` | `deduceURLfromText` | **Ported, verified** for https completion, protocol preservation, mailto and tel. |
| `correctLinkUrl` | `86-99` | internal `correctLinkUrl` | **Ported, verified** through `normalizeLinkUrlInput`. |
| `deduceLinkUrl` | `113-123` | `deduceLinkUrl` | **Ported, verified**. |
| `normalizeLinkUrlInput` | `129-133` | `normalizeLinkUrlInput` | **Ported, verified** (bare, relative, anchor, dynamic, invalid http). |

### `static/src/utils/perspective_utils.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `transform` | `9` | `transform` | **Ported, verified** by the Odoo perspective tests. |
| `invert`, `multiply` | `20`, `48` | `invert`, `multiply` | **Ported, verified** through the projective tests. |
| `getProjective` | `67` | `getProjective` | **Ported, verified** (quadrilateral corners map back). |
| `getAffineApproximation` | `107` | `getAffineApproximation` | **Ported, verified** (triangle vertices and shared edge points). |
| `getElementHoveredEdge` | `135` | none | **Gap**: needs a live element and its bounding rect. |

### `static/src/utils/color.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `COLOR_PALETTE_COMPATIBILITY_COLOR_NAMES` | `5-16` | `COLOR_PALETTE_COMPATIBILITY_COLOR_NAMES` | **Ported**. |
| `DEFAULT_PALETTE` | `24-30` | `DEFAULT_PALETTE` (shared `lib/palette.ts`) | **Ported, verified** (five colors, first value). |
| `EDITOR_COLOR_CSS_VARIABLES` and its loops | `41-80` | `EDITOR_COLOR_CSS_VARIABLES` | **Ported, verified** (palette, gray and black/white entries). |
| `isColorCombinationName` | `83` | `isColorCombinationName` | **Ported, verified**. |
| `TEXT_CLASSES_REGEX`, `BG_CLASSES_REGEX`, `COLOR_COMBINATION_CLASSES_REGEX` | `88-91` | same names | **Ported, verified** through `hasTextColorClass`/`getColorOrClass`. |
| `hasTextColorClass` | `101` | `hasTextColorClass` (className string) | **Ported, verified**. |
| `hasColor`, `hasAnyNodesColor` | `117`, `153` | none | **Gap**: need element, parent element and computed styles. |
| `getColorOrClass` | `162` | `getColorOrClass` (`ColorNodeLike`) | **Ported, verified** for class, gradient and style branches. |

### `static/src/utils/formatting.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `FONT_SIZE_CLASSES`, `TEXT_STYLE_CLASSES`, `DEFAULT_FONT_SIZE_CLASSES`, `FORMATTABLE_TAGS` | `7-35` | same names | **Ported, verified** for the font size lists. |
| `removeStyle` | `37` | none | **Gap**: mutates a DOM style. |
| `getCSSVariableValue` | `57` | `getCSSVariableValue` (variable map) | **Ported, verified** for `var(--x)`, `--x` and quote normalization; `normalizeCSSColor` is the caller's. |
| `CSS_UNITS_CONVERSION`, `convertNumericToUnit` | `87-117` | `convertNumericToUnit` | **Ported, verified** by the Odoo `ms`->`s` and `px`->`rem` cases. |
| `getHtmlStyle`, `getFontSizeDisplayValue`, `mapCSSRules` | `119-...` | none | **Gap**: computed styles and stylesheet traversal. |
| `getFontSizeOrClass` | `184` | `getFontSizeOrClass` (inline size, class list) | **Ported, verified**. |

### `static/src/utils/button_style.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `BUTTON_TYPES`, `BUTTON_SHAPES`, `BUTTON_SIZES` | `12-52` | same names | **Ported, verified**: the option lists; labels are English source strings the caller translates. |
| `computeButtonClasses` | `54` | `computeButtonClasses` (class list input) | **Ported, verified** for link filtering, size, outline/fill prefix and plain shapes. |
| `getButtonType`, `getButtonSize`, `getButtonShape` | `85-127` | same names (className input) | **Ported, verified** for each reader and shape specificity. |

### `static/src/utils/base_container.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `BASE_CONTAINER_CLASS`, `SUPPORTED_BASE_CONTAINER_NAMES` | `1-3` | same names | **Ported, verified**. |
| `getBaseContainerSelector`, `baseContainerGlobalSelector` | `10-27` | `getBaseContainerSelector`, `baseContainerGlobalSelector`, `resolveBaseContainerName` | **Ported, verified** (`:is(P,DIV.o-paragraph)`). |
| `createBaseContainer` | `40` | none | **Gap**: creates DOM elements. |

### `static/src/utils/blocks.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `blockTagNames` | `3-45` | `blockTagNames`, `isBlockTag` | **Ported, verified**. |
| `isInlineWithBlockFlowInside` | `79` | `isInlineWithBlockFlowInside` (display string) | **Ported, verified** for inline-block/flex/grid/table and flow inline displays; `getComputedDisplay` is the caller's. |
| `isBlock` | `100` | `isBlock` (tag, optional display) | **Ported, verified** for BR, tag fallback, computed display and display none; connection state is the caller's. |
| `closestBlock` | `127` | none | **Gap**: DOM traversal. |

### `static/src/utils/content_types.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CTYPES` | `1-12` | `CTYPES` | **Ported, verified**. |
| `ctypeToString` | `14` | `ctypeToString` | **Ported, verified**. |
| `CTGROUPS` | `17-22` | `CTGROUPS` | **Ported, verified**. |

### `static/src/utils/tracking.js`, `functions.js`, `resource.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `trackOccurrences` | tracking `6` | `trackOccurrences` | **Ported, verified**. |
| `trackOccurrencesPair` | tracking `23` | `trackOccurrencesPair` | **Ported, verified** (order matters). |
| `weakMemoize` | functions `13` | `weakMemoize` | **Ported, verified** (per-object memoization). |
| `resourceSequenceSymbol`, `READ`, `withSequence` | resource `1-33` | same names | **Ported, verified** (sequence marker, numeric guard). |
| `warnOfNamingConvention` | resource `36` | none | **Gap**: development console warning. |

### `static/src/utils/image.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SUPPORTED_MIMETYPES` | `4-12` | `SUPPORTED_MIMETYPES` | **Ported, verified**. |
| `backgroundImageCssToParts` | `27` | `backgroundImageCssToParts` | **Ported, verified** for url, url+gradient, gradient and empty. |
| `backgroundImagePartsToCss` | `47` | `backgroundImagePartsToCss` | **Ported, verified**. |
| `getBgImageURLFromURL` | `151` | `getBgImageURLFromURL` (origin input) | **Ported, verified** for same-origin relative conversion, other origins and unparsable values. |
| `getMimetype`, `isImageCorsProtected`, `isSrcCorsProtected`, `getImageSrc` | `56-149` | none | **Gap**: fetch, DOM images and computed styles. |

### `static/src/utils/url.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ODOO_DOMAIN_REGEX` | `4` | `odooDomainRegex` argument | **Caller contract**: built from the session database name. |
| `checkURL` | `13` | `checkURL` | **Ported, verified** for known hostname, other hostname, invalid and empty. |
| `isImageUrl` | `31` | `isImageUrl` | **Ported, verified** (case-insensitive extension). |
| `isAbsoluteURLInCurrentDomain` | `44` | `isAbsoluteURLInCurrentDomain` (origin, optional regex) | **Ported, verified** for current origin, relative, other origin and Odoo domain. |
| `getLinksToRetarget`, `retargetLinkToNewTab` | `78-97` | none | **Gap**: DOM links. |

### `static/src/utils/dom_info.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ZERO_WIDTH_CHARS`, `whitespace`, `isWhitespace` | `187-195` | same names | **Ported, verified**, including the deliberate tab/NBSP/BOM exclusion. |
| `isZWS` | `168` | `isZWS` (text content) | **Ported, verified**. |
| `isZwnbsp` | `342` | `isZwnbsp` (text content) | **Ported, verified**. |
| `selfClosingHtmlTags`, `selfClosingXmlTags`, `selfClosingElementTags`, `isSelfClosingElement` | `280-307` | same names (tag name input) | **Ported, verified**. |
| `iconTags`, `iconClasses`, `ICON_SELECTOR`, `MEDIA_SELECTOR`, `ICON_SIZE_CLASS_REGEX` | `359-371` | same names | **Ported, verified**. |
| `isIconElement`, `getIconType`, `isMediaElement`, `isButton` | `380-443` | same names (tag + class list) | **Ported, verified**. |
| `headingTags`, `paragraphRelatedElements`, `paragraphRelatedElementsSelector` | `604-659` | same names | **Ported, verified**. |
| `isHeadingRelatedElement`, `isTableCell` | `618`, `673` | same names | **Ported, verified**. |
| `phrasingTagNames`, `phrasingContent`, `flowContent`, `listItem`, `listContainers`, `allowedContent`, `isPhrasingContent`, `isAllowedContent`, `isListItemElement`, `isListElement`, `listItemElementSelector`, `listElementSelector`, `isParagraphRelatedElement` | `445-712` | same names in `lib/content-model.ts` | **Ported, verified** for phrasing membership, allowed content, base containers, list helpers. |
| `QWEB_STYLE_ATTRS` | `950` | `QWEB_STYLE_ATTRS` | **Ported**. |
| `hasSameStyleAttributes`, `hasSameClasses` | `904-929` | same names (attribute strings) | **Ported, verified**. |
| `isTextNode`, `isElement` | `930-936` | same names (node type number) | **Ported, verified**. |
| `isNotEditableNode` | `354` | `isNotEditableNode` (attribute value) | **Ported, verified**. |
| `isOverlapping` | `1047` | `isOverlapping` (rects) | **Ported, verified**. |
| `isEmpty`, `isEmptyTextNode`, `isBold`, `isItalic`, `isUnderline`, `isStrikeThrough`, `isFontSize`, `hasClass`, `isDirectionSwitched`, `isRow`, `isInPre`, `isVisibleTextNode`, `isVisible`, `hasVisibleContent`, `isTangible`, `hasTangibleContent`, `hasMediaOnly`, `containsAnyInline`, `containsAnyNonPhrasingContent`, `isEmbeddedComponent`, `isProtected`, `isProtecting`, `isUnprotecting`, `allowsParagraphRelatedElements`, `getTableColgroup`, `isEmptyBlock`, `isShrunkBlock`, `getDeepestPosition`, `getDeepestEditablePosition`, `previousLeaf`, `nextLeaf`, `hasPseudoElementContent`, `isContentEditable`, `isContentEditableAncestor`, `isStylable`, `isRedundantElement`, `isElementOverlappingAnyFloatingImage`, `getIframeAdjustedBoundingRect`, `getIframeAdjustedClientCoords` | `6-1070` | none | **Gap**: they need live nodes, computed styles, ranges, iterators or layout. |

## Gaps

- **Editor client (out of scope wholesale)**: `editor.js`, `wysiwyg.js`,
  `plugin.js`, `plugin_sets.js`, the `core/*` plugins (selection, history,
  delete, format, dom, clipboard, split, sanitize, ...), `main/*` plugins,
  components, fields, embedded components, toolbar, overlays, HTML migrations,
  scss and QWeb templates. They are browser services, OWL components and
  event/DOM state machines; the pure decisions they call are ported where
  listed above.
- **Controllers**: `controllers/main.py` (media upload, image processing,
  collaboration endpoints) is not ported; the pure URL and color decisions it
  uses are.
- **ORM and storage**: model schemas, JSON columns, bus channels, access
  checks, files and network reads remain with the caller, as listed per
  method.
- **BeautifulSoup prettify**: `indentHtml` approximates `_indent`; exact
  whitespace parity with bs4 is unknown.
- **DOM-dependent dom_info helpers**: listed in the last table row; they
  need live nodes and computed styles, not plain values.