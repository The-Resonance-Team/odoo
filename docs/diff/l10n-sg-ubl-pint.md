# Singapore UBL PINT behavior

`packages/addon-l10n-sg-ubl-pint` ports the pure part of Odoo 20's
`l10n_sg_ubl_pint`, the Singapore specialization of the Peppol PINT billing
builder (`account.edi.xml.pint_sg`) on top of `account_edi_ubl_cii`. The
public entry point is `packages/addon-l10n-sg-ubl-pint/index.ts`;
implementation stays private under `lib/`
([packages/README.md](../../packages/README.md)). Recordsets are plain values:
ORM fields, QWeb templates, the XML writer, the import pipeline, views,
reports and the manifest hooks are not ported, so no database, attachment or
endpoint behavior is claimed.

Values are transcribed from the addon source and from its expected document
`tests/expected_xmls/invoice.xml`: supplier and customer in SG, supplier VAT
`197401143C` and UEN `00192200M`, customer VAT `S16FC0121D` and UEN
`197401143C`, one `SR` 9% tax subtotal on a EUR invoice of an SGD company,
with the signed totals `1000.0` / `1090.0` SGD.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's branches; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_pint_sg.py:25-27` | `pintSgExportInvoiceFilename` | **Ported, verified** for `INV/2019/00001` (the expected XML's `cbc:ID`) and a name without a slash. |
| `_get_customization_id` | `account_edi_xml_pint_sg.py:33-35` | `pintSgCustomizationId` | **Ported, verified**: billing returns `urn:peppol:pint:billing-1@sg-1`, self-billing returns undefined (Odoo `None`), so `_can_export_selfbilling` is false (the base decision is not re-ported). |
| `_add_invoice_header_nodes` | `account_edi_xml_pint_sg.py:37-61` | `pintSgAddInvoiceHeaderNodes` | **Ported, verified**: the Peppol billing profile id and the document UUID are always written; a foreign invoice currency adds the two `cac:AdditionalDocumentReference` entries of [BR-53-GST-SG] with the company currency name and the signed untaxed/total amounts (`1000.0` / `1090.0` from the expected document); the same currency keeps an existing list, a foreign one replaces it; the input is not mutated (Odoo mutates it). **Gap**: the currency comparison is by name instead of record identity (names are unique), and the amounts stay JS numbers in `_text`; Python's float stringification (`1000.0`) belongs to the XML writer, which is not ported. |
| `_ubl_add_customization_id_node` | `account_edi_xml_pint_sg.py:63-66` | `pintSgCustomizationIdNode` | **Ported, verified**: the PINT SG id replaces the BIS3/PINT-EU text, other attributes of the node are kept (Odoo mutates only `_text`), a missing node is created and the input is not mutated. |
| `_export_invoice_constraints_new` | `account_edi_xml_pint_sg.py:68-88` | `pintSgExportInvoiceConstraintsNew` | **Ported logic, unreachable in Odoo**: every tax category must be in `SG_TAX_CATEGORIES` (`sg_vat_category_required` otherwise) and the `SG_GST_CODES_REQUIRING_ADDRESS` codes check the seller street and post code; parent constraints are copied, not mutated; later subtotals overwrite earlier keys; a missing subtotal/category list iterates nothing instead of raising `KeyError` (documented reduction). **Gap**: nothing calls `_export_invoice_constraints_new` on the UBL/PINT chain in Odoo 20 (only `account_edi_xml_cii_facturx._export_invoice` does), so the SG messages never reach `_export_invoice`; the port keeps the logic as written. The parent constraint blocks are the caller's, and the required-field message is rendered from the name-derived `res.partner` label and the given display name instead of `fields_get`. |
| `_l10n_sg_get_uuid` | `account_move.py:9-15` | `pintSgInvoiceUuid` | **Ported, verified** against Python `uuid.uuid5` vectors for two namespaces and move ids, with number/bigint/string ids agreeing, the version-5/variant bits, and the `uuid.UUID` brace and `urn:uuid:` forms; an invalid database UUID throws like `uuid.UUID`. The `ir.config_parameter` read of `database.uuid` is the caller's. |
| `_get_import_file_type` | `account_move.py:17-24` | `classifyPintSgImportFileType` | **Ported, verified**: the PINT SG customization id is recognized before the parent branches (even on a CII root), and UBL SG, BIS3, UBL 2.0 and empty descriptors fall back on the UBL/CII identification. The XML tree lookup is the caller's; the descriptor carries the values. |
| `invoice_edi_format` selection | `res_partner.py:8` | `PINT_SG_EDI_FORMAT` | **Out of scope**: field storage. The selection value is exported as a constant. |
| `_get_edi_builder` | `res_partner.py:10-14` | `pintSgEdiBuilderFormat` | **Ported, verified**: `pint_sg` maps to `account.edi.xml.pint_sg`, other formats delegate to the UBL/CII builder, an unknown format is null. |
| `_get_ubl_cii_formats_info` | `res_partner.py:16-20` | `pintSgFormatsInfo` | **Ported, verified**: `pint_sg` is added for SG, on Peppol, with sequence 90, so a SG partner suggests it over `ubl_sg` for both the UBL/CII and Peppol suggestions; other countries keep their suggestion; the base entries are kept and the base map is not mutated (Odoo mutates it). |
| `_peppol_modules_document_types` | `res_company.py:8-16` | `addPintSgDocumentTypes` | **Ported, verified**: the two PINT SG identifiers (`SG PINT Invoice`, `SG PINT CreditNote`) are registered under `l10n_sg_ubl_pint`, other modules are kept and the input map is not mutated (Odoo mutates it). The base map of `account_peppol` is the caller's. |
| `SG_TAX_CATEGORIES` | `account_edi_xml_pint_sg.py:6` | `SG_TAX_CATEGORIES`, `isSgTaxCategory` | **Ported, verified**: the exact 14 codes. |
| `SG_GST_CODES_REQUIRING_ADDRESS` | `account_edi_xml_pint_sg.py:7` | `SG_GST_CODES_REQUIRING_ADDRESS`, `sgRequiresSellerAddress` | **Ported, verified**: the exact 9 codes, a subset of the category set; `NG` and `OS` are accepted categories without the address requirement. |
| `l10n_sg_unique_entity_number` (UEN) | `l10n_sg/models/res_partner.py:7-24`, `res_company.py:10` | none | **Out of scope**: stored/related field and its compute/inverse. This addon has no UEN helper; the UEN is an input of the party nodes (endpoint scheme `0195`), handled by [Account EDI UBL/CII](account-edi-ubl-cii.md) and the caller. |
| `post_init_hook`, `uninstall_hook` | `__manifest__.py:12-13`, `__init__.py` | none | **Out of scope**: ORM setup/cleanup of the EDI format. |
| Views, reports, data files | none in this addon | none | **Not applicable**: the addon ships only the expected XML test document. |

The PINT parent methods this addon inherits but does not change (notes,
delivery, payment means, tax subtotal, monetary totals, PINT-EU constraints,
import pipeline) are mapped in [Account EDI UBL/CII](account-edi-ubl-cii.md)
and stay out of scope or unknown there.

## Verified versus unknown

Verified by `packages/addon-l10n-sg-ubl-pint/tests/` (44 tests): the filename
and customization id, the header nodes with and without a currency conversion
and their no-mutation checks, the customization id node, the derived UUID
vectors, the GST category sets and predicates, the constraint merge, category
and address branches, the import file identification, the partner
format/builder selections and the Peppol document types.

Unknown or not implemented:

- Whole-document XML output: the QWeb templates and the XML writer are not
  ported; the expected document only supplies individual values.
- The PINT base chain beyond this addon's own overrides: profile and type
  codes, withholding notes, delivery collapse, payment means, tax subtotal
  recomputation, payable rounding and prepaid amount.
- The parent constraint blocks and the fact that `_export_invoice_constraints_new`
  is never invoked; whether Odoo intends to wire it is unknown.
- The parent import pipeline, XML parsing and the resolved values the import
  override extends.
- The translations of the messages: the English source strings are returned.
- The manifest hooks, the partner UEN fields, the Peppol registration flows
  and the views.

Evidence: `odoo-old/addons/l10n_sg_ubl_pint/` (`models/`, `tests/`,
`__manifest__.py`), `odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py`,
`account_edi_xml_ubl_bis3.py`, `account_edi_ubl_pint.py`,
`account_edi_ubl_pint_eu.py`, `odoo-old/addons/account_peppol/models/res_company.py`
and the tests under `packages/addon-l10n-sg-ubl-pint/tests/`.
