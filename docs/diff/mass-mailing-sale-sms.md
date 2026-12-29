# Mass Mailing Sale SMS

## Scope

Odoo 20 `mass_mailing_sale_sms` (Mass mailing sms on sale orders) extends
`utm.campaign` so SMS A/B tests can pick a winner by sale quotations or
revenues. This slice adds the pure behavior in
`packages/addon-mass-mailing-sale-sms`: one root entry point,
`packages/addon-mass-mailing-sale-sms/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mass-mailing-sale-sms` sits in tier 5,
above `addon-sale` and `addon-sms` (tier 4), matching the bridge nature of
the Odoo dependency on `mass_mailing_sale` and `mass_mailing_sms`. The
package declares no workspace dependency: the port exposes plain values, so the
tier order, not an import, represents the Odoo dependency.

Out of scope: ORM model wiring, field storage, views, data, i18n, controllers
and DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing_sale_sms/`). Line numbers are that
checkout's.

"Ported" means the pure decision/data is in `addon-mass-mailing-sale-sms` and
unit-tested; it does not mean the ORM selection field or campaign logic is
ported.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `utm.campaign.ab_testing_sms_winner_selection` `selection_add` (sale quotation/revenue winners) | `models/utm.py:12-15` | `AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS` | **Ported, verified**: the two added options are exported in Odoo order as `[value, label]` pairs. Evidence: `tests/utm-campaign.test.ts` (2 tests). |
| `utm.campaign` model extension / ORM selection wiring | `models/utm.py:8-15` | none | **Out of scope**: Odoo field inheritance and selection extension are ORM/storage wiring. The pure added options are ported above. |
| manifest / auto-install bridge | `__manifest__.py:3-15` | none | **Out of scope**: `depends ['mass_mailing_sale', 'mass_mailing_sms']`, `auto_install True`. The tier order represents the sale/sms bridge. |

## Gaps

- The base SMS A/B testing winner selection is defined by `mass_mailing_sms`
  (`utm_campaign.py:27-30`, options `manual`/`clicks_ratio`) and the sale
  winner computation/selection behavior lives in `mass_mailing_sale` /
  `mass_mailing` campaign logic; neither `mass_mailing_sale` nor
  `mass_mailing_sms` is ported in this repo, so the end-to-end winner
  selection flow is not ported.
- No Odoo tests exist for this addon at the pin; values are transcribed from
  source.

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-sale-sms/tests/` (2 tests in one
file): the two selection additions, their values, labels and order.

**Unknown**:

- The runtime behavior of Odoo `selection_add` merging (label overrides,
  duplicate handling) is framework behavior; the port exports only the addon’s
  declared additions.
- The campaign winner-selection computation that consumes these values is not
  ported (depends on unported mass mailing addons).

## Intentional differences

- The selection additions are exported as plain readonly data instead of mutating
  an ORM field definition.
- No workspace dependency is declared because the package imports no other
  workspace package.

## Evidence

- `odoo-old/addons/mass_mailing_sale_sms/__manifest__.py`
- `odoo-old/addons/mass_mailing_sale_sms/models/utm.py`
- `odoo-old/addons/mass_mailing_sms/models/utm_campaign.py` (base field)
- `odoo-old/addons/mass_mailing_sale/models/utm.py` (parallel mail winner additions)
- `packages/addon-mass-mailing-sale-sms/tests/utm-campaign.test.ts`
