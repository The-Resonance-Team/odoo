# Mail template rendering, pure parts

Pure `mail.template` defaults, checks and value assembly live in
`packages/addon-mail/lib/` and are exported from `@odoo/addon-mail`. The
functions take plain values: no ORM, no recordset, no database, no translation
and no mail sending. Odoo references are to the pinned `odoo-old` 20.0
checkout at commit `67611077d3ee` (`addons/mail/models/mail_template.py`,
`mail_render_mixin.py`, `odoo/tools/rendering_tools.py` and
`odoo/tools/urls.py`).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Inline placeholder parsing | `parse_inline_template` (rendering_tools.py:39-54), `INLINE_TEMPLATE_REGEX` (:13) | `parseInlineTemplate` in `lib/inline-template.ts` | **Ported**: `{{ expression }}` and `{{ expression ||| default }}` become instructions carrying the preceding literal; the expression is stripped, the default is not, and a non-empty trailing literal becomes a final instruction. Evidence: `tests/inline-template.test.ts`, 5 tests. Unknown: nothing beyond JavaScript and Python regex classes agreeing on the ASCII input Odoo uses (both `.` stop at a newline). |
| Inline placeholder resolution, static path | `_render_template_inline_template_regex` (mail_render_mixin.py:639-657), `render_res_ids` (:46-58) | `renderInlineTemplateRegex`, `renderInlineTemplateForIds` | **Ported** for the branch that does not call safe_eval: each expression is checked against the caller's allowed set, `expression.split('.')[1:]` is resolved as nested field reads, a missing field or falsy value falls back to the default, and `str()` is appended; truthy ids render once and falsy ids reuse the empty-record rendering under the null key. Evidence: `tests/inline-template.test.ts`, 10 tests (Odoo's `test_inline_regex_rendering` cases: `{{object.name}}` -> Alice, `{{object.contact_name}}` -> '', `{{object.name ||| Default}}` -> Alice, `{{object.contact_name ||| Default}}` -> Default). Gaps: the safe_eval branch is not ported (see below); a further read on an empty value raises TypeError in Odoo but yields the default here; a final relational value formats as a Python dict, not as Odoo's recordset repr; Python distinguishes int and float in `str()`, JavaScript numbers do not. |
| Placeholder expression builder | `_build_expression` (mail_render_mixin.py:83-103) | `buildExpression` | **Ported**: `{{ object.field.sub_field ||| null_value }}` with empty parts dropped, and the empty string without a field. Evidence: `tests/inline-template.test.ts`, 4 tests. |
| Expression safety check | `_has_unsafe_expression_template_inline_template` (:323-329), `ir.qweb._is_expression_allowed` (`ir_qweb.py:54-55`), mail.template override (mail_template.py:851-855), `_expression_is_default` (:856-861) | `hasUnsafeInlineTemplateExpression`, `isExpressionDefault` | **Ported**: a non-empty expression the model does not allow is unsafe, no model makes every expression unsafe, and a source equal to the model's template default for the field is a default (bypassing the check when the caller composes both). Evidence: `tests/inline-template.test.ts`, 4 tests; `tests/mail-template.test.ts`, 3 tests. Gaps: `mail_allowed_qweb_expressions` (`models.py:222-230`) is caller data; Python's cross-type equality (`1 == True`) is not modeled. |
| Field render engine and options | `_render_field` (mail_render_mixin.py:806-884), engine/options merge (:865-871) | `resolveFieldRendering` | **Ported**: a field `render_engine` wins over the requested engine and requested options override field `render_options`. `subject` has no render config, so it renders as `inline_template`; `body_html` declares `qweb` + `post_process` (mail_template.py:69-72). Evidence: `tests/mail-template-values.test.ts`, 4 tests. Gaps: the `field not in self` check and language classification are caller concerns. |
| Render request checks | `_render_template` (mail_render_mixin.py:691-753), checks (:726-738), `_render_template_get_valid_options` (:687-689) | `validateTemplateRender` | **Ported**: the engine must be inline_template, qweb or qweb_view, and option keys must be post_process or preserve_comments, with the source's messages. Evidence: `tests/mail-template-values.test.ts`, 3 tests. Gap: the source's list-of-ids check is the TypeScript parameter type. |
| Language grouping | `_render_lang` (:755-779), `_classify_per_lang` (:781-804) | `classifyTemplatePerLang` | **Ported** for the grouping given each record's language: a preview lang takes every id, otherwise ids are grouped in input order. Evidence: `tests/mail-template-values.test.ts`, 3 tests. Gaps: resolving a record's partner language is the caller; Odoo keeps False and '' as distinct group keys, the port groups both under ''. |
| Template field defaults | field declarations (mail_template.py:41, :55-60, :69-72, :86-91, :97-100), `default_get` (:25-29) | `computeMailTemplateDefaults`, `applyDefaultGet` | **Ported**: active, use_default_to and auto_delete default true, the layout force flags false, body_html renders with qweb and post_process; a truthy `model` is popped and resolved to `model_id` (null when unknown). Evidence: `tests/mail-template.test.ts`, 4 tests. Gaps: other defaults are empty and not modeled; compute fields stay ORM computes. |
| Model default onchange | `_onchange_model` (:194-202) | `applyModelDefaults` in `lib/mail-template.ts` | **Ported** given the model's `_mail_template_default_values`: every default overrides the template value, and a default for a field the template does not define raises KeyError (an `Error` here). Evidence: `tests/mail-template.test.ts`, 3 tests. Gaps: the onchange trigger and the field setters are ORM; the template's field names are caller data. |
| Has dynamic reports | `_compute_has_dynamic_reports` (:114-123) | `computeHasDynamicReports` | **Ported** given the model report counts: a model with at least one report row has dynamic reports. Evidence: `tests/mail-template.test.ts`, 2 tests. Gap: the read_group. |
| Template category compute | `_compute_template_category` (:147-169) | `computeTemplateCategory` | **Ported** given each template's active flag, description and external ids: inactive is hidden; active with a non-export xml id is base with a description and hidden without; no xml id is custom. Evidence: `tests/mail-template.test.ts`, 1 test using the `TestSearchTemplateCategory` setup. Gap: the `_get_external_ids` lookup. |
| Template category search | `_search_template_category` (:171-192) | `searchTemplateCategoryDomain` | **Ported** for the `in` operator as Odoo's prefix-notation domain: hidden OR base OR custom in that fixed order, and Domain.FALSE `[(0, '=', 1)]` when nothing is selected. Evidence: `tests/mail-template.test.ts`, 6 tests. Gaps: the ir.model.data subselect is a caller-supplied id list; other operators return null (NotImplemented) because the ORM's `=`, `!=` and `not in` rewriting is not modeled. |
| Abstract model check and domain | `_check_abstract_models` (:210-216), `_get_non_abstract_models_domain` (:31-35) | `checkAbstractModels`, `nonAbstractModelsDomain` | **Ported**: the first abstract model yields the English ValidationError message, and the model_id domain excludes abstract names. Evidence: `tests/mail-template.test.ts`, 4 tests. Gap: the registry's `_abstract` flags are caller data. |
| Dynamic field names | `_get_dynamic_field_names` (:245-258) | `getDynamicFieldNames` | **Ported**: the ten field names. Evidence: `tests/mail-template.test.ts`, 1 test. |
| Partner list parsing | `_parse_partner_list_ids` (:678-699) | `parsePartnerListIds` | **Ported**: literal list/tuple, comma string fallback, per-item strip and `int()` conversion, bare value wrapped. Evidence: `tests/mail-template-values.test.ts`, 9 tests including every case of `test_mail_template_parse_partner_list_ids` (test_mail_template.py:456-470). Gaps: non-scalar container items raise TypeError in Odoo and are dropped here; Python's Unicode digits are not accepted. |
| Partner id conversion | `_generate_template_recipients` (:514-529) | `collectTemplatePartnerIds`, `convertTemplatePartnerFields` | **Ported** given existing partner ids: `partner_to`/`partner_cc` are parsed, intersected with existing partners and appended to `partner_ids`/`partner_cc_ids`. Evidence: `tests/mail-template-values.test.ts`, 4 tests. Gaps: the partner existence lookup (ORM); Odoo extends a set in arbitrary order, the port sorts; default/suggested recipients and partner find-or-create (:411-513) are ORM. |
| Static values | `_generate_template_static_values` (:555-586) | `generateTemplateStaticValues` | **Ported**: requested auto_delete, email_layout_xmlid, mail_server_id, model and res_id per record id (`res_id or False`, null for a falsy id); existing results are copied, not mutated. Evidence: `tests/mail-template-values.test.ts`, 4 tests. Gap: `mail_server_id.id` is caller data. |
| Render plan | `_generate_template` (:588-676) | `planTemplateRender` | **Ported** for the dispatch: generic fields, recipients, scheduled date, attachments and the static field subset. Evidence: `tests/mail-template-values.test.ts`, 2 tests. Gaps: the rendering itself; `_generate_template_scheduled_date` (:533-553) and `_process_scheduled_date` (mail_render_mixin.py:678-685) parse a date with dateutil and are not ported. |
| Local link post-processing | `_replace_local_links` (mail_render_mixin.py:152-192), `_render_template_postprocess` (:659-676), `urljoin` (urls.py:20-81) | `replaceLocalLinks`, `postprocessTemplateRender` in `lib/mail-render-postprocess.ts` | **Ported** given a base URL per record: the four substitutions (img/v:fill/v:image src, a href, background attribute, style url) prefix single-slash local links through Odoo's urljoin (appends after the base path, normalizes duplicate slashes, refuses dot segments after percent-decoding), empty HTML is returned unchanged, and every rendered value is processed including falsy record ids. Evidence: `tests/mail-render-postprocess.test.ts`, 20 tests including all of `test_replace_local_links` (test_mail_render.py:379-405) and a strict-UTF-8 percent-escape case. Gaps: Odoo keeps the Markup wrapper of the input (plain strings here); `get_base_url()` and the web.base.url parameter are caller data; the HTML scanners are regexes like Odoo's, so malformed markup behaves the same only as far as the regexes agree. |

