# Poland JST (FA(3) local government unit) behavior

`packages/addon-l10n-pl-edi-jst` ports the pure part of Odoo 20's
`l10n_pl_edi_jst`. The addon's Python behavior is one extension of
`account.move._l10n_pl_edi_get_xml_values`, plus a `res.partner` field and a
QWeb template inheritance. The public entry point is
`packages/addon-l10n-pl-edi-jst/index.ts`; `lib/jst.ts` (the JST values),
`lib/partner.ts` (address rendering) and `lib/vat.ts` (the VAT helpers the
template calls) stay private.

The addon ships no KSeF API client, status mapping, standalone validation
method, domain or context builder of its own: its behavior is the JST payload
values and the template conditionals built from them.

## Method mapping

Status is per element, not general parity. "Verified" means the listed cases
are checked against values transcribed from the Odoo source or its test XML;
"Unknown" means no evidence.

| Odoo 20 element | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner.l10n_pl_parent_lgu` | `models/res_partner.py:7-12` | `JstXmlValuesInput.parentLgu` | **Out of scope**: ORM field and column. The port only consumes its value as an input. |
| Partner form view | `views/res_partner_views.xml` | none | **Out of scope**: view. |
| `AccountMove._l10n_pl_edi_get_xml_values` | `models/account_move.py:9-30` | `buildJstXmlValues` | **Ported, verified** for the parent-LGU branch (buyer, both addresses, subordinate) and the no-LGU branch (only the subordinate keys cleared). The `super()` values are the parent addon's and are not part of this package. |
| local `get_address` | `models/account_move.py:14-15` | `displayJstAddress` | **Ported, verified**. `_display_address(True)` delegates to `@odoo/addon-base`'s `displayAddress` (base `res_partner.py:1306-1341`); the newline-run collapse is JST's own. No `without_country_name` context and no separator, so the country name stays in the address. |
| `get_vat_country` (parent helper, template line 15) | `l10n_pl_edi/models/account_move.py:143-146` | `vatCountryCode` | **Ported, verified** for prefixed, lower-case, domestic numeric and empty VATs. Python `isdecimal` is matched with `\p{Nd}`. |
| `get_vat_number` (parent helper, template line 16) | `l10n_pl_edi/models/account_move.py:148-149` | `vatNumber` | **Ported, verified** for PL (stdnum NIP compact), domestic numbers, `/`/`na`/`NA` and the generic fallback. Non-PL stdnum compacts are a gap (see below). |
| `<JST>` flag | `data/fa3_template.xml:4-11` | `jstFlag` | **Ported, verified**: `1` with a subordinate, `2` otherwise. |
| `Podmiot3` block | `data/fa3_template.xml:12-40` | `buildJstPodmiot3` | **Ported, verified** for the NIP condition, the Adres condition and its L1/L2 values, the DaneKontaktowe condition and `Rola` 8. |
| Template loading and QWeb rendering | `data/fa3_template.xml:1-42` | none | **Out of scope**: the rewrite returns typed values, not XML. |
| Translations | `i18n/l10n_pl_edi_jst.pot`, `i18n/pl.po` | none | **Out of scope**: the new strings are the `l10n_pl_parent_lgu` label/help and manifest text; the template has none. |
| `test_invoice_with_jst` | `tests/test_l10n_pl_edi_jst.py:28-40` | `tests/jst.test.ts` | **Ported as values**: the expected XML's Podmiot2/Podmiot3 values are transcribed. The full-tree comparison needs the parent template and is not ported. |

## Verified versus unknown

Verified by `packages/addon-l10n-pl-edi-jst/tests/jst.test.ts` and
`tests/vat.test.ts`: the two branches of the values override; the address
strings of the Odoo JST test XML (`Municipality St. 9 30-001 Krakow Poland`,
`Partner St. 5 30-001 Krakow Poland`); the JST flag; the Podmiot3 values of
that XML; NIP emitted only for a PL VAT country (VAT prefix first, partner
country second) and never without a VAT; Adres omitted without street, zip,
city or country; AdresL2 from street2; the contact block and its empty
elements; and the VAT helper edge cases.

Unknown or not implemented:

- The `super()` FA(3) values dictionary and the parent template around the two
  inherited xpaths; this package only owns the JST updates.
- ORM fields, record iteration, company context, the partner form view and
  translations.
- `country_id` as a separate value: the Adres condition is represented by
  `countryCode`, the only country value the block writes.
- Non-PL `split_vat` stdnum compacts: `vatNumber` uses Odoo's generic fallback
  (clean ` .-`, uppercase, strip prefix) for every country except PL.
- QWeb `t-out` rendering of null values: the port returns `null`, which the
  template renders as an empty element.

## Relationship to the parent addon

The parent `addon-l10n-pl-edi` is not present in this branch's package tree,
so this package does not import it. It depends only on `@odoo/addon-base` for
`_display_address` semantics and re-declares the two VAT helpers the template
reads, as mapped above.

Evidence: `odoo-old/addons/l10n_pl_edi_jst/` (`models/account_move.py`,
`models/res_partner.py`, `data/fa3_template.xml`,
`tests/test_l10n_pl_edi_jst.py`, `tests/export_xmls/standert_fa3_format_with_jst.xml`),
`odoo-old/addons/l10n_pl_edi/models/account_move.py`,
`odoo-old/odoo/tools/business_data.py`,
`odoo-old/odoo/addons/base/models/res_partner.py` and
`odoo-old/odoo/addons/base/data/res_country_data.xml`.
