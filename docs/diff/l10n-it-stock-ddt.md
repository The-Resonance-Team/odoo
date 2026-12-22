# Italy stock DDT

## Scope

Odoo 20 `l10n_it_stock_ddt` bridges Italian transport documents (DDT,
Documento di Trasporto) and the invoices they belong to. Its Python side is
three files: `models/account_invoice.py` (110 lines),
`models/stock_picking.py` (98) and the post-init hook in `__init__.py`
(15). The rest is views, report templates, the FatturaPA `DatiDDT` template,
security and translations.

The rewrite lives in `packages/addon-l10n-it-stock-ddt`: one root entry
point, `index.ts`, with `lib/` private (`ddt-document.ts` document-type
features, `ddt-links.ts` the FIFO picking link, `ddt-invoice.ts` the DDT set,
action and template values, `ddt-sequence.ts` picking print and sequence
decisions). Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_it_stock_ddt/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-it-stock-ddt` and
unit-tested; it does not mean the ORM writes, sequence allocation or report
rendering around it is ported. Odoo `False` is `null`, recordsets become
plain refs keyed by id, and record-to-record relations become id pools.

## Method mapping

### `account.move` (`models/account_invoice.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_it_ddt_ids`, `l10n_it_ddt_count` fields | `11-12` | none | **Out of scope**: computed field storage and wiring. `computeDdtIds` decides their values. |
| `_l10n_it_edi_document_type_mapping` | `14-22` | `documentTypeMapping` | **Ported**: every TDxx except TD07 gets `direct_invoice: true`, and TD24 (out invoice, imported as in invoice) is added not direct. The base mapping belongs to `l10n_it_edi`, which is not in this package: the caller passes it, and an existing TD24 keeps its position. Evidence `tests/ddt-document.test.ts`. |
| `_l10n_it_edi_invoice_is_direct` | `24-29` | `invoiceIsDirect` | **Ported**: every linked DDT must be done on the invoice date; no DDT is direct, an unset `date_done` or `invoice_date` never matches. Exercised end to end by Odoo's `test_deferred_invoice` (`tests/test_edi.py`, DDTs on 2020-02-02, invoice on 2020-02-03, so TD24). |
| `_l10n_it_edi_features_for_document_type_selection` | `31-34` | `featuresForDocumentTypeSelection` | **Ported**: the base features plus `direct_invoice`. Evidence `tests/ddt-document.test.ts`. |
| `_get_ddt_values` | `36-81` | `getDdtValues` | **Ported**: posted customer invoices only; per product line, the done outgoing moves to a customer location are matched FIFO against the posted customer invoice lines of their sale lines, converting invoice quantities to the product UoM, so an invoice only claims the deliveries it covers. Odoo test cases mirrored: `test_ddt_flow_2` and `test_ddt_invoice_links_only_covered_pickings` (`tests/test_ddt.py`). Evidence `tests/ddt-links.test.ts`. |
| `_compute_ddt_ids` | `83-95` | `computeDdtIds` | **Ported** per invoice: only an Italian customer invoice links DDTs; the ids are the FIFO map keys and the count their length. The Many2many assignment is the caller's. Odoo's `test_ddt_flow` asserts the first invoice links its picking, which is the single-picking case covered here. |
| `get_linked_ddts` | `97-105` | `linkedDdtsAction` | **Ported**: the `ir.actions.act_window` dict with `list,form`, the picking model, the English name and the `id in` domain. Executing the action is the caller's. |
| `_l10n_it_edi_get_values` | `107-110` | `ediTemplateValues` | **Ported**: adds `ddt_dict` (the FIFO map) to the base template values without mutating them. The FatturaPA template rendering is out of scope. |

### `stock.picking` and `stock.picking.type` (`models/stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| transport reason/method/details, parcels, DDT number and print-button fields | `10-24` | `DDT_TRANSPORT_REASONS`, `DDT_TRANSPORT_METHODS`, `DDT_DEFAULTS` | **Ported as values**: both selections verbatim (including the `attemped_sale` typo and the `Returned goods` label) and the defaults `sale`, `sender`, one parcel. Field storage, tracking and readonly flags are out of scope. |
| `_compute_l10n_it_show_print_ddt_button` | `26-49` | `showPrintDdtButton` | **Ported**: Italian, done and locked, then outgoing or a dropship (supplier to customer) whose first move has a partner. No Odoo unit test targets the flag; evidence `tests/ddt-sequence.test.ts` covers each branch. |
| `_action_done` | `51-54` | `selectDdtNumberPickings` | **Ported** for the decision: only pickings whose picking type has a DDT sequence consume a number, in recordset order. `ir.sequence.next_by_id()` and the field write are the caller's. |
| `l10n_it_ddt_sequence_id` field | `60` | none | **Out of scope**: Many2one storage. It is an input of the sequence functions. |
| `_get_dtt_ir_seq_vals` | `62-69` | `getDdtSequenceVals` | **Ported**: `<warehouse> Sequence <code>` or `Sequence <code>`, and the `<code>DDT` prefix. The English source string is untranslated. Evidence `tests/ddt-sequence.test.ts`. |
| `create` | `71-87` | `ddtSequenceCreateValues` | **Ported** for the condition (Italian company, outgoing type, no DDT sequence) and the sequence payload (`no_gap`, padding 5, company), including the `sequence_code` fallback to the sequence prefix. `ir.sequence.create` and the write-back are the caller's. |
| `write` | `89-97` | `getDdtSequenceVals` | **Gap** for the picking-type loop and the write to `ir.sequence`; the name/prefix payload it writes is ported. Odoo reads `vals['warehouse_ids']` (plural) when `warehouse_id` is in `vals`, which raises `KeyError` for the usual write; that branch is not modelled. |

