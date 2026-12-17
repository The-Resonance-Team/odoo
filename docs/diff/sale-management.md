# Sale management behavior

Pure `sale_management` behavior lives in `packages/addon-sale-management/lib/`
and is exported from `@odoo/addon-sale-management`. The functions take plain
values: no ORM, recordset, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_management/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

The quotation template core: `sale.order.template` computes and checks,
`sale.order.template.line` computes and value helpers, the `sale.order.line`
template helpers, the `sale.order` template computes and onchange decisions,
and the `digest.digest` All Sales KPI. The template and order searches, creates,
writes and unlinks are ORM/DML and stay out. Views, data, report SQL,
controllers and wizards are out of scope. The KPI read-group plan and the KPI
settings reuse `@odoo/addon-digest`; tax mapping is `pkg-tax`'s `mapTax`.

## digest.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| All Sales KPI | `_compute_kpi_sale_total_value` (`:12-20`) | `planSaleTotalKpi` in `lib/digest.ts` | **Ported**: the `sale.report` read-group plan on `date` for confirmed states, summing `price_total`, through addon-digest's `planKpiReadGroup`. Gaps: the group access check and the read_group are the caller's. Evidence: `tests/digest.test.ts`, 2 tests. |
| KPI settings | `_get_kpi_custom_settings` (`:22-29`) | `computeSaleTotalKpiSettings` in `lib/digest.ts` | **Ported**: the digest settings plus the All Sales action link and sequence 2500. The port returns copies where Odoo mutates the base dictionaries. Evidence: `tests/digest.test.ts`, 2 tests. |

## sale_order_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Saveable lines | `_can_be_saved_as_template` (`:74-77`) | `canBeSavedAsTemplate` in `lib/sale-order-line.ts` | **Ported**: a display line, or a product line that is not a combo or combo item; `_is_product_line` is an input. Evidence: `tests/sale-order-line.test.ts`, 3 tests. |
| Optional lines | `_is_line_optional` (`:79-89`) | `isLineOptional` in `lib/sale-order-line.ts` | **Ported**: under an optional (sub)section, or a subsection of an optional section. Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| Portal edit | `_can_be_edited_on_portal` (`:91-92`) | `canBeEditedOnPortal` in `lib/sale-order-line.ts` | **Ported**: the base result and the line being optional. Gap: the base result is an input. Evidence: `tests/sale-order-line.test.ts`, 1 test, after `test_optional_section_discount_line_not_editable_on_portal` (`tests/test_sale_order.py:534-560`). |
| Template line values | `_prepare_template_line_values` (`:94-137`) | `prepareTemplateLineValues` in `lib/sale-order-line.ts` | **Ported** for the value dictionary including the command tuples; the productless branch copies taxes, discount and price. Evidence: `tests/sale-order-line.test.ts`, 2 tests, after `test_save_as_template_keeps_productless_price_currency` (`tests/test_sale_order.py:679-704`). |
| Save section template | `save_section_template` (`:17-70`) | none | **Out of scope**: creates and writes templates. |

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Order note | `_compute_note` (`:31-36`) | `computeTemplateNote` in `lib/sale-order.ts` | **Ported**: a non-empty template note wins, an empty one keeps the order note. Gap: `is_html_empty` is not ported; the caller passes its result. Evidence: `tests/sale-order.test.ts`, 1 test. |
| Signature, prepayment, journal | `_compute_require_signature` (`:38-42`), `_compute_prepayment_percent` (`:44-48`), `_compute_journal_id` (`:58-62`) | `computeTemplateFieldOverrides` in `lib/sale-order.ts` | **Ported**: the template values replace the order's on orders with a template. The caller applies them. Evidence: `tests/sale-order.test.ts`, 1 test. |
| Validity date | `_compute_validity_date` (`:50-56`) | `computeTemplateValidityDate` in `lib/sale-order.ts` | **Ported**: a positive duration is today plus the days, otherwise the current value is kept. Gap: `fields.Date.context_today` is the caller's ISO day. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| Template onchange | `_onchange_sale_order_template_id` (`:66-88`) | `planTemplateOrderLines` in `lib/sale-order.ts` | **Ported**: clear, create one command per template line, and set the first created line's sequence to -99. Gap: the template lines and their prepared values are the caller's. Evidence: `tests/sale-order.test.ts`, 3 tests, after `test_01_template_without_pricelist` (`tests/test_sale_order.py:121-...`). |
| Partner onchange reload | `_onchange_partner_id` (`:90-114`) | `areTemplateLinesEquivalent` in `lib/sale-order.ts` | **Ported**: the four compared fields and the zip_longest length semantics. Evidence: `tests/sale-order.test.ts`, 4 tests. |
| Confirmation mail template | `_get_confirmation_template` (`:118-120`) | `getConfirmationTemplate` in `lib/sale-order.ts` | **Ported**: the template mail wins over the base one. Evidence: `tests/sale-order.test.ts`, 1 test. |
| Confirmation mail decision | `action_confirm` (`:122-134`) | `shouldSendTemplateMail` in `lib/sale-order.ts` | **Ported**: send the template mail when the confirmation did not send mail and the template has one. Gap: the mail send is the caller's. Evidence: `tests/sale-order.test.ts`, 1 test. |
| Template order values | `_prepare_template_order_values` (`:150-173`) | `prepareTemplateOrderValues` in `lib/sale-order.ts` | **Ported** for the dictionary, including the created line commands. Gap: the English `Template from %s` name (translation not ported). Evidence: `tests/sale-order.test.ts`, 1 test, after `test_save_as_template_does_not_alter_origingal_so` (`tests/test_sale_order.py:665-678`). |
| Create template action | `action_create_quotation_template` (`:136-146`) | none | **Out of scope**: create, protecting context and record action. |

