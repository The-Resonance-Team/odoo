# Australia & New Zealand UBL PINT behavior

`packages/addon-l10n-anz-ubl-pint` ports the pure part of Odoo 20's
`l10n_anz_ubl_pint`, the Australia & New Zealand specialization of the Peppol
PINT billing builder (`account.edi.ubl_pint`) on top of
`account_edi_ubl_cii`. The public entry point is
`packages/addon-l10n-anz-ubl-pint/index.ts`; implementation stays private
under `lib/` ([packages/README.md](../../packages/README.md)). Recordsets are
plain values: ORM fields, QWeb templates, the XML writer, the import pipeline,
views, reports and the uninstall hook are not ported, so no database,
attachment or endpoint behavior is claimed.

Values are transcribed from the addon source and from its expected document
`tests/expected_xmls/invoice.xml`: supplier AU with VAT `11225459588` and EAS
0151, customer NZ with VAT `49098576` and EAS 0088, one `S` 10% tax subtotal
of 200 on 2000, NZD invoice currency with AUD tax currency.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's branches; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_pint_anz.py:23-25` | `pintAnzExportInvoiceFilename` | **Ported, verified** for `INV/18-19/0001` (the expected XML's `cbc:ID`) and a name without a slash. |
| `_get_customization_id` | `account_edi_xml_pint_anz.py:27-29` | `pintAnzCustomizationId` | **Ported, verified**: billing returns `urn:peppol:pint:billing-1@aunz-1`, self-billing returns undefined (Odoo `None`). |
| `_ubl_default_tax_category_grouping_key` | `account_edi_xml_pint_anz.py:35-56` | `pintAnzTaxCategoryGroupingKey` | **Ported, verified** for a GST-registered supplier keeping the BIS3 key, a non-GST supplier remapped to `O` with the percent kept, a zero percent becoming null `[aligned-ibrp-o-05-aunz]`, no tax data, a non-percentage tax (no key), and no mutation of the base key. **Gap**: the PINT cash-rounding guard of the parent (`account_edi_ubl_pint.py:163-169`) is not in the ported base key, as recorded in [Account EDI UBL/CII](account-edi-ubl-cii.md). |
| `_add_invoice_header_nodes` | `account_edi_xml_pint_anz.py:58-63` | `pintAnzProfileIdNode` | **Ported, verified**: the Peppol billing profile id is written unconditionally, overriding PINT's self-billing value. |
| `_ubl_add_party_legal_entity_nodes` | `account_edi_xml_pint_anz.py:65-89` | `pintAnzPartyLegalEntityNodes`, `partnerHasVat` | **Ported, verified**: AU VAT uses ABN scheme 0151 and NZ VAT NZBN scheme 0088 (both from the expected XML), a void VAT falls back on the routing identifier, and another country or no identifier leaves the parent value untouched. `partnerHasVat` is base `_compute_has_vat` (`odoo/addons/base/models/res_partner.py:942-945`). **Gap**: the `_get_preferred_routing_identifier_vals` selection is an input, not ported (the same gap as the base ledger). |
| `_ubl_add_customization_id_node` | `account_edi_xml_pint_anz.py:91-94` | `pintAnzCustomizationIdNode` | **Ported, verified**: the PINT A-NZ id replaces the BIS3 id and other document keys are kept. |
| `_export_invoice_constraints` | `account_edi_xml_pint_anz.py:100-153` | `pintAnzExportInvoiceConstraints` | **Ported, verified** for the five A-NZ checks and their exact English messages: invalid or missing tax category, `O` subtotal with a non-zero amount for GST and non-GST suppliers, the 2-digit zero test (0.004 passes, 0.005 fails), the duplicate `O` breakdown (GST only), the AU 0151 / NZ 0088 EAS checks per partner type, and the parent constraint merge. **Gap**: the parent constraints themselves (the BIS3/PINT document-node block) are the caller's; only the A-NZ block is ported. |
| `_get_import_file_type` | `account_move.py:7-14` | `classifyPintAnzImportFileType` | **Ported, verified**: the PINT A-NZ id is recognized before the parent attached-document branch (as Odoo checks it before `super()`), and BIS3, A-NZ, UBL 2.0 and empty descriptors fall back on the UBL/CII identification. |
| `invoice_edi_format` selection | `res_partner.py:8` | none | **Out of scope**: field storage. |
| `_get_edi_builder` | `res_partner.py:10-14` | `pintAnzEdiBuilderFormat` | **Ported, verified**: `pint_anz` maps to `account.edi.xml.pint_anz`, other formats delegate to the UBL/CII builder, an unknown format is null. |
| `_get_ubl_cii_formats_info` | `res_partner.py:16-20` | `pintAnzFormatsInfo` | **Ported, verified**: `pint_anz` is added for AU and NZ, on Peppol, sequence 90, so it is listed after `ubl_a_nz` per country and wins the suggested-format and Peppol-format selection; the base entries are kept. Odoo mutates the map, this returns a copy. |
| `uninstall_hook` | `__init__.py:5-6` | none | **Out of scope**: ORM cleanup of the removed EDI format. |

The PINT parent methods this addon inherits but does not change (notes,
delivery, payment means, tax subtotal, monetary totals, PINT-EU constraints,
import pipeline) are mapped in [Account EDI UBL/CII](account-edi-ubl-cii.md)
and stay out of scope or unknown there.

## Verified versus unknown

Verified by `packages/addon-l10n-anz-ubl-pint/tests/`: the filename and
customization id, the two header nodes (including the no-mutation check), the
tax category remap branches, the party legal entity identifiers and their
fallback, every A-NZ constraint branch and message, the import file
identification, and the partner format/builder selections.

Unknown or not implemented:

- Whole-document XML output: the QWeb templates and the XML writer are not
  ported, and no full-document comparison with `invoice.xml` is made; it only
  supplies individual expected values.
- The PINT base chain beyond this addon's own overrides: profile and type
  codes, withholding notes, delivery collapse, payment means, tax subtotal
  recomputation, payable rounding and prepaid amount.
- The parent constraint blocks and the BIS3/PINT document-node constraints.
- `_get_preferred_routing_identifier_vals` and the identifier metadata; the
  routing identifier is an input. `l10n_au_is_gst_registered` is a boolean
  input: it is a `res.company` field of the AU localization, and
  `addon-l10n-au` is not on this branch.
- The translations of the constraint messages: the English source strings
  are returned.
- The uninstall hook and the partner format storage.

Evidence: `odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py`,
`models/account_move.py`, `models/res_partner.py`, `__init__.py`,
`tests/expected_xmls/invoice.xml`, `odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl_pint.py`,
and the tests under `packages/addon-l10n-anz-ubl-pint/tests/`.