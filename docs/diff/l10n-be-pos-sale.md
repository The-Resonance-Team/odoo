# Belgium POS sale localization behavior

`packages/addon-l10n-be-pos-sale` ports the pure part of Odoo 20's
`l10n_be_pos_sale`, the link module between `pos_sale` and `l10n_be`. Its
whole behavior is one `pos.config` data-read override and a `PaymentScreen`
patch. The public entry point is `packages/addon-l10n-be-pos-sale/index.ts`;
`lib/intracom.ts`, `lib/pos-config.ts` and `lib/payment-screen.ts` stay
private. ORM recordsets, the POS session, the OWL component and the dialog
service are replaced by plain values and returned plans: the caller passes the
already-read records, the resolved fiscal position and the order lines, and
gets back the records and decisions Odoo would produce. No database, asset or
endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosConfig._load_pos_data_read` | `l10n_be_pos_sale/models/pos_config.py:7-14` | `bePosDataReadRecords` | **Ported, verified** for a Belgian company with the fiscal position, a non-Belgian company, no country, a lowercase `be`, a missing fiscal position, a fiscal position without tax, an empty read and an existing `_intracom_tax_ids` value. `super()._load_pos_data_read` is not reproduced: the caller supplies its result. Odoo mutates the first record; the port returns a new array and a new first record. |
| `self.env.company.country_code == 'BE'` | `l10n_be_pos_sale/models/pos_config.py:10` | `isBelgianCountryCode` with `BePosDataContext.countryCode` | **Ported, verified** for `BE`, `FR`, `be`, an empty code and no country. `res.company.country_code` is a related `country_id.code`; the ORM relation is not modelled, the caller passes the code. |
| `account.chart.template.with_company(company_id.root_id).sudo().ref('fiscal_position_template_3', False)` | `l10n_be_pos_sale/models/pos_config.py:11` | `BE_INTRACOM_FISCAL_POSITION_XMLID` and `BePosDataContext.intracomFiscalPosition` | **Partially ported**: the xmlid constant and the "falsy means absent" check are ported, the chart-template lookup, the `root_id` company, `sudo` and record rules are caller inputs. The branch-company case (`test_pos_branch_company_access`, tests:73-101) is not reproduced. |
| `read_records[0]['_intracom_tax_ids'] = intracom_fpos.tax_ids.ids` | `l10n_be_pos_sale/models/pos_config.py:12-13` | `bePosDataReadRecords` | **Ported, verified**: only the first record is touched, the ids keep fiscal-position order, an empty tax set stores `[]`, and the input records are left untouched. `tax_ids.ids` order comes from the passed `taxIds` array; the ORM recordset order is not modelled. |
| `PaymentScreen.setup` mounted hook | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:8-15` | `paymentScreenMountedPlan` | **Ported**: the decision is returned as `{ setToInvoice }`; the OWL lifecycle and the `currentOrder.setToInvoice(true)` side effect are not. |
| `PaymentScreen.toggleIsToInvoice` | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:16-27` | `toggleIsToInvoicePlan` | **Ported, verified** for both branches: `showAlert` with the Odoo title and body, or `toggle` for `super.toggleIsToInvoice`. The dialog service and the `super` call are not reproduced. |
| `PaymentScreen.checkIsToInvoice` | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:28-42` | `checkIsToInvoice` | **Ported, verified** for the Belgian/non-Belgian company, no country, origin order present/absent, intracom tax present/absent, missing or empty `_intracom_tax_ids`, null `tax_ids`, exact tax-id matching and origin/tax on different lines. Odoo returns true or undefined; the port returns a boolean. |
| `has_origin_order` | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:30` | private `hasOriginOrder` | **Ported, verified** for a truthy origin and `false`/`null`/`undefined`. JavaScript truthiness is used, like the Odoo expression. |
| `has_intracom_taxes` | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:31-33` | private `hasIntracomTaxes` | **Ported, verified** for an intracom tax, another tax, null `tax_ids` and missing `_intracom_tax_ids`; the optional chains keep their falsy semantics. |
| `_t("This order needs to be invoiced")`, `_t("If you do not invoice ...")` | `l10n_be_pos_sale/static/src/js/PaymentScreen.js:19-22` | `BE_INVOICE_REQUIRED_TITLE`, `BE_INVOICE_REQUIRED_BODY` | **Ported as source strings**: `_t` is not applied, so the English text is returned in every language. |
| Tours `PosSettleOrderIsInvoice`, `PosSettleOrderTryInvoice`, `test_pos_branch_company_access` | `l10n_be_pos_sale/static/tests/tours/l10n_be_pos_sale_tour.js` | scenarios in `tests/payment-screen.test.ts` | **Out of scope as tours**: the two invoice tours' expected outcomes are transcribed as unit scenarios; the browser, the POS UI and the branch-access tour are not reproduced. |

### Verified versus unknown

Verified by `packages/addon-l10n-be-pos-sale/tests/pos-config.test.ts` and
`packages/addon-l10n-be-pos-sale/tests/payment-screen.test.ts`: the first-record
injection with fiscal-position order, an empty tax set, overwriting, the empty
read, pass-through for a non-Belgian company or a missing fiscal position,
input immutability and array identity; and the payment-screen decisions from
the Odoo scenarios: a settled order with the intracom tax needs an invoice
(`test_settle_order_is_invoice`, tests:18-71, tour steps
`isInvoiceButtonChecked` then the alert dialog), a settled order without that
tax does not, and a company outside Belgium can invoice
(`test_settle_order_can_invoice`, tests:104-126).

Unknown or not implemented:

- The base `_load_pos_data_read` payload (server version, base URL, unit UoM,
  opening balance, taxes and every other key `super()` adds); only the
  `l10n_be_pos_sale` keys are ported.
- `account.chart.template` resolution, `sudo`, `company_id.root_id`,
  multi-company record rules and the `env.company` versus `company_id` split.
- The OWL `PaymentScreen` patch, the mounted lifecycle, the dialog service,
  `currentOrder.setToInvoice`, `super.toggleIsToInvoice` and the POS order
  state machine.
- The POS tours and their browser harness, the `pos_sale` settling UI and the
  branch-company access tour.
- `_t` translations (`i18n/*.po`), the manifest's `depends`/`auto_install`
  metadata and the asset bundles.
- The runtime type of `_intracom_tax_ids` and `tax_ids[].id` in the POS
  JavaScript payload: the port types them as numbers.

Evidence: `odoo-old/addons/l10n_be_pos_sale/models/pos_config.py`,
`odoo-old/addons/l10n_be_pos_sale/static/src/js/PaymentScreen.js`,
`odoo-old/addons/l10n_be_pos_sale/static/tests/tours/l10n_be_pos_sale_tour.js`,
`odoo-old/addons/l10n_be_pos_sale/tests/test_l10n_be_pos_sale.py`,
`odoo-old/addons/point_of_sale/models/pos_config.py:333-334` and the tests under
`packages/addon-l10n-be-pos-sale/tests/`.
