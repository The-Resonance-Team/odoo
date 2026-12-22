# Belgium POS localization behavior

`packages/addon-l10n-be-pos` ports the pure part of Odoo 20's `l10n_be_pos`,
whose only Python is the `pos.config.create` override. The public entry point
is `packages/addon-l10n-be-pos/index.ts`; `lib/pos-config.ts` stays private.
The ORM calls (`browse`, `exists`, `search`, `create`) are replaced by plain
values: the caller passes the existing companies and the stored
`account.cash.rounding` rows, and gets back the values `super().create()`
would receive. Recordsets, fields, record rules and the POS session are not
ported, so no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosConfig.create` | `l10n_be_pos/models/pos_config.py:9-23` | `bePosConfigCreateValues`, `bePosConfigCreateValuesList` | **Ported, verified** for Belgian and non-Belgian companies, missing companies, a missing or non-numeric `company_id`, matching and non-matching rounding rows and several entries in one `vals_list`. The port returns new value objects; Odoo mutates each `val` dict in place before `super().create(vals_list)`. The create itself and its returned records are not reproduced. |
| `company_id.exists() and company_id.country_id.code == 'BE'` | `l10n_be_pos/models/pos_config.py:12-13` | company lookup in `BePosCreateContext.companies` + case-sensitive `BE` comparison | **Ported, verified** for `BE`, `FR`, no country, lowercase `be`, an unknown id and a missing id. A company id absent from the passed list is treated as non-existent. |
| `search([('company_id', '=', ...), ('name', '=', 'Round to 0.05')], limit=1)` | `l10n_be_pos/models/pos_config.py:14-17` | private `findBeCashRoundingMethod` | **Ported, verified** for company filtering, the exact name, archived rows, `sequence, id` order and the `sequence` default. The domain is applied as data filtering instead of building an Odoo domain. |
| `val['cash_rounding'] = True`, `val['rounding_method'] = rounding_method.id`, `val['only_round_cash_method'] = True` | `l10n_be_pos/models/pos_config.py:18-21` | `bePosConfigCreateValues` | **Ported, verified**: the three keys are set to `true`, the row id and `true`, overwriting values already present, only when the rounding method is found. |

### Verified versus unknown

Verified by `packages/addon-l10n-be-pos/tests/pos-config.test.ts`: the
three-field mapping with the row id, pass-through for a non-Belgian company,
an unknown company, no country, a lowercase country code, a rounding row of
another company, an archived row, a near-miss name and no row at all;
`sequence, id` selection and the `sequence` default; overwriting existing
keys; input immutability; and the multi-entry `vals_list` loop.

Unknown or not implemented:

- The ORM `create`, the returned `pos.config` records and the `@api.model`
  dispatch.
- Record rules and multi-company context: `account.cash.rounding` is a
  company-checked model, so the real search only sees the user's allowed
  companies. The port filters by `company_id` alone.
- The `active_test` context: the port always drops archived rows, like the
  default search, but a caller that disables the filter in Odoo would see
  them.
- Translated names: `account.cash.rounding.name` is `translate=True`, so
  Odoo matches it in the current language; the port matches the literal
  source string `Round to 0.05`.
- `i18n/*.po` translations, the manifest metadata (`depends`,
  `auto_install`) and the POS UI behavior of `cash_rounding` /
  `only_round_cash_method` (`point_of_sale` is out of scope here).

Evidence: `odoo-old/addons/l10n_be_pos/models/pos_config.py`,
`odoo-old/addons/l10n_be/models/template_be_comp.py:12-24`,
`odoo-old/addons/l10n_be/models/template_be_asso.py:12-24`,
`odoo-old/addons/account/models/account_cash_rounding.py` and the tests under
`packages/addon-l10n-be-pos/tests/`.