## sale_order_template_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Line name | `_compute_name` (`:169-174`) | `computeTemplateLineName` in `lib/template-line-description.ts` | **Ported**: a product line takes the default description, a productless one keeps its name. Evidence: `tests/template-line-description.test.ts`, 2 tests. |
| Default description | `_get_default_description` (`:176-188`) | `computeDefaultDescription` in `lib/template-line-description.ts` | **Ported**: sale description plus variant description, one leading newline removed. Evidence: `tests/template-line-description.test.ts`, 2 tests. |
| Variant description | `_get_sale_order_line_multiline_description_variants` (`:190-216`) | `computeMultilineVariants` in `lib/template-line-description.ts` | **Partial**: the eligibility filter, multi grouping and custom lines are ported. Gaps: the recordset sort order is the caller's order, and `env._` translation is not ported (English format). Evidence: `tests/template-line-description.test.ts`, 5 tests. |
| Custom attribute values | `_compute_custom_attribute_values` (`:218-230`) | `filterCustomAttributeValues` in `lib/template-line-values.ts` | **Ported**: a productless line clears them, otherwise invalid attribute values are removed. Evidence: `tests/template-line-values.test.ts`, 2 tests. |
| No-variant attribute values | `_compute_no_variant_attribute_values` (`:232-244`) | `filterNoVariantAttributeValues` in `lib/template-line-values.ts` | **Ported**: the same filter on the origin ids. Evidence: `tests/template-line-values.test.ts`, 2 tests. |
| Product UoM | `_compute_product_uom_id` (`:251-260`) | `computeTemplateLineProductUomId` in `lib/template-line-values.ts` | **Ported**: display lines none, productless lines the default unit, product lines the product unit. Evidence: `tests/template-line-values.test.ts`, 1 test. |
| Parent section | `_compute_parent_id` (`:262-281`) | `computeParentIds` in `lib/template-line-values.ts` | **Ported**: within a template sorted by sequence, the parent is the last subsection else section; only the computed lines get an entry. Evidence: `tests/template-line-values.test.ts`, 3 tests. |
| Section quantity | `_compute_section_qty` (`:288-294`) | `computeSectionQty` in `lib/template-line-values.ts` | **Ported**: sections and subsections 1, others Odoo False (`null`, stored 0.0). Evidence: `tests/template-line-values.test.ts`, 2 tests. |
| Section UoM | `_compute_section_uom_id` (`:296-303`) | `computeSectionUomId` in `lib/template-line-values.ts` | **Ported**: sections and subsections the unit UoM, others none. Evidence: the same 2 section tests as the row above. |
| Label | `_compute_label` (`:305-318`) | `computeTemplateLineLabel` in `lib/template-line-description.ts` | **Ported**: the four branches; `splitlines` is modelled as a newline split. Evidence: `tests/template-line-description.test.ts`, 5 tests. |
| Label inverse | `_inverse_label` (`:320-325`) | `inverseTemplateLineLabel` in `lib/template-line-description.ts` | **Ported**: strips the product display name then one newline. Evidence: included in the 5 label tests. |
| Create defaults | `create` (`:329-334`) | `applyDisplayTypeDefaults` in `lib/template-line-values.ts` | **Ported**: a display line clears product, quantity and UoM; an explicit falsy display type does not fall back to the default. Evidence: `tests/template-line-values.test.ts`, 3 tests. |
| Write guard | `write` (`:336-346`) | `checkDisplayTypeChange` in `lib/template-line-values.ts` | **Ported**: the error message is returned when an existing line's display type changes; the caller raises. Evidence: `tests/template-line-values.test.ts`, 2 tests. |
| Order line values | `_prepare_order_line_values` (`:355-412`) | `prepareOrderLineValues` in `lib/template-line-values.ts` | **Ported** for both branches: the shared fields, mapped taxes, discount and converted price for a productless line, and the product commands otherwise. Gap: the currency conversion is a caller callback. Evidence: `tests/template-line-values.test.ts`, 2 tests. |
| Product template mirror | `_compute_product_template_id` (`:156-159`) | none | **Out of scope**: a plain field mirror. |
| Product template search | `_search_product_template_id` (`:161-167`) | none | **Out of scope**: a search domain. |
| Allowed UoMs | `_compute_allowed_uom_ids` (`:246-249`) | none | **Out of scope**: the product UoM search is `addon-product`'s. |
| Mandatory product | `_compute_mandatory_product` (`:283-286`) | none | **Out of scope**: reads an `ir.config_parameter`. |
| Product domain | `_product_id_domain` (`:350-353`) | none | **Out of scope**: a domain. |
| Catalog helpers | `action_add_from_catalog` (`:416-422`), `_get_quantity_field` (`:424-425`), `_get_product_uom_field` (`:427-428`), `_get_section_lines` (`:430-434`) | none | **Out of scope**: catalog UI. |

## sale_order_template.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Online signature | `_compute_require_signature` (`:85-90`) | `computeTemplateRequireSignature` in `lib/sale-order-template.ts` | **Ported**: the company portal confirmation setting. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| Prepayment percent | `_compute_prepayment_percent` (`:92-100`) | `computeTemplatePrepaymentPercent` in `lib/sale-order-template.ts` | **Ported**: the company percent when payment is required, else 0. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| User access | `_compute_user_has_access` (`:102-113`) | `computeTemplateUserHasAccess` in `lib/sale-order-template.ts` | **Ported**: shared template without teams, team member or leader, and always the creator. Evidence: `tests/sale-order-template.test.ts`, 3 tests, after `test_template_visibility` (`tests/test_sale_order_template.py:96-139`). |
| Access search | `_search_user_has_access` (`:115-131`) | none | **Out of scope**: a search domain. |
| Productless lines | `_compute_has_productless_lines` (`:133-139`) | `computeHasProductlessLines` in `lib/sale-order-template.ts` | **Ported**: any line without a product or a display type. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| Company constraint | `_check_company_id` (`:143-189`) | `checkTemplateCompany` in `lib/sale-order-template.ts` | **Ported** for the decision and messages: no restricted product passes, a shared template fails, and unauthorized companies give the single or multiple message. Gap: the `_check_company_domain` authorization set is a caller input (the template company and its parents). The caller raises. Evidence: `tests/sale-order-template.test.ts`, 5 tests, after `tests/test_sale_order_template.py:36-94`. |
| Prepayment constraint | `_check_prepayment_percent` (`:191-197`) | `checkPrepaymentPercent` in `lib/sale-order-template.ts` | **Ported**: the 0 to 1 range. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| Demo template | `_demo_configure_template` (`:199-333`) | none | **Out of scope**: demo data. |
| Section templates | `get_section_templates` (`:337-352`) | none | **Out of scope**: a search_read. |
| Section template lines | `prepare_section_template_order_lines` (`:354-386`) | none | **Out of scope**: the onchange machinery. |
| Unlink decision | `unlink_section_template` (`:388-399`) | `canUnlinkSectionTemplate` in `lib/sale-order-template.ts` | **Ported**: only a section template unlinks. The unlink itself is out of scope. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| Catalog currency | `_get_catalog_currency` (`:403-405`) | `computeCatalogCurrency` in `lib/sale-order-template.ts` | **Ported**: the template currency, then its company's, then the current company's. Evidence: `tests/sale-order-template.test.ts`, 1 test. |
| Catalog domain and flags | `_get_product_catalog_domain` (`:407-410`), `_show_prices` (`:412-413`), `_has_sections` (`:415-416`) | none | **Out of scope**: catalog UI hooks. |

## product_attribute_custom_value.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Template line link and unique constraint | `sale_order_template_line_id` (`:9-12`), `_sotl_custom_value_unique` (`:14-18`) | none | **Out of scope**: schema and SQL constraint. |

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source.
- The attribute value ordering (`sorted`, `grouped`) is the caller's recordset
  order; Python and JavaScript sorts are both stable but the source's `_order`
  is ORM metadata.
- `is_html_empty`, `get_lang` and `env._` translation are not ported.
- The currency conversion of a productless template line and the fiscal
  position tax restrictions are caller inputs.
- `_check_company_domain` company hierarchy semantics are not reimplemented:
  the caller passes the authorized company ids.
- Assigning Odoo False to Float fields stores 0.0; the ports return `null` for
  "not set".
- Multi-record side effects (onchange assignment, cache, commands applied by
  the ORM) are not modelled.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- `Command` tuples are modelled as readonly tuples (`[5]`, `[0, 0, vals]`,
  `[6, 0, ids]`); an x2many field value is the list of its commands
  (`[[6, 0, ids]]`), as the ORM expects.
- The portfolio functions return new objects and never mutate their inputs
  (Odoo's `_get_kpi_custom_settings` and the onchange commands do mutate).
- Validation constraints return a decision or message instead of raising
  `ValidationError`/`UserError`; the caller raises.
