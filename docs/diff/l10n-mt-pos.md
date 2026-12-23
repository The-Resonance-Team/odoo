# Malta POS compliance letter behavior

`packages/addon-l10n-mt-pos` ports the pure part of Odoo 20's `l10n_mt_pos`.
The addon declares `point_of_sale` as its only dependency but adds no POS model
code: its whole Python side is `wizards/compliance_letter.py` (32 lines), a
transient wizard that prints a compliance letter for a company registered in
Malta. The rest is presentation and data
(`wizards/compliance_letter_view.xml`, `reports/compliance_letter_report.xml`,
`security/ir.access.csv`), the manifest and the auto-install flag.

The rewrite lives in `packages/addon-l10n-mt-pos`: one root entry point,
`index.ts`, with `lib/compliance-letter-date.ts` (the date format) and
`lib/compliance-letter.ts` (the country check, report data and action)
private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_mt_pos/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-l10n-mt-pos` and unit-tested; it
does not mean the ORM wizard, the QWeb report or the translation around it is
ported.

## Method mapping

### `compliance.letter.wizard` (`wizards/compliance_letter.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `company_id` | `9` | `ComplianceLetterCompany` input | **Out of scope**: Many2one storage, `required=True` and the `env.company` default. The caller resolves the company, its country code and `partner_id.address`. |
| `generate_letter` country check | `11-13` | `maltaCompanyError` | **Ported**: the exact `'MT'` comparison (case-sensitive; a missing country is an error) and the exact English `UserError` message. The caller raises; the ORM is not ported. Evidence `tests/compliance-letter.test.ts`. |
| `generate_letter` data dict | `15-21` | `complianceLetterData` | **Ported**: `version`, the formatted `date`, `name`, `vat` (Odoo `False` becomes `null`) and `address`. `partner_id.address` is `_display_address(without_name=True)` (`odoo/addons/base/models/res_partner.py:390,593-594`), which `addon-base` already ports as `displayAddress`; this package takes the resulting string. Evidence `tests/compliance-letter.test.ts`. |
| `generate_letter` report action | `22` | `complianceLetterAction`, `COMPLIANCE_LETTER_REPORT` | **Ported**: the `report_action([], data=data)` values for `l10n_mt_pos.report_compliance_letter` (`type`, `report_name`, `report_type`, `name`, `data`, caller context). The external-layout configurator branch of `report_action` (`odoo/addons/base/models/ir_actions_report.py:888-891`) depends on the admin user and the company layout, so it is not ported. |
| `_get_formatted_date` | `24-29` | `formatComplianceLetterDate`, `dayOrdinalSuffix` | **Ported** for English: the 11-13 exception, the last-digit suffix and Babel's `MMMM d'th', Y` (the day is not zero-padded). `fields.Date.context_today` is the caller's date. Odoo formats in the user's language, so other locales are a gap. The method docstring's `'Date (Month, xxth, 20XX)'` does not match its code; the port follows the code. Evidence `tests/compliance-letter-date.test.ts`. |
| `_get_odoo_version` | `31-32` | `ODOO_MAJOR_VERSION` | **Ported**: `release.major_version` is `20.0` at the pin (`odoo/release.py:15-16`). |

### Data, views, report and security

| Odoo 20 record | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Compliance letter QWeb template | `reports/compliance_letter_report.xml:2-39` | none | **Out of scope**: HTML layout and the static legal text; no rendering is claimed. |
| `ir.actions.report` `report_compliance_letter` | `reports/compliance_letter_report.xml:40-48` | `COMPLIANCE_LETTER_REPORT` | **Out of scope as data**: the record, its `res.company` binding, `print_report_name` and PDF/XLSX rendering. The values the wizard action carries are pinned by `complianceLetterAction`. |
| Wizard form view and window action | `wizards/compliance_letter_view.xml:2-21` | none | **Out of scope**: view arch, `target=new` and the Print button. |
| POS reports menus | `wizards/compliance_letter_view.xml:22-25` | none | **Out of scope**: menu data under `point_of_sale.menu_point_rep`. |
| Access rule | `security/ir.access.csv:1-2` | none | **Out of scope**: `base.group_user` CRUD access belongs to the authorization layer. |
| Manifest | `__manifest__.py:1-18` | none | **Out of scope**: module metadata, the `point_of_sale` dependency and `auto_install`. The ported code imports no addon. |
| Translations | none at the pin | none | **Out of scope**: messages are the English source strings; `_()` is not ported. |

## Out of scope

- The `compliance.letter.wizard` transient model, its field and its default.
- The QWeb template, the `ir.actions.report` record and its rendering.
- The form view, the window action, the menus and the access rule.
- The manifest, the `point_of_sale` dependency, the auto-install flag and
  translations.
- The ORM services the wizard calls: `self.env.ref`, the context/configurator
  branch of `report_action`, `fields.Date.context_today` and
  `partner_id.address` (`addon-base` owns the address formatter).

## Unknown

- No differential run against Odoo. Expected values come from the source: the
  suffix dict, Babel's `en` month names and the XML record values.
- Babel formats the month name in the user's language; only English is
  implemented, so the exact output for other locales is unknown here.
- `tools.format_date` uses Babel's `Y` (year of era); for the normal years of
  a POS letter it equals the calendar year, but era edge cases are not
  verified.