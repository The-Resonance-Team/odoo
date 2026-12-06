# Base partner behavior

Pure partner behavior lives in `packages/addon-base/lib/partner-*.ts` and is
exported from `@odoo/addon-base`. The functions take plain values: no ORM, no
recordset, no database, no translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/base/models/res_partner.py` unless stated otherwise). Country
address formats come from `odoo/addons/base/data/res_country_data.xml`.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Partner complete and display name | `_get_complete_name` (`res_partner.py:473-485`), stored `complete_name` (`:302`), `_compute_display_name` (`:1164-1201`), `type` selection labels (`:348-354`), `_complete_name_displayed_types` (`:283`), `partner_display_name_hide_company` (`:483`), context keys `formatted_display_name`, `show_email`, `partner_show_db_id`, `show_address`, `show_identifier` | `getPartnerCompleteName`, `computePartnerDisplayName` in `packages/addon-base/lib/partner-display-name.ts` | Verified against source for the named partner, the unnamed-partner fallback (type label for invoice/delivery/other, empty for contact and for an unnamed root), the parent/commercial-company prefix, the company and hide-company branches, both display branches and their email/db-id/address/identifier ordering, the extra-empty-line cleanup and the final strip. Evidence: `tests/partner-display-name.test.ts`, 20 tests. Unknown: translated type labels and parent names (the caller supplies a type map and already-resolved names; the English labels are hard-coded), and the preferred legal-entity identifier behind `show_identifier` (the caller supplies the resolved `identifier`). Other modules may override the display methods. |
| Partner category display name | `ResPartnerCategory._compute_display_name` (`res_partner.py:248-259`) | `computePartnerCategoryDisplayName` in `partner-display-name.ts` | Verified against source: the chain is joined root first with ` / ` and an unnamed ancestor contributes an empty segment (`:251`). Evidence: `tests/partner-display-name.test.ts`. Intentional difference: a recursive category hierarchy throws instead of looping forever. |
| Commercial partner | `commercial_partner_id` field (`res_partner.py:395-398`, `recursive=True`), `_compute_commercial_partner` (`:602-608`) | `computeCommercialPartner` in `packages/addon-base/lib/partner-commercial.ts` | Verified against source for a root company (itself), a contact under a company, and a nested contact chain (root company). The pinned source has no `is_company` branch: any partner with a parent takes the parent's commercial partner, so a child company also resolves upward. The ticket summary "a company is its own commercial partner" therefore holds for root companies at this revision; the rewrite ports the pinned source. Evidence: `tests/partner-commercial.test.ts`, 7 tests. Unknown: ORM recursion order and any addon overrides. Intentional difference: a parent cycle throws instead of recursing forever. |
| Address format | `_get_default_address_format` (`res_partner.py:1302-1304`), `_get_address_format` (`:1306-1307`), `address_format` values in `res_country_data.xml` | `getAddressFormat` in `packages/addon-base/lib/partner-address.ts` | Verified against source: the country format wins when set, otherwise the default `street/street2/city state_code zip/country_name` template. Evidence: `tests/partner-address.test.ts`, 16 tests. Unknown: translated country names (the caller supplies `countryName`), and custom formats that reference many2one fields (`%(state_id)s`, `%(country_id)s` render a recordset in Odoo; the pure port leaves them empty). |
| Address display | `_prepare_display_address` (`res_partner.py:1309-1326`), `_display_address` (`:1328-1341`), `country_name` property (`:407-409`), `_display_address_depends` (`:1343-1347`) | `displayAddress` in `partner-address.ts` | Verified against source: default and country templates, the parent-name prefix before `withoutName`, `separator`, the ` {2,}` to one space collapse, per-line strip and empty-line removal, and missing placeholders rendering empty like the `defaultdict(str)`. Evidence: `tests/partner-address.test.ts`. Unknown: the ORM recompute triggers of `_display_address_depends`; translated country names; many2one placeholders as above. |
| City-line field reordering | `_extract_fields_from_address` (`res_partner.py:157-164`), `_view_get_address` (`:187-196`) | `reorderAddressFields` in `partner-address.ts` | Verified against source: city-first (default and US), zip-first, state-first, `state_name`/`state_code` mapped to `state_id`, no city line (unchanged copy), and fields absent from the form (skipped like a missing `addnext` node). Odoo iterates the leftover `concerned_fields` as a Python set, whose order is arbitrary; the port appends them in the form's current order, a deterministic instance of the same freedom. Evidence: `tests/partner-address.test.ts`. Unknown: the rendered view itself (the function models only the resulting relative field order). |
| `_check_name` | SQL constraint `(type='contact' AND name IS NOT NULL) or (type!='contact')` (`res_partner.py:422-426`), default type `contact` (`:353-354`) | `checkPartnerName` in `packages/addon-base/lib/partner-validation.ts` | Verified against source: a contact with a null/absent name returns the message, `''` passes because the SQL check is `IS NOT NULL`, non-contact address types pass, and a NULL type passes because the whole SQL check is then NULL (accepted by PostgreSQL) even though the field default is `contact`. Evidence: `tests/partner-validation.test.ts`, 15 tests. Unknown: database-level enforcement is separate; other modules may add name constraints. |
| `_check_parent_id` | `res_partner.py:611-614`, ORM `_has_cycle` (`odoo/orm/models.py:5125-5184`) | `checkPartnerParent` in `partner-validation.ts` | Verified against source: a valid nested chain passes, a record that reaches itself (two-node or self-parent) is rejected, a tail into a cycle elsewhere is not reported (matching `_has_cycle`'s `source = destination` query where the source stays the checked record), and a missing parent ends the chain. Evidence: `tests/partner-validation.test.ts`. Unknown: concurrent writes can still create loops, as Odoo's own comment says. |
| `_check_partner_company` | `res_partner.py:616-626` | `checkPartnerCompany` in `partner-validation.ts` | Verified against source: a company partner whose `company_id` matches the company that points at it passes, a mismatch returns the message, and non-company partners, partners without `company_id` and partners without a company row are skipped. Multiple companies pointing at one partner are each checked. Evidence: `tests/partner-validation.test.ts`. Unknown: the `res.company` hooks that normally keep the link consistent. |
| Differential capture | `scripts/capture-l10n.py` with `scripts/capture-l10n.sh` | none | Not attempted, gap recorded. The script captures localization chart records (taxes, repartition lines, tax groups, fiscal positions, country groups) from `odoo-bin shell` in the pinned Odoo 20 Docker image, and the shell script is wired to the vn/uk/cn/us templates. It has no partner display-name, address or validator payload and no consumer. A partner differential would need a new capture payload, a new runner path and a running Odoo 20 plus PostgreSQL, which is not cheap; no differential parity is claimed. |

The relational partner owner (`migrateResPartnerBatch`) and its database
behavior are separate migration work, covered by the integration tests under
`packages/addon-base/tests/migration-partner*`.

## Read service

`apps/api/src/partner-read/` (`PartnerReadService`, no route, not registered
in AppModule) reads `res.partner` by id or as a paged list through the Prisma
client and normalizes it with the pure ports above: complete/display name,
formatted address and commercial entity (the parent chain is loaded and passed
to `computeCommercialPartner`). The company scope keeps rows of the requested
company and shared rows (`company_id` NULL); the list skips archived rows like
Odoo's `active_test` unless `activeOnly` is false.

Status and evidence: 7 integration tests (23 expects) on a disposable
PostgreSQL 19 database with the full migration replay
(`partner-read.integration.ts`). Verified: the contact display and address
output, the unnamed address-partner type fallback, the `show_email` and
`formatted_display_name` context branches, language resolution of the country
name, out-of-company and missing ids reading as null, shared partners staying
visible, active filtering and paging. Unknown: Odoo's full `res.partner`
record rule (`partner_share` and `company_id parent_of` are not modelled), the
exact JSON translation fallback chain (the service tries the requested
language, `en_US`, then the first string in sorted key order), translated type
labels, the preferred legal-entity identifier behind `show_identifier` (the
service uses `tax_identifier`, the rewrite's `vat`), and the cost of loading
the parent chain level by level.