### Post-init hook (`__init__.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_create_picking_seq` | `6-15` | `postInitDdtSequenceValues` | **Ported** for the payload: one `no_gap` sequence per outgoing picking type with a warehouse, company from the warehouse, prefix `<code>DDT`, padding 5, and the hook's own name format with double spaces (`<warehouse>  Sequence  <code>`). The search, `ir.sequence.create` and the field write are the caller's. |

## Out of scope

- Views (`views/`), report templates (`report/`), the DDT report and its
  action, the FatturaPA `DatiDDT` template (`data/`), translations and
  security.
- All ORM writes, computed-field storage and wiring, and `ir.sequence`
  allocation.
- The `l10n_it_edi` base document-type mapping and selection engine; only
  this addon's contribution to it is ported.
- The `l10n_it_ddt_id` single-DDT field from `l10n_it_edi` that the DDT
  template and invoice report also read.
- The stock, sale and account flows the addon builds on (picking validation,
  backorders, invoicing, UoM conversion itself, which comes from
  `@odoo/addon-uom`).

## Unknown

- No differential run against Odoo. Expected values are transcribed from the
  source and the cited Odoo tests.
- Odoo unions the linked pickings into a recordset ordered by
  `stock.picking._order` (`priority desc, scheduled_date asc, id desc`);
  `computeDdtIds` returns the FIFO map key order instead. The set and the
  count are the same, the order is not claimed.
- `relatedInvoiceLines` must be supplied in Odoo recordset order
  (`account.move.line._order`); the stable FIFO sort only preserves ties.
- `_get_ddt_values` raises `IndexError` when a line has several related moves
  but no posted customer invoice line; the port throws an `Error` with a
  message instead.
- Sorting mixed unset/set `invoice_date` values raises in Python; the port
  sorts unset first.
- The exact behavior of the unmodelled `write` warehouse branch.

## Intentional differences

- Odoo `False` is `null`, recordsets are plain refs keyed by id, and the
  dict returned by `_get_ddt_values` is a `Map` with picking ids as keys.
- Payload dicts that Odoo consumes by name (`ddt_dict`, the window action's
  `view_mode`/`res_model`/`domain`) keep their Odoo keys; input objects use
  camelCase.
- English source strings are returned untranslated.
- Python error paths (`KeyError`, `IndexError`) become thrown `Error`s with
  readable messages.
