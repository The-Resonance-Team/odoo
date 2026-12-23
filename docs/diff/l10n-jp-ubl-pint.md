# Japan UBL PINT behavior

`packages/addon-l10n-jp-ubl-pint` ports the pure part of Odoo 20's
`l10n_jp_ubl_pint`, the Japanese implementation of Peppol PINT Billing on top
of UBL BIS3. The public entry point is `packages/addon-l10n-jp-ubl-pint/index.ts`;
the modules under `lib/` stay private. The addon is small: it overlays
identifiers and a few document nodes on the inherited UBL builder and declares
the JP format to the partner. Recordsets, ORM fields, XML writing, the QWeb
templates and the uninstall hook are not ported, so no database or endpoint
behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's decision; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_pint_jp.py:23-25` | `exportPintJpInvoiceFilename` | **Ported, verified** for `INV/2019/00001` (the expected XML's name) and a slash-free name: every slash becomes `_` and the suffix is `_pint_jp.xml`. |
| `_get_customization_id` | `account_edi_xml_pint_jp.py:27-29` | `getPintJpCustomizationId` | **Ported, verified** for billing (`urn:peppol:pint:billing-1@jp-1`) and selfbilling (undefined). With the base `canExportSelfbilling`, selfbilling is not exportable for JP. |
| `_ubl_get_tax_subtotal_node` | `account_edi_xml_pint_jp.py:31-45` | `applyJpTaxSubtotalPercent` | **Ported (JP overlay only), verified** for a foreign-currency document with a company-currency subtotal (Percent filled), a document-currency subtotal and a same-currency document (untouched). The inherited PINT subtotal recomputation (`account_edi_ubl_pint.py:319-373`) and base node construction (`account_edi_ubl.py:1483-1518`) are a **Gap** (recorded as Unknown in [account_edi_ubl_cii](account-edi-ubl-cii.md)); the function takes the built node. |
| `_ubl_tax_totals_node_grouping_key` | `account_edi_xml_pint_jp.py:47-49` | `jpTaxTotalsNodeGroupingKey` | **Ported, verified** for a standard tax, a withholding tax (the total key is kept, unlike PINT), a company-currency subtotal on a foreign-currency document (kept, unlike PINT) and the CEN-EN16931 exemption-reason injection (bypassed). The body is the base `account_edi_ubl.py:1550-1573` implementation, composed from the already ported `ublDefaultTaxCategoryGroupingKey`. |
| `_ubl_add_customization_id_node` | `account_edi_xml_pint_jp.py:51-54` | `addJpCustomizationIdNode` | **Ported, verified**: the JP PINT billing id replaces any inherited value. Inherited node construction is out of scope (XML nodes). |
| `_ubl_add_profile_id_node` | `account_edi_xml_pint_jp.py:56-59` | `addJpProfileIdNode` | **Ported, verified**: `urn:peppol:bis:billing` is forced even when a PINT selfbilling profile was set. |
| `_ubl_add_invoice_period_nodes` | `account_edi_xml_pint_jp.py:61-72` | `addJpInvoicePeriodNodes` | **Ported, verified** for an empty period with an invoice (both dates take the invoice date), a filled period and no invoice (both unchanged). The date is a plain string; `False` becomes `null`. |
| `_ubl_add_party_legal_entity_nodes` | `account_edi_xml_pint_jp.py:74-84` | `clearJpPartyLegalEntityCompanyIds` | **Ported (JP CompanyID clearing), verified** for a JP commercial partner (CompanyID set to null on every node), a non-JP partner (unchanged) and no node. The inherited ISO 6523 node construction (`account_edi_ubl.py:862-876`) is a **Gap** (Unknown in [account_edi_ubl_cii](account-edi-ubl-cii.md)); the function takes the built nodes. |
| `_export_document_node_constraints` | `account_edi_xml_pint_jp.py:86-91` | `exportJpDocumentNodeConstraints` | **Ported (the pop), verified**: `cen_en16931_supplier_vat_country_code` and `cen_en16931_customer_vat_country_code` are removed whatever their value; other keys are kept. The inherited PINT/CEN constraint checks are a **Gap** (Unknown in [account_edi_ubl_cii](account-edi-ubl-cii.md)). |
| `_get_import_file_type` | `account_move.py:7-14` | `classifyPintJpImportFileType` | **Ported, verified**: the JP customization id returns `account.edi.xml.pint_jp` before the generic classification; other files fall back on `classifyUblCiiImportFileType`. |
| `invoice_edi_format` selection | `res_partner.py:7` | `PINT_JP_EDI_FORMAT` constant | **Out of scope**: an ORM field selection. The format key is kept for the pure helpers. |
| `_get_edi_builder` | `res_partner.py:9-13` | `getPintJpEdiBuilderFormat` | **Ported, verified** for `pint_jp` (`account.edi.xml.pint_jp`), a base format and an unknown format (null). |
| `_get_ubl_cii_formats_info` | `res_partner.py:15-19` | `getPintJpUblCiiFormatsInfo` | **Ported, verified**: the JP entry is `{countries: ['JP'], onPeppol: true}`, the inherited entries are kept, JP suggests `pint_jp` and it is a Peppol format. |
| `uninstall_hook` | `__init__.py:4-5` | none | **Out of scope**: ORM cleanup (`_clear_removed_edi_formats`). |
| Model inheritance and templates | `account_edi_xml_pint_jp.py:4-17` | none | **Out of scope**: the `_inherit` MRO, the abstract model, QWeb templates and XML writing. |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-jp-ubl-pint/tests/`: the
filename, both customization-id results, the forced customization/profile
nodes, the invoice-period fallback, the JP legal-entity CompanyID clearing, the
company-currency tax-subtotal Percent, the four grouping-key decisions, the two
dropped constraints, the JP import identification and the partner format/builder
entries.

Unknown or not implemented:

- ORM fields, recordset iteration, the `invoice_edi_format` selection and the
  uninstall hook.
- The full inherited UBL/PINT document construction: tax-subtotal
  recomputation, tax-category nodes, party legal-entity ISO 6523 nodes,
  constraint checks and the XML serialization. Their status stays in
  [account_edi_ubl_cii](account-edi-ubl-cii.md).
- Translations: the constraint messages and the format label are not returned.

Evidence: `odoo-old/addons/l10n_jp_ubl_pint/` (`__manifest__.py`,
`__init__.py`, `models/`, `tests/test_jp_ubl_pint.py`,
`tests/expected_xmls/invoice.xml`), `odoo-old/addons/account_edi_ubl_cii/models/`
(`account_edi_ubl.py`, `account_edi_ubl_pint.py`,
`account_edi_ubl_cen_en16931.py`, `account_move.py`, `res_partner.py`), and the
tests under `packages/addon-l10n-jp-ubl-pint/tests/`.