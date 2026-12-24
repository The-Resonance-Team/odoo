# Mass mailing CRM SMS

## Scope

Odoo 20 `mass_mailing_crm_sms` (Mass mailing sms on lead / opportunities)
extends the SMS A/B-test winner selection on `utm.campaign` so CRM lead count
can be chosen as the winner criterion. Its tree is `__init__.py`,
`__manifest__.py`, `models/__init__.py`, `models/utm.py` and `i18n/`: one
field extension, no method and no test.

This slice adds the pure behavior in
`packages/addon-mass-mailing-crm-sms`: one root entry point,
`packages/addon-mass-mailing-crm-sms/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mass-mailing-crm-sms` sits in tier 1
because it imports no workspace package (the task's tier rule is based on
actual imports). The Odoo manifest depends on `mass_mailing_crm` and
`mass_mailing_sms` (auto-install bridge); neither addon package exists in this
workspace, so the dependency is represented only by this ledger, not by an
import or a tier edge.

Out of scope: ORM field wiring, views, translations and controllers.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing_crm_sms/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-mass-mailing-crm-sms` and
unit-tested; it does not mean the ORM field extension is wired.
`mass_mailing_crm_sms` ships no tests, so every case derives from the source.

## Method mapping

### `utm.campaign` (`models/utm.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ab_testing_sms_winner_selection` selection_add `('crm_lead_count', 'Leads')` | `11-12` | `AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT`, `extendAbTestingSmsWinnerSelection` | **Ported, verified** for the pure selection-extension decision: the CRM lead count option is the added value/label pair and extending the SMS winner selection appends it once while preserving base order. The base SMS selection is defined by `mass_mailing_sms/models/utm_campaign.py:21-24` (`manual`, `clicks_ratio`); reading that base is the caller's input. Evidence: `tests/utm-campaign.test.ts`, 7 tests. |

## Gaps

- The ORM `selection_add` field wiring on `utm.campaign` is not ported; the
  caller applies `extendAbTestingSmsWinnerSelection` to the base selection it
  owns (the base is `mass_mailing_sms`'s field, not ported here).
- The `mass_mailing_crm` / `mass_mailing_sms` bridge dependency is only
  recorded in this ledger because those addon packages are not present in the
  workspace; no runtime import represents it.
- Manifest auto-install, translations (`i18n/`) and addon loading are out of
  scope.

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-crm-sms/tests/` (7 tests in one
file): the added option value/label, appending to the SMS base selection,
preserved base order, no duplicate when already present, empty-base behavior,
and that extension returns a new array without mutating/copying-shallowly the
base. Expected values are transcribed from the Odoo source. No differential run
against a live Odoo is included.

**Unknown**:

- The runtime behavior of Odoo's `selection_add` merge when multiple addons
  extend the same selection (ordering/deduplication details beyond this case);
  the port implements the explicit single-option addition from this addon.
- The end-to-end A/B winner computation that consumes `crm_lead_count` for SMS
  campaigns (lives in `mass_mailing_sms`/`mass_mailing_crm` behavior, not in
  this bridge addon).
- Access rules, views and translations.

## Intentional differences

- Odoo's selection option is a Python tuple; the port exposes it as a readonly
  tuple-typed constant and returns copied tuple arrays.
- The selection extension is an explicit pure function instead of ORM field
  inheritance metadata.
- Odoo has no tests for this addon; the tests are source-derived unit tests.

## Evidence

- `odoo-old/addons/mass_mailing_crm_sms/__manifest__.py`
- `odoo-old/addons/mass_mailing_crm_sms/models/utm.py`
- `odoo-old/addons/mass_mailing_sms/models/utm_campaign.py` (base selection)
- The tests under `packages/addon-mass-mailing-crm-sms/tests/`
