# France - BIS3 integration for Chorus Pro

## Scope

Odoo 20 `l10n_fr_facturx_chorus_pro` extends the UBL BIS3 invoice export of
`account_edi_ubl_cii` for French public-sector customers reachable through
Chorus Pro: it adds export constraints, invoice header nodes and party
identification/legal-entity nodes, and three reference fields on
`account.move`.

The rewrite adds `packages/addon-l10n-fr-facturx-chorus-pro`: one root entry
point, `packages/addon-l10n-fr-facturx-chorus-pro/index.ts`, with `lib/`
private. Tests import only that root file. The package imports
`@odoo/addon-account-edi-ubl-cii` through its root entry for
`isCustomerBehindChorusPro`, `CHORUS_PRO_SIRET` and the `XmlNode`/
`RoutingIdentifierRef` types, so it is declared in tier 5 of
`.dependency-cruiser.cjs`, above `addon-account-edi-ubl-cii` (tier 4).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-fr-facturx-chorus-pro` and
unit-tested; it does not mean the XML writer, the ORM wiring, the views or the
report around it are ported.

## Method mapping

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_constraints` | `l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:12-23` | `chorusProExportInvoiceConstraints` (`lib/chorus-pro-constraints.ts`) | **Ported, verified**. When the customer is behind Chorus Pro: a missing customer SIRET, a missing SIRET for a French supplier and a missing VAT for a non-French supplier each add Odoo's constraint key and English message. Existing constraints are kept. Odoo mutates the dict returned by super; the port returns a new dict. Odoo case: `tests/test_ubl_export_bis3_fr.py::test_incomplete_siret_error`. DROM membership is from the source list, not an Odoo constraint test. |
| `_add_invoice_header_nodes` | `.../account_edi_xml_ubl_bis3.py:25-42` | `addChorusProInvoiceHeaderNodes` (`lib/chorus-pro-header.ts`) | **Ported, verified**. For a Chorus Pro customer, `buyer_reference` becomes `cbc:BuyerReference` and `purchase_order_reference` replaces the whole `cac:OrderReference` node written by the base builder; falsy values are skipped. Odoo mutates the node; the port returns a new one. |
| `_ubl_add_party_identification_nodes` | `.../account_edi_xml_ubl_bis3.py:44-72` | `addChorusProPartyIdentificationNodes` (`lib/chorus-pro-party.ts`) | **Ported, verified**. For a Chorus Pro customer the base `cac:PartyIdentification` list is discarded and rebuilt: SIRET under scheme `0009` for a French partner that has one, otherwise the VAT with `schemeID: None`, otherwise an empty list. Odoo cases: `test_invoice_customer_party_identifiers_partner_chorus_pro` (FR) and `test_export_invoice_chorus_pro_overseas_drom` (MQ asserts the SIRET and `{'schemeID': '0009'}`). |
| `_ubl_add_party_legal_entity_nodes` | `.../account_edi_xml_ubl_bis3.py:74-94` | `addChorusProPartyLegalEntityNodes` (`lib/chorus-pro-party.ts`) | **Ported, verified**. For a Chorus Pro customer and a French partner with a SIRET, `cac:PartyLegalEntity` is replaced by one node with `cbc:RegistrationName` and the SIRET under scheme `0009`; otherwise the base nodes stay. Same Odoo cases as the identification nodes. |
| `_is_customer_behind_chorus_pro` | `account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py:35-38` | `isCustomerBehindChorusPro` in `@odoo/addon-account-edi-ubl-cii` | **Ported in a peer package**, reused through its root entry. The routing scheme and endpoint must be exactly `0009:11000201100044`. |
| `CHORUS_PRO_SIRET` | `account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py:10` | `CHORUS_PRO_SIRET` in `@odoo/addon-account-edi-ubl-cii` | **Ported in a peer package** (`11000201100044`). |
| `_get_france_country_codes` | `l10n_fr/models/res_company.py:22-26` | `getFranceCountryCodes`, `FRANCE_COUNTRY_CODES` (`lib/france.ts`) | **Ported, verified**: the 13 codes in source order, a fresh list per call, and the case-sensitive membership test. |
| `_compute_is_france_country` | `l10n_fr/models/res_company.py:17-20` | `isFranceCountryCode` (`lib/france.ts`) | **Ported for the decision only**. The membership test is the port; the `res.company.is_france_country` field write is out of scope (ORM compute). |
| `_get_additional_identifier` | `odoo/addons/base/models/res_partner.py:1700-1705` | internal `getAdditionalIdentifier` (`lib/partner.ts`) | **Ported**, covered through the public functions. A JSON entry lookup returning None when absent; the empty-recordset branch is represented by null identifiers. |
| `account.move` fields `buyer_reference`, `contract_reference`, `purchase_order_reference` | `models/account_move.py:8-10` | header input of `addChorusProInvoiceHeaderNodes` | **Out of scope**: ORM field definitions. `buyer_reference` and `purchase_order_reference` are plain inputs of the header builder; `contract_reference` only feeds the views and the report. |
| Module-install alert for Chorus Pro | `account_edi_ubl_cii/models/account_move_send.py:61-72` | none | **Out of scope**: module registry lookup and UI alert. |
| `views/account_move_views.xml`, `views/report_invoice.xml` | `views/` | none | **Out of scope**: views and QWeb report. |
| XML serialization and export pipeline | `account/tools/dict_to_xml.py`, `account_edi_common.py:197-202` | none | **Out of scope**: no XML writer is ported. Node dicts keep Odoo's shape, including `schemeID: None` (the writer omits null attributes) and list-valued tags. |
| Translations | `i18n/` | none | **Out of scope**: the port returns Odoo's English source strings; the caller translates. |
| Data loading, manifest, module install | `__manifest__.py`, `__init__.py` | none | **Out of scope**: no module registry or data files. |

## Verified versus unknown

Verified by `packages/addon-l10n-fr-facturx-chorus-pro/tests/`:

- the France/DOM-TOM list, its fresh-copy semantics and the case-sensitive
  membership test (`france.test.ts`);
- each constraint key and message, the non-Chorus short circuit, the DROM
  supplier branch, the simultaneous reporting of several missing identifiers
  and the preservation of base constraints (`chorus-pro-constraints.test.ts`);
- the BuyerReference node, the replacement (not merge) of OrderReference,
  falsy-reference skipping and input immutability
  (`chorus-pro-header.test.ts`);
- the SIRET/scheme `0009` identification, the VAT fallback with
  `schemeID: null`, the empty-list reset, the legal-entity replacement and its
  non-French/SIRET-less guards, using the Nantes and Martinique values of the
  Odoo tests (`chorus-pro-party.test.ts`).

Unknown or not implemented:

- The full `_export_invoice` pipeline, XSD validation, PDF embedding and the
  generated XML bytes: only the node dictionaries are decided here.
- The `account.move` fields, onchange/compute wiring, views, report and
  translations.
- `_validate_identifier` and identifier normalization behind
  `_get_additional_identifier`: SIRET values are taken as stored, exactly as
  the Odoo extension reads them.
- The Belgian sibling test (`test_ubl_export_bis3_be.py`) exercises the same
  extension for a Belgian supplier; the party tests cover a non-French
  partner but not the whole BE export.

Evidence: `odoo-old/addons/l10n_fr_facturx_chorus_pro/` (models, tests,
views), `odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py`,
`odoo-old/addons/l10n_fr/models/res_company.py`,
`odoo-old/odoo/addons/base/models/res_partner.py` and the tests under
`packages/addon-l10n-fr-facturx-chorus-pro/tests/`.
