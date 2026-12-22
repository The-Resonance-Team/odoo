# France payment branding

## Scope

Odoo 20 `l10n_fr_payment` applies CAWL/Worldline branding to the payment
providers of French companies. Its Python side is
`models/payment_provider.py` (45 lines), `models/res_company.py` (25) and the
`__init__.py` hooks (21); the rest is the `worldline_cawl.png` image,
translations and the manifest. It contains no SEPA/XML payment payload
builder, IBAN/BIC validator or structured-reference code: those live in other
addons and are not part of this port.

The rewrite lives in `packages/addon-l10n-fr-payment`: one root entry point,
`index.ts`, with `lib/france.ts` (the l10n_fr country helper it reads),
`lib/branding.ts` (provider branding decisions and values),
`lib/company-write.ts` (the `res.company.write` rebrand decision) and
`lib/hooks.ts` (post-install and uninstall selection) private. Tests import
only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_fr_payment/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision or value body is in `addon-l10n-fr-payment`
and unit-tested; it does not mean the ORM search, `env.ref`, `sudo` or writes
are ported.

## Method mapping

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` | `10-15` | `brandingForCreatedProviders`, `isWorldlineProvider` | **Ported** for the decision: only providers with `code == 'worldline'` are rebranded, through the same France/default split. The create and writes are **Out of scope**. |
| `_load_image_binary` | `17-23` | `loadImageBinary` | **Ported** for the decision: the `.png` extension filter is case-insensitive and checked before opening, and a missing file returns false. **Gap**: `file_open`'s addons-path lookup and the image bytes are an injected reader, not ported. |
| `_apply_worldline_branding` | `25-31` | `applyWorldlineBranding` | **Ported**: French-company providers (including DOM-TOM) form the first write, every other provider the second; each group loads its own icon. `sudo().write` is **Out of scope**. |
| `_apply_default_worldline_branding` | `33-38` | `defaultWorldlineBranding`, `DEFAULT_WORLDLINE_NAME`, `DEFAULT_WORLDLINE_ICON_PATH` | **Ported** values: name `Worldline`, `image_128` only when the loaded bytes are truthy. The write is **Out of scope**. |
| `_apply_fr_worldline_branding` | `40-45` | `frWorldlineBranding`, `FR_WORLDLINE_NAME`, `FR_WORLDLINE_ICON_PATH` | **Ported** values: name `CAWL (Worldline)`, `image_128` only when the loaded bytes are truthy. The write is **Out of scope**. |
| `name`, `code`, `image_128`, `company_id` fields | `payment/models/payment_provider.py:31-39`, `:53`, `:130-136` | none | **Out of scope**: field storage and compute wiring; the values are inputs (`PaymentProviderRef`). |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `write` | `9-29` | `changedFranceCompanies`, `worldlineCompanyProviderDomain`, `selectRebrandProviders`, `companyWriteBranding` | **Ported** for the decision: the symmetric difference of the France sets (`(fr_before - fr_after) + (fr_after - fr_before)`, leavers first), the Worldline/company search domain, the search-or-xmlid-fallback selection, and the branding plan. The ORM write, search, `env.ref` and `sudo` are **Out of scope**. |

### `res.company` in `l10n_fr` (`addons/l10n_fr/models/res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_france_country` field | `12-15` | none | **Out of scope** storage; represented by `CompanyRef.countryCode`. |
| `_compute_is_france_country` | `17-20` | `isFranceCountry` | **Ported**: membership in the France code list; an unset country is not France. |
| `_get_france_country_codes` | `22-26` | `FRANCE_COUNTRY_CODES` | **Ported**: the 13 France/DOM-TOM codes in Odoo order. |

### Hooks (`__init__.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `post_init_hook` | `6-12` | `postInitBranding`, `selectWorldlineProviders` | **Ported** for the decision: the code search, or the `payment.payment_provider_worldline` record when it is empty, then the France/default branding. The search, xmlid lookup and writes are **Out of scope**. |
| `uninstall_hook` | `15-21` | `uninstallBranding`, `selectWorldlineProviders` | **Ported** for the decision: the same selection, then the default Worldline branding for every selected provider whichever country its company is in. The search, xmlid lookup and writes are **Out of scope**. |

## Out of scope

- ORM field storage, compute/store wiring, recordsets, `filtered`/`-`/`+`
  execution, `sudo()` and `write`.
- The provider search, its `_order` and access rules, the
  `payment.payment_provider_worldline` xmlid lookup (including its
  `ValueError` when missing) and the `env` context.
- `file_open`'s addons-path resolution and the binary assets
  (`l10n_fr_payment/static/description/worldline_cawl.png` and
  `payment_worldline/static/description/icon.png`): no image bytes are
  claimed.
- The manifest (`countries`, `auto_install`, hooks registration), the
  translations, and the `payment` and `l10n_fr` addons themselves.
- Views, reports and HTTP clients: this addon has none.

## Unknown

- No differential run against Odoo. Expected values come from the source
  files above.
- Whether the real icon files load in a deployment is unverified: the file
  lookup and the PNG assets are not ported.
- `payment.provider.company_id` is required in Odoo, so a provider without a
  company is only an unsaved record. The port treats it as non-French, like a
  falsy empty recordset; Odoo does not exercise that case.
- The translated provider names: the port returns the English source strings.

## Intentional differences

- Recordsets and ORM records are plain readonly objects; Odoo `False` is
  `null`; record ids are numbers.
- Field names are camelCase (`image_128` is `image128`, `company_id` is
  `company`), and a domain is a plain object instead of a list of tuples.
- `sudo().write` calls become `BrandingWrite` plans carrying the target
  provider ids and the values.
- `_load_image_binary` takes the file reader as an argument instead of
  reading through `file_open`.
