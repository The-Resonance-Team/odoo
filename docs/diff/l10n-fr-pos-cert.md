# France Point of Sale certification (l10n_fr_pos_cert)

`packages/addon-l10n-fr-pos-cert` ports the pure, DB-free behavior of Odoo
20's `l10n_fr_pos_cert` (Odoo 20 @ 67611077d3ee). The public entry point is
`packages/addon-l10n-fr-pos-cert/index.ts`; implementation stays private under
`lib/`. The functions take plain values (ids, field values, numbers, dates,
flags) and return the computed value, the search domain, or the plan a patched
method would apply. Recordsets, ORM fields, database reads and writes, the
sequence service, dialogs, RPC calls, QWeb reports and the Point of Sale
frontend are not ported, so no database or UI behavior is claimed.

The addon depends on `l10n_fr_account` and `point_of_sale`. Neither is
imported: `_is_accounting_unalterable` belongs to the `l10n_fr` company model
and is a caller input (`accountingUnalterable`), and `point_of_sale` itself is
not ported in this repository (the `super()` answers the patches extend are
inputs such as `baseCanEditPayment` or `baseCanCancel`). The package imports
no addon package, so it declares no addon tier; its only runtime import is
`node:crypto` for SHA-256.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
covered by `packages/addon-l10n-fr-pos-cert/tests` against values derived from
the Odoo source; there is no differential Odoo run. "Unknown" means no
evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ORDER_FIELDS_BEFORE_17_4`, `ORDER_FIELDS_FROM_17_4`, `LINE_FIELDS` | `models/pos.py:42-44` | `ORDER_FIELDS_BEFORE_17_4`, `ORDER_FIELDS_FROM_17_4`, `LINE_FIELDS`, `orderFieldsFor` | **Ported, verified** for a truthy and an unset `pos_version` (empty string, false and null all select the legacy list, like Python truthiness). |
| `_compute_string_to_hash._getattrstring` | `models/pos.py:103-111` | `fieldValueToString`, `relationalValueToString` | **Ported, verified** for unset values (`False`), booleans, integer ids, Float/Monetary fields, strings, and many2one/one2many/many2many values. Relational ids keep the ORM-sorted order and duplicates collapse. |
| `collect_sorted_relational_ids` | `models/pos.py:113-133` | `HashOrderInput.sortedRelationalIds` | **Gap**: the per-comodel `search([('id', 'in', ids)])` is a database read the caller performs; the port consumes its sorted ids and reproduces `.get(model, [])` for a missing comodel (verified). |
| Python `str` of hashed values (`str(float)`, `str(list)`) | `models/pos.py:111` | `pythonFloatString`, `pythonListString` | **Ported, verified** for integral floats (`1.0`, `100.0`), decimals, exponent thresholds (`0.0001`, `1e-05`, `1e+16`, `1.23e+17`), negative zero and non-finite values. |
| `json.dumps(..., sort_keys=True, ensure_ascii=True, separators=(',', ':'))` | `models/pos.py:181-183` | `canonicalJson` (through `orderStringToHash`) | **Ported, verified** for sorted keys, compact separators, accents and astral characters (surrogate-pair `\\uXXXX` escapes), and control-character escaping. |
| `pos.order._compute_string_to_hash` | `models/pos.py:102-183` | `orderHashValues`, `orderStringToHash` | **Ported, verified** on a full 17.4+ order vector (hash `b00dda4a…`) and a legacy order (`partner_id` hashed, `pos_version` absent). The multi-order batch (one read for all orders) is the caller's; the port hashes one order. |
| `pos.order._compute_hash` | `models/pos.py:95-100` | `computeOrderHash` | **Ported, verified** against SHA-256 vectors (`abc`, `prevabc`) and the canonical vector above. |
| `pos.order._get_new_hash` | `models/pos.py:81-93` | `newOrderHash` | **Ported, verified**: no previous order hashes with an empty prefix; a previous order passes its stored hash. Finding the previous order and the logging are the caller's. |
| `pos.order._compute_previous_order` | `models/pos.py:56-79` | `previousOrderSearchDomain`, `computePreviousOrders` | **Ported, verified** for a chain across two companies, sequence 1 (no previous), sequence 0 (skipped), a missing candidate and a duplicate previous sequence (the Odoo `UserError` message). The search itself is the caller's. |
| `pos.order.write` pre-`super` guards | `models/pos.py:191-208` | `checkOrderWrite` | **Ported, verified** for a non-French company, a posted order with a hashed field (the error lists every field of the version), a draft order, other fields, posting `paid`/`done`, and hash/sequence overwrites. |
| `pos.order.write` post-`super` securing | `models/pos.py:210-217` | `shouldSecureOrder` | **Ported, verified** for each filter clause; `ir.sequence.next_by_id`, the two `write` calls and the hash computation order are out of scope. |
| `pos.order.line.write` | `models/pos.py:197-203` | `checkLineWrite` | **Ported, verified** for a hashed line field on a done or invoiced order, on a paid non-invoiced order, on a non-French company, a non-hashed field, and one locked line among several. |
| `pos.order._unlink_except_pos_so` | `models/pos.py:219-224` | `checkOrderUnlink` | **Ported, verified** for French and non-French companies. |
| `account.fiscal.position.write` | `models/account_fiscal_position.py:10-19` | `checkFiscalPositionWrite` | **Ported, verified** for `tax_ids` with a POS order using the position, without one, and another field with uses. |
| `pos.config.open_ui` | `models/pos.py:17-24` | `openUiDecision` | **Ported, verified**: a missing country raises the Odoo `UserError`; the timing check is requested only for an unalterable company with a current session. `super().open_ui()` (UI opening) is out of scope. |
| `pos.session._check_session_timing` | `models/pos.py:30-32` | `OpenFrontendPlan.timingCheckSessionIds` | **Ported** as the session set the check runs on. This addon's method only returns `True`; another addon may override it with a real check, which is a **Gap**. |
| `pos.session.open_frontend_cb` | `models/pos.py:34-39` | `openFrontendPlan` | **Ported, verified**: every session of an unalterable company is checked, and `opening_control` ones are stamped with `start_at`. The datetime write and `super()` are out of scope. |
| `pos.order.create` (`pos_version = release.version`) | `models/pos.py:185-189` | `HashOrderInput.posVersion` | **Gap**: the Odoo release string is the caller's input; the port only consumes it. |
| `account.sale.closing._interval_dates` | `models/account_closing.py:114-139` | `closingInterval`, `formatOdooDateTime` | **Ported, verified** for daily (24 hours), monthly (31 March → 29 February, 31 May → 30 April), annual (29 February → 28 February), seconds truncation and the three labels. `company` is unused by Odoo's method. |
| `account.sale.closing._compute_amounts` | `models/account_closing.py:66-112` | `planClosing`, `closingAmounts`, `closingName` | **Ported, verified** for a first closing (interval start), a previous closing (creation date, cumulative total, sequence filter), sequence 0 still filtering (Odoo tests identity, not truth), a previous closing without a last order, summed orders, an empty interval keeping the chain reference, and the no-order empty recordset. The `pos.order` search is the caller's. |
| `account.sale.closing._query_for_aml` | `models/account_closing.py:44-64` | none | **Out of scope**: SQL over `account_move_line` and the cursor. |
| `account.sale.closing._automated_closing` | `models/account_closing.py:148-165` | none | **Out of scope**: company search, `ir.sequence`, `create` and the cron. |
| `account.sale.closing.write`, `_unlink_never` | `models/account_closing.py:141-146` | `assertClosingImmutable` | **Ported, verified** (the same refusal for both). |
| `res.company._check_pos_hash_integrity` | `models/res_company.py:51-99` | `verifyHashChain`, `integrityReportValues`, `integrityOrderDomain`, `INTEGRITY_ORDER` | **Ported, verified** for an intact chain, a corrupted order (all later orders are reported because the stored hash still seeds the next check), first/last picked by `date_order` rather than sequence, the report values with `'None'` placeholders, and both `UserError`s (not unalterable, no flagged order). The search and cache invalidation are the caller's. |
| `ctx_tz` | `models/res_company.py:11-21` | `ChainOrder.displayDateOrder` | **Out of scope**: timezone conversion and `res.lang` date/time formats are presentation; the caller formats the date. |
| `build_order_info` | `models/res_company.py:55-58` | `ChainOrder.name`, `hash`, `displayDateOrder` | **Ported in part**: the report uses date, hash and name. The `(Receipt ref.: %s)` string and `write_date` are built by Odoo but never rendered by the template, so they are not modelled. |
| `res.company._action_check_pos_hash_integrity` | `models/res_company.py:48-49` | none | **Out of scope**: the report action and its xmlid. |
| `res.company.create`/`write` secure sequence | `models/res_company.py:29-46` | none | **Out of scope**: `ir.sequence` creation and company writes. |
| `_setup_inalterability` post-init hook | `__init__.py:11-18` | none | **Out of scope**: publisher-warranty ping and sequence creation. |
| Receipt hash block | `receipt/pos_order_receipt.xml:5-9` | `receiptShowsHash` | **Ported, verified** for a hash, an empty string, false and null. |
| Receipt old-unit-price block | `receipt/pos_order_receipt.xml:13-20` | `receiptShowsOldUnitPrice` | **Ported, verified** for each of the three conditions. |
| Receipt standard-unit-price `t-if` | `receipt/pos_order_receipt.xml:21-23` | `receiptShowsStandardUnitPrice` | **Ported, verified** for a basic receipt, an original price with and without hash, and a manual price. |
| `pos.order.receipt._order_receipt_generate_line_data` | `receipt/pos_order_receipt.py:9-13` | `showOldUnitPriceReceipt` | **Ported** as the value assigned to each line; building and returning the line-data list is out of scope. |
| `pos.order.receipt._show_old_unit_price` | `receipt/pos_order_receipt.py:15-41` | `showOldUnitPriceReceipt` | **Ported, verified** for a plain manual line, a non-manual line, tip product, reward line (present true/false and absent), event ticket, discount product with the module on and off, and loyalty trigger products (list, empty and absent method). |
| `GeneratePrinterData.generateLineData` | `static/src/js/generate_printer_data.js:7-17` | `showOldUnitPriceFrontend` | **Ported** as the value copied into `lineData.show_old_unit_price`; the printer-data merge is out of scope. |
| `PosOrderline.showOldUnitPrice` | `static/src/js/pos_order_line.js:5-15` | `showOldUnitPriceFrontend` | **Ported, verified** for a plain manual line, a non-manual line, reward line, tip line, e-wallet line, special-display product, event ticket, and discount product with the module on and off. |
| `PosOrderline._isGiftCardOrEWalletLine` | `static/src/js/pos_order_line.js:16-22` | `isGiftCardOrEWalletLine` | **Ported, verified** for an e-wallet program, a product template in the special list, outside it, and a missing list. |
| `PosStore.is_french_country` | `static/src/app/services/pos.js:7-17` | `isFrenchPosCountry`, `checkFrenchPosCountry`, `missingCountryAlert` | **Ported, verified** for the nine frontend codes, a missing country (alert flag), a non-French country, and the alert texts. The dialog service is out of scope. Note the frontend list omits `l10n_fr`'s BL, PM, YT and WF. |
| `PosStore.canEditPayment` | `static/src/app/services/pos.js:19-21` | `canEditPayment` | **Ported, verified** for French and non-French with both base answers. |
| `Chrome.setup` session check | `static/src/js/Chrome.js:7-23` | `sessionIsOutdated` | **Ported** as the decision that opens the popup; `getClosePosInfo` and the dialog are out of scope. |
| `ClosePosPopup.sessionIsOutdated` | `static/src/js/Popups/ClosePosPopup.js:5-14` | `sessionIsOutdated`, `sessionLimitDate` | **Ported, verified** for the strict limit boundary (exactly the limit is not outdated), a non-French POS and a session without start date. The browser's parsing of `start_at` is the caller's. |
| `ClosePosPopup.canCancel` | `static/src/js/Popups/ClosePosPopup.js:15-17` | `canCancelClosing` | **Ported, verified** for every base/outdated combination. |
| `views/pos_views.xml` payment `readonly` | `views/pos_views.xml:10-12` | `isFrenchPosCountry` | **Ported** as the country predicate; the view attribute itself is out of scope. |

## Verified versus unknown

Verified by `packages/addon-l10n-fr-pos-cert/tests` (`bun test`, 87 tests):
the hash field lists and value rendering, the full canonical vectors, SHA-256,
previous-order linking, the write guards, closing intervals and totals, the
integrity walk and report values, the receipt decisions and the POS session
decisions listed above.

Unknown:

- Python `str(float)` on values where JavaScript and Python shortest
  representations could disagree; the port follows the shortest round-trip
  digits of `Number.toString` and Python's fixed/scientific thresholds.
- Multi-order hashing: Odoo reads every order of the recordset at once and
  sorts relational ids with one search per comodel. The port hashes one order
  and takes the sorted ids as input, so a caller must preserve that batch
  order.
- `Date` parsing of Odoo datetime strings in the browser (`start_at`) and the
  local-time day addition around DST transitions; `sessionLimitDate` uses the
  same `setDate` operation as the source and the tests run in the local zone.
- An order with a missing (`False`) hash in the integrity chain: Odoo would
  concatenate `False` with a string and raise `TypeError`; the port takes a
  string hash.

## Out of scope

- ORM field definitions, storage, compute/store wiring, access rules and
  translations.
- Views, the QWeb receipt and hash report, assets, the cron data and the
  post-init hook.
- The Point of Sale frontend, dialogs, tours, printer data and the
  `pos.session`/`pos.order` database writes.
- `res.company` sequence creation, `ir.sequence` numbering, `account.sale.closing`
  SQL and cron, and the `account.move` amounts the closing aggregates.
- The receipt and report presentation (timezone, language date formats).

## Evidence

`odoo-old/addons/l10n_fr_pos_cert/models/pos.py`,
`models/account_closing.py`, `models/account_fiscal_position.py`,
`models/res_company.py`, `receipt/pos_order_receipt.py`,
`receipt/pos_order_receipt.xml`, `report/pos_hash_integrity.py`,
`static/src/js/generate_printer_data.js`, `static/src/js/pos_order_line.js`,
`static/src/js/Chrome.js`, `static/src/js/Popups/ClosePosPopup.js`,
`static/src/app/services/pos.js`, `views/pos_views.xml`,
`tests/test_hash.py`, `tests/test_string_to_hash.py` and the tests under
`packages/addon-l10n-fr-pos-cert/tests/`.
