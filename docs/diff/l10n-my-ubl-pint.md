# Malaysia UBL PINT behavior

`packages/addon-l10n-my-ubl-pint` ports the pure part of Odoo 20's
`l10n_my_ubl_pint`, the Malaysian specialization of the Peppol PINT billing
builder (`account.edi.xml.pint_my`) on top of `account_edi_ubl_cii`. The
public entry point is `packages/addon-l10n-my-ubl-pint/index.ts`;
implementation stays private under `lib/`
([packages/README.md](../../packages/README.md)). Recordsets are plain values:
ORM fields, QWeb templates, the XML writer, the import pipeline, views,
reports and the uninstall hook are not ported, so no database, attachment or
endpoint behavior is claimed.

Values are transcribed from the addon source and from its expected documents
`tests/expected_xmls/invoice_no_taxes.xml` and `invoice_with_sst.xml`:
supplier and customer in MY, supplier VAT `C2584563200` (customer
`C2584563201`), SST `NA` in the first document and
`A01-2345-67891012` / `A01-2345-67891013` in the second, one `SA` 10% and
one `SE` 8% tax subtotal on MYR/EUR.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's branches; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_pint_my.py:15-17` | `pintMyExportInvoiceFilename` | **Ported, verified** for `INV/2019/00001` (the expected XML's `cbc:ID`) and a name without a slash. |
| `_ubl_default_tax_category_grouping_key` | `account_edi_xml_pint_my.py:23-49` | `pintMyTaxCategoryGroupingKey` | **Ported, verified**: no tax data returns no key (Odoo returns before the parent, unlike A-NZ); an SST-registered supplier gets `SA` for a non-service tax and `SE` for a service one (from the expected document); a zero tax gets `E`; no SST gets `O` with the base percent kept; a non-percentage tax has no key; the scheme is forced to `VAT` even in a GST country; the base key is not mutated. **Gap**: the PINT cash-rounding guard of the parent (`account_edi_ubl_pint.py:163-169`) is not in the ported base key, as recorded in [Account EDI UBL/CII](account-edi-ubl-cii.md). |
| `_get_customization_id` | `account_edi_xml_pint_my.py:51-53` | `pintMyCustomizationId` | **Ported, verified**: billing returns `urn:peppol:pint:billing-1@my-1`, self-billing returns undefined (Odoo `None`). |
| `_ubl_add_tax_totals_nodes` | `account_edi_xml_pint_my.py:55-66` | `pintMyTaxTotalNodes` | **Ported, verified**: an empty list gets one zero tax total with `cbc:TaxAmount` formatted on the currency decimals (`0.00` for MYR, `0` for JPY) and no subtotal, matching `invoice_no_taxes.xml`; a non-empty list is returned as a copy. **Gap**: the parent aggregation that produces the tax totals is the caller's. |
| `_ubl_add_party_tax_scheme_nodes` | `account_edi_xml_pint_my.py:68-80` | `pintMyPartyTaxSchemeNodes` | **Ported, verified**: a MY commercial partner replaces the list with the SST number (or `NA`) under `NOT_EU_VAT` (both expected documents); another country leaves the parent value untouched. |
| `_ubl_add_accounting_supplier_party_tax_scheme_nodes` | `account_edi_xml_pint_my.py:82-95` | `pintMySupplierTaxSchemeNode` | **Ported, verified**: a MY supplier appends its VAT (or `NA`) under `GST` after the SST node (both expected documents); another country appends nothing. |
| `_ubl_add_customization_id_node` | `account_edi_xml_pint_my.py:97-100` | `pintMyCustomizationIdNode` | **Ported, verified**: the PINT MY id replaces the BIS3 id, the other document keys are kept and the input is not mutated. |
| `_ubl_add_profile_id_node` | `account_edi_xml_pint_my.py:102-105` | `pintMyProfileIdNode` | **Ported, verified**: the Peppol billing profile id is always written, overriding PINT's self-billing value. |
| `_export_invoice_constraints` | `account_edi_xml_pint_my.py:111-131` | `pintMyExportInvoiceConstraints` | **Ported, verified**: `tax_on_line` and `cen_en16931_tax_line` are dropped, other parent constraints are kept and the input is not mutated; a missing parent key is not an error. Faithful quirk: Odoo compares the `cbc:ID` node (a `{'_text': ...}` dict) to the string `'O'`, so the SST message is unreachable for the node shapes its own builder produces; the port keeps the comparison and a test pins that an `O` node does not set the message. **Gap**: the parent constraint blocks are the caller's; only the MY block is ported. |
| `_import_ubl_invoice_add_customer_values` | `account_edi_xml_pint_my.py:137-146` | `pintMyImportCustomerValues` | **Ported, verified**: a sale looks up `AccountingCustomerParty`, any other document `AccountingSupplierParty`, and the PartyLegalEntity `CompanyID` becomes the VAT (both expected documents' ids); an absent node leaves the parent VAT untouched; an absent `CompanyID` is written as null. The tree is a two-call ElementTree surface (`find`/`findtext`), so the XML parsing stays the caller's. **Gap**: the parent customer values it extends. |
| `_get_import_file_type` | `account_move.py:7-14` | `classifyPintMyImportFileType` | **Ported, verified**: the PINT MY customization id is recognized before the parent's attached-document/CII/UBL branches (even on a CII root), and BIS3, UBL 2.0 and empty descriptors fall back on the UBL/CII identification. |
| `invoice_edi_format` selection | `res_partner.py:8` | none | **Out of scope**: field storage. |
| `_get_edi_builder` | `res_partner.py:18-22` | `pintMyEdiBuilderFormat` | **Ported, verified**: `pint_my` maps to `account.edi.xml.pint_my`, other formats delegate to the UBL/CII builder, an unknown format is null. |
| `_get_ubl_cii_formats_info` | `res_partner.py:24-28` | `pintMyFormatsInfo` | **Ported, verified**: `pint_my` is added for MY, on Peppol, with no sequence (Odoo's default 100), so a MY partner suggests it as its Peppol format; the base entries are kept and the base map is not mutated (Odoo mutates it). |
| `_commercial_fields` | `res_partner.py:30-32` | none | **Out of scope**: field metadata for company-dependent storage. |
| `sst_registration_number`, `ttx_registration_number` | `res_partner.py:9-16`, `res_company.py:5-17` | none | **Out of scope**: stored and related fields. They are inputs of the ported functions. |
| `uninstall_hook` | `__init__.py:5-6` | none | **Out of scope**: ORM cleanup of the removed EDI format. |
| Report and form views | `views/*.xml` | none | **Out of scope**: QWeb report and view inheritance. |
| Tax ID / TIN validation | none | none | **Not applicable**: this addon declares no validator; the TIN handling lives in `l10n_my_edi` ([Malaysia e-invoicing](l10n-my-edi.md)). |

The PINT parent methods this addon inherits but does not change (notes,
delivery, payment means, tax subtotal, monetary totals, PINT-EU constraints,
import pipeline) are mapped in [Account EDI UBL/CII](account-edi-ubl-cii.md)
and stay out of scope or unknown there.

## Verified versus unknown

Verified by `packages/addon-l10n-my-ubl-pint/tests/` (39 tests): the filename
and customization id, the two header nodes and their no-mutation checks, the
tax category branches and their GST-to-VAT scheme, the zero tax total with its
currency decimals, the party tax scheme nodes and their `NA` fallbacks, the
constraint merge/removals and the node-comparison quirk, the import file
identification, the import customer lookup for both party roles, and the
partner format/builder selections.

Unknown or not implemented:

- Whole-document XML output: the QWeb templates and the XML writer are not
  ported; the expected documents only supply individual values.
- The PINT base chain beyond this addon's own overrides: profile and type
  codes, withholding notes, delivery collapse, payment means, tax subtotal
  recomputation, payable rounding and prepaid amount.
- The parent constraint blocks and the BIS3/PINT document-node constraints.
- The parent import pipeline, XML parsing and the resolved customer values
  the override extends.
- The translations of the constraint message: the English source string is
  returned.
- The uninstall hook, the partner/company fields and the views.

Evidence: `odoo-old/addons/l10n_my_ubl_pint/` (`models/`, `tests/`,
`views/`, `__init__.py`), `odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py`,
`account_edi_ubl_pint.py`, `account_edi_xml_ubl_bis3.py` and the tests under
`packages/addon-l10n-my-ubl-pint/tests/`.
