# Finland sale localization behavior

## Scope

Odoo 20 `l10n_fi_sale` (Finland - Sale) has one Python model file,
`models/sale.py`, which extends `sale.order` with the Finnish payment-reference
helpers, plus `__manifest__.py` and `i18n/`. The manifest depends on
`l10n_fi` and `sale` and sets `auto_install: True` (`__manifest__.py:3-14`).

`packages/addon-l10n-fi-sale` ports the pure arithmetic and the one write
decision. The public entry point is `packages/addon-l10n-fi-sale/index.ts`;
`lib/finnish-reference.ts` and `lib/sale-order.ts` stay private. Recordsets,
the ORM `write`, field storage, constraints, translations and module loading are
not ported, so no database or endpoint behavior is claimed.

The same reference algorithm also exists in `l10n_fi/models/account_move.py`
(with the extra RF creditor-reference variant
`compute_payment_reference_finnish_rf`). That addon is outside this package:
only the `l10n_fi_sale` copy is ported.

Odoo references are to the pinned `odoo-old` 20.0 checkout (`addons/l10n_fi_sale/`
and, for the expected values, `addons/l10n_fi/tests/test_references.py`).

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SaleOrder.write` | `models/sale.py:9-15` | `applyReferenceOnWrite` | **Ported, verified** for a truthy reference, the empty string, `False`, `null`, an absent key, unrelated fields and the invalid reference. Only the pure `vals` mapping is ported: it returns a shallow copy instead of Odoo's in-place mutation, and `super().write(vals)`, recordset iteration and access checks are not modelled. |
| `SaleOrder.number2numeric` | `models/sale.py:17-29` | `number2numeric` | **Ported, verified** for non-digit stripping, the `< 3` padding, the `> 19` cut, the unchanged 3..19 range and the empty result. The empty result raises `FinnishReferenceError` carrying Odoo's English message instead of `UserError`; the `is False` branch is unreachable because `re.sub` always returns a string. Gap: Odoo's `\D` keeps any Unicode decimal digit, while the port keeps ASCII digits only. |
| `SaleOrder.get_finnish_check_digit` | `models/sale.py:31-38` | `finnishCheckDigit` | **Ported, verified** for the 7/3/1 weights from the end, the next-decade subtraction and the `10 = 0` case. Odoo's Python `int(val)` raises `ValueError` on a non-digit; the port raises `FinnishReferenceError` with a port-specific message. |
| `SaleOrder.compute_payment_reference_finnish` | `models/sale.py:40-46` | `paymentReferenceFinnish` | **Ported, verified** against every Odoo reference vector, including the excess-length one, and the invalid case. |
| `_()` translation of the error message | `models/sale.py:21` | `REFERENCE_REQUIRES_DIGITS` | **Out of scope**: i18n. The English source string is returned. |
| manifest and `auto_install` | `__manifest__.py:3-14` | none | **Out of scope**: module loading and installation. The package imports no other addon, so no addon tier is declared. |
| `reference` field storage on `sale.order` | `sale`/`l10n_fi` base modules | none | **Out of scope**: schema and ORM fields belong to the database and app layers. |
| `i18n/` | `i18n/fi.po`, `i18n/l10n_fi_sale.pot` | none | **Out of scope**: translations. |

## Verified versus unknown

**Verified** by `packages/addon-l10n-fi-sale/tests/` (15 tests, 33 expects, two files): all seven reference vectors
Odoo asserts in `test_payment_reference_fi` (common values, the three
insufficient-length cases and the thirty-digit excess), the intermediate
normalized numbers and check digits they imply, the error message for a
digit-free reference, the `write` pass-through of falsy, absent and unrelated
values, the no-mutation copy, and the check-digit guard.

**Unknown**:

- Unicode decimal digits other than ASCII: Odoo keeps them and `int()` reads
  them; this port treats them as non-numeric.
- Non-string `number` or `reference` values. Odoo's `re.sub` would fail on a
  non-string; the TypeScript signature only accepts strings.
- Multi-record `write` behavior and any constraint or onchange that runs
  after it; the port decides one `vals` dictionary at a time.

## Evidence

- `odoo-old/addons/l10n_fi_sale/models/sale.py` (whole file, 46 lines)
- `odoo-old/addons/l10n_fi_sale/__manifest__.py`, `i18n/`
- `odoo-old/addons/l10n_fi/tests/test_references.py` for the expected reference
  values (the algorithm is identical)
- `packages/addon-l10n-fi-sale/tests/finnish-reference.test.ts`,
  `packages/addon-l10n-fi-sale/tests/sale-order.test.ts`