## Needs QWeb and is therefore not ported

- `body_html` is a QWeb field: `render_engine='qweb'` with
  `render_options={'post_process': True}` (mail_template.py:69-72), so
  `_render_field` hands it to `_render_template_qweb`
  (mail_render_mixin.py:368-482), which compiles and runs the template with
  `ir.qweb._render`. Only the engine/options selection is ported.
- `_render_template_qweb_view` (mail_render_mixin.py:522-574): renders a QWeb
  view by xml id.
- `_has_unsafe_expression_template_qweb` (mail_render_mixin.py:313-321) and
  its mail.template override (mail_template.py:846-850): generate QWeb code to
  find forbidden expressions.
- `_render_encapsulate` (mail_render_mixin.py:194-263): wraps the body in an
  email layout QWeb template.
- `_prepend_preview` (mail_render_mixin.py:265-290): wraps the preview in a
  hidden div and prepends it to the body; both the HTML prepend
  (`prepend_html_content`, odoo/tools/mail.py:785-794) and the downstream
  render are not ported. Its pure conversion `convert_inline_template_to_qweb`
  (rendering_tools.py:56-64) is ported as `convertInlineTemplateToQWeb`
  (markupsafe escaping included); evidence: `tests/inline-template.test.ts`,
  4 tests.
- `_generate_template_attachments` (mail_template.py:338-409): report
  rendering, including qweb-html and qweb-pdf reports.
- `_check_can_be_rendered` (mail_template.py:218-243): renders every dynamic
  field to validate it, so it needs the real QWeb and safe_eval engines.

## Other pure gaps

- `_render_template_inline_template` safe_eval branch
  (mail_render_mixin.py:576-637) and `render_inline_template`
  (rendering_tools.py:66-77): need the safe_eval expression engine. Unknown,
  not ported; the static regex path is what is ported.
- `_process_scheduled_date` (mail_render_mixin.py:678-685): dateutil parsing
  and UTC normalization, not ported.
- `_render_template_qweb_regex` (mail_render_mixin.py:484-520): the regex
  fallback of the QWeb renderer needs `html_normalize` (lxml) before it can
  match tags, so it is not ported with the QWeb engine.

## Out of scope

Mail sending (`send_mail`, `send_mail_batch`), attachments, CRUD/DML and
access rules are not ported, per the slice. The remaining `mail.template` and
`mail.render.mixin` methods are gaps, not claims of parity.
