# Account EDI UBL/CII

## Scope

Odoo 20 `account_edi_ubl_cii` builds and imports electronic invoices in UBL
(BIS3, XRechnung, NLCIUS, A-NZ, SG, E-FFF) and CII (Factur-X/ZUGFeRD) syntax. It
also carries the shared tax-category/exemption decisions, the UBL/CII base
line helpers, the partner routing identifiers and the format suggestions.

The rewrite adds `packages/addon-account-edi-ubl-cii`: one root entry point,
`packages/addon-account-edi-ubl-cii/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-account-edi-ubl-cii` sits in tier 4, above
`addon-account` (tier 3), whose move/journal selections it imports, and uses
`@odoo/pkg-currency` for Odoo's float helpers.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_edi_ubl_cii/` and `addons/account/`). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-edi-ubl-cii` and
unit-tested; it does not mean the XML writers, the import pipeline against the
ORM, the QWeb templates, the wizards or the views around it are ported.

## Method mapping

### `account.edi.common` (`models/account_edi_common.py`)

| Odoo 20 method or value | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TAX_EXEMPTION_MAPPING` | `28-124` | `TAX_EXEMPTION_MAPPING` | **Ported** verbatim in `lib/tax-exemption-mapping.ts`. |
| `GST_COUNTRY_CODES` | `126-129` | `GST_COUNTRY_CODES` | **Ported**. |
| `COCONTRACTANT_DEFAULT_NOTE` | `132-135` | none | **Out of scope**: translated note text; the caller passes the resolved note to `getTaxExemptionReason`. |
| `SUPPORTED_FILE_TYPES` | `140-147` | `SUPPORTED_FILE_TYPES` | **Ported**. |
| `FloatFmt` | `150-186` | `FloatFmt` | **Ported** as a class with `toString`/`toJSON` (Odoo subclasses float). Uses `@odoo/pkg-currency` `floatRound`/`floatIsZero`. |
| `_vals_to_etree`, `_etree_to_string` | `197-202` | none | **Out of scope**: XML writer. |
| `_define_document_type` | `204-208` | `defineDocumentType` | **Ported** for the plain document type value. |
| `_get_document_type` | `210-211` | `getDocumentType` | **Ported**. |
| `_is_document` | `213-214` | `isDocument` | **Ported**. |
| `module_installed` | `216-217` | none | **Out of scope**: module registry. |
| `format_float` | `219-222` | `formatFloat` | **Ported**: null stays null, otherwise round then `float_repr`. |
| `_get_currency_decimal_places` | `224-226` | none | **Out of scope**: reads a currency record; decimal places are plain inputs in the port. |
| `_find_value` | `228-237` | none | **Out of scope**: XML tree lookup. |
| `_can_export_selfbilling` | `239-240` | `canExportSelfbilling` | **Ported** with the BIS3 override: the base has no self-billing customization, so the function is false without one. |
| `_get_belgian_cocontractant_note` | `242-247` | none | **Out of scope**: fiscal position lookup and the translated default note; the note is an input of `getTaxExemptionReason`. |
| `_is_cocontractant_fiscal_position` | `249-255` | none | **Out of scope**: chart-template and fiscal-position records. |
| `_turn_price_unit_positive` | `257-268` | `ublTurnBaseLinesPriceUnitAsAlwaysPositive` | **Ported**: same body as the UBL helper below; one canonical function serves both. Odoo mutates the base lines, the port returns copies. |
| `_get_document_type_code_vals` | `270-271` | `getDocumentTypeCodeVals` | **Ported**: no code by default. |
| `_vat_is_equal` | `273-291` | `vatIsEqual` | **Ported**: spaces/dots ignored, Swiss suffix and dashes dropped, country prefixes (ISO or VAT variant) stripped from both sides. Odoo case: `tests/test_partner_routing_fields.py` (VAT routing identifiers). |
| `_validate_taxes` | `297-304` | none | **Out of scope**: tax repartition validation lives in `account`/`pkg-tax`. |
| `_get_tax_category_code` | `306-364` | `getTaxCategoryCode` | **Ported**: explicit code, Spanish Canary/Ceuta zips, domestic exempt/reverse-charge/standard, EEA VAT rules, otherwise rate-based. |
| `_get_tax_exemption_reason` | `366-408` | `getTaxExemptionReason` | **Ported**: explicit code+reason, Belgian co-contractant note, code-only mapping, then the E/G/K defaults. The note is an input; translated texts are English. |
| `_check_required_fields` | `414-448` | `checkRequiredFields` | **Ported** for the dict branch: at least one named field must be set; an empty record is missing; the custom message is returned. The recordset branch (`fields_get`/`display_name`) is out of scope, so the built message is the caller's. |
| `_invoice_constraints_common` | `454-459` | `invoiceConstraintsCommon` | **Ported** for the decision: a real line that requires a tax and has none yields the constraint. The English message is returned under Odoo's key. |
| `_flatten_multilevel_constraints` | `461-593` | `flattenMultilevelConstraints` | **Ported**, including residuals, custom config, indentation and the missing-title error. Odoo cases: `tests/test_multilevel_constraints.py` (all seven tests are reproduced). Titles and messages are not translated. |
| `_get_default_notes` | `599-600` | none | **Out of scope**: hook returning an empty dict. |
| `_import_fix_line_price_unit_quantity_discount` | `606-616` | `fixLinePriceUnitQuantityDiscount` | **Ported**: recompute quantity/discount/price so the subtotal matches the line total at the currency precision. |
| `_import_invoice_ubl_cii` | `618-671` | none | **Out of scope**: ORM import pipeline. |
| `_add_logs_import_invoice_ubl_cii`, `_log_import_invoice_ubl_cii` | `672-685` | none | **Out of scope**: chatter logging. |
| `_import_attachments` | `687-723` | `prepareEmbeddedAttachment` | **Ported** for the name/raw normalization: supported mimetype, non-blank text, file stem plus extension, whitespace removed and padding fixed. The attachment creation and main-attachment switch are out of scope. |
| `_import_partner` | `725-782` | none | **Out of scope**: partner search/create and VAT check. |
| `_import_partner_bank` | `784-804` | `importPartnerBankPartnerRole` | **Ported** for the partner role decision (invoice partner for customer refunds/vendor bills, company partner for customer invoices/vendor refunds). The bank search/create and the write are out of scope. |
| `_import_document_allowance_charges` | `806-847` | none | **Out of scope**: tax search and line values. |
| `_import_currency` | `849-863` | none | **Out of scope**: currency search. |
| `_import_description` | `865-871` | `getImportDescription` | **Ported**: each non-empty note becomes an escaped paragraph. |
| `_import_prepaid_amount` | `873-880` | none | **Out of scope**: `formatLang` log message. |
| `_import_lines` | `882-907` | none | **Out of scope**: record pipeline. |
| `_import_rounding_amount` | `909-943` | `computeRoundingAmounts` | **Ported** for the amounts: document rounding, zero check and company amount through the inverse rate. The invoice line creation is out of scope. |
| `_retrieve_invoice_line_vals` | `944-967` | none | **Out of scope**: XML tree and deferred dates. |
| `_retrieve_rebate_val` | `969-980` | `retrieveRebateVal` | **Ported**: explicit rebate, else gross minus net price unit, else 0. |
| `_retrieve_charge_allowance_vals` | `983-1000` | `retrieveChargeAllowanceVals` | **Ported**: charges with the line quantity, allowances summed as discount. |
| `_get_basis_qty` | `1002-1007` | `getBasisQty` | **Ported**: the base quantity, 1 when absent or zero. |
| `_retrieve_line_vals` | `1009-1151` | none | **Unknown**: the line extraction over the XML tree (price unit, discount, quantity inference) is not ported; its helpers are (basis quantity, rebate, charges, price fix). Odoo cases exist under `tests/test_ubl_import_bis3_invoice_be_decode_invoice_line.py` and `tests/test_cii_facturx_fr_decode_invoice_line.py`. |
| `_get_line_label` | `1153-1155` | `getLineLabel` | **Ported**: product name then line name. |
| `_import_product` | `1157-1158` | none | **Out of scope**: product search. |
| `_import_vehicle` | `1160-1250` | none | **Unknown**: VIN/license-plate extraction from the XML tree and the fleet search are not ported. Odoo case: `tests/test_ubl_import_bis3_invoice_be_retrieve_vehicle.py`. |
| `_need_vehicle_id` | `1252-1253` | `needVehicleId` | **Ported**: vendor bills when `fleet.vehicle` exists. |
| `_retrieve_fixed_tax` | `1255-1275` | none | **Out of scope**: tax search. |
| `_retrieve_taxes` | `1277-1337` | none | **Out of scope**: tax matching. |
| `_retrieve_line_charges` | `1339-1367` | none | **Unknown**: the pure price-unit/discount update from line charges is not ported. |
| `_get_document_allowance_charge_xpaths`, `_get_invoice_line_xpaths`, `_correct_invoice_tax_amount` | `1369-1378` | none | **Out of scope**: hooks and XML correction. |
| `_import_init_collected_values` and the collected-values pipeline | `1380-1944` | none | **Out of scope**: ORM import pipeline (customer, currency, bank, products, taxes, base lines, writes). Odoo cases: the `tests/test_ubl_import_*` and `test_cii_import_*` suites. |
| `_import_invoice_write_collected_values` | `1946-1975` | none | **Out of scope**: writes. |
| `_import_invoice_fix_taxes_amounts` | `1977-2060` | none | **Unknown**: the pure tax-amount correction heuristic is not ported. |
| `_import_invoice_post_processing` | `2062-2087` | none | **Out of scope**: ORM postprocessing. |
| `_generate_pdf_attachment` | `2089-2137` | none | **Out of scope**: PDF. |

### `account.edi.cii` (`models/account_edi_cii.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_cii_add_invoice_config_vals` | `27-62` | none | **Unknown**: the billing-period decision from deferred dates is not ported; the tax engine calls are out of scope. |
| `_cii_add_values_delivery_date`, `_cii_add_values_billing_dates` | `64-69` | none | **Out of scope**: plain setters. |
| `_cii_get_default_tax_grouping_key` | `71-112` | `ciiGetDefaultTaxGroupingKey` | **Ported**: scheme always VAT, percentage none for O and 0 for a negative factor, withholding on a negative amount, default 0% exempt key without tax data. |
| `_cii_get_default_applicable_trade_tax_grouping_key` | `114-127` | `ciiGetDefaultApplicableTradeTaxGroupingKey` | **Ported**: the default key without withholding. |
| `_cii_is_recycling_contribution_tax` | `129-139` | `isRecyclingContributionTax` | **Ported** (shared with the UBL version, same body). |
| `_cii_is_excise_tax` | `141-151` | `isExciseTax` | **Ported** (shared with the UBL version). |
| `_cii_extract_cash_rounding_lines` | `153-161` | `ciiExtractCashRoundingLines` | **Ported**. |
| `_cii_extract_early_pay_discount_lines` | `163-175` | `ciiExtractEarlyPayDiscountLines` | **Ported**. |
| The CII node builders (`_cii_add_*`, `_cii_get_*_node`) | `177-474` | none | **Out of scope**: XML node construction over recordsets. |
| `_cii_is_vat_void` | `476-479` | `ciiIsVatVoid` | **Ported**: the conventional void placeholders. |
| The CII party/settlement node builders | `481-818` | none | **Out of scope**: XML node construction. |
| `_cii_constraints` and `_cii_check_*` | `820-925` | none | **Unknown**: the pure constraint checks are not ported. Odoo cases: `tests/test_cii_export_facturx_fr.py`. |
| The CII import pipeline | `927-1555` | none | **Out of scope**: ORM import; `_import_cii_invoice_line_add_price_unit_quantity_discount` (`:1220-1347`) is an **Unknown** gap on top of the shared price fix. |

### `account.edi.ubl` (`models/account_edi_ubl.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_find_value` | `44-50` | none | **Out of scope**: XML tree lookup. |
| `_ubl_is_recycling_contribution_tax`, `_ubl_is_excise_tax`, `_ubl_is_reverse_charge_tax` | `52-86` | `isRecyclingContributionTax`, `isExciseTax`, `isReverseChargeTax` | **Ported**. |
| `_ubl_is_early_payment_base_line`, `_ubl_is_global_discount_base_line`, `_ubl_is_cash_rounding_base_line` | `88-110` | `isEarlyPaymentBaseLine`, `isGlobalDiscountBaseLine`, `isCashRoundingBaseLine` | **Ported**. |
| `_ubl_should_export_early_payment_discount_as_line` and the two siblings | `112-134` | `ublShouldExportAsLine` | **Ported** with the PINT and CEN-EN16931 overrides: the base UBL family exports as lines, the other two do not. |
| `_ubl_default_*_grouping_key` | `136-304` | `ublDefault*GroupingKey` | **Ported**: tax category, subtotal/category, subtotal, total, allowance/charge early payment and global discount, payable withholding and classified tax category. Odoo mutates some keys; the port returns copies. |
| `_ubl_turn_base_lines_price_unit_as_always_positive` | `306-314` | `ublTurnBaseLinesPriceUnitAsAlwaysPositive` | **Ported**. |
| `_ubl_turn_emptying_taxes_as_new_base_lines` | `316-356` | none | **Unknown**: depends on the tax dispatch helpers of `account.tax` and is not ported. |
| `_ubl_add_values_*` | `362-378` | none | **Out of scope**: plain setters. |
| The line/party/delivery/payment node builders | `381-1461` | none | **Out of scope**: XML node construction over recordsets. |
| `_ubl_get_tax_category_node`, `_ubl_get_tax_subtotal_node`, `_ubl_get_tax_total_node` | `1463-1548` | none | **Unknown**: the pure node values are not ported. |
| `_ubl_tax_totals_node_grouping_key` | `1550-1573` | none | **Unknown**: the grouping decision is not ported. |
| `_ubl_add_tax_totals_nodes` to `_fill_document_values` | `1575-2002` | none | **Out of scope**: XML node construction and document values. |
| `_get_document_nsmap` | `2004-2016` | `getUblDocumentNsmap` | **Ported**: the four invoice-side document types including self-billing. |
| `_get_document_type_code_node` | `2018-2021` | none | **Out of scope**: hook returning nothing. |
| `_export_document` | `2023-2035` | none | **Out of scope**: XML assembly. |
| `_ubl_add_values_document_type` | `2037-2049` | `getDocumentTypeFromMoveType` | **Ported**: the move-type to document-type decision. |
| `_ubl_get_collapsed_base_line_grouping_key` | `2051-2059` | none | **Out of scope**: hook returning an empty dict. |
| `_preprocess_base_lines` | `2061-2130` | none | **Unknown**: the tax preprocessing is not ported. |
| `_init_invoice_export_values`, `_export_invoice` | `2132-2180` | none | **Out of scope**: XML assembly. |
| `_import_ubl_init_collected_values` | `2182-2183` | none | **Out of scope**: import pipeline. |
| `_get_import_document_amount_sign` | `2185-2198` | `getUblImportDocumentAmountSign` | **Ported**: Invoice is an invoice or a negative refund, CreditNote a refund. Odoo cases: `tests/test_ubl_import_bis3_invoice_be.py` (credit-note imports). |
| The UBL import pipeline | `2200-3138` | none | **Out of scope**: ORM import, except the two helpers below. |
| `_fix_price_unit_quantity_discount` | `2571-2575` | `fixLinePriceUnitQuantityDiscount` | **Ported**: delegates to the common helper. |
| `_import_ubl_invoice_line_add_price_unit_quantity_discount` | `2577-2696` | none | **Unknown**: the full line price inference is not ported; the shared fix is. |
| `_import_attachments` | `3093-3133` | none | **Unknown**: the UBL-specific embedded attachment scan is not ported; the shared normalization is. |
| `_ubl_import_invoice` | `3138-3201` | none | **Out of scope**: import entry point. |

### `account.edi.xml.ubl_20` (`models/account_edi_xml_ubl_20.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `24-25` | `exportInvoiceFilename` | **Ported**. |
| `_export_invoice` | `27-51` | none | **Out of scope**: XML assembly. |
| `_get_document_template` | `53-58` | `getDocumentTemplate` | **Ported**. |
| `_get_document_nsmap` | `60-71` | `getUbl20DocumentNsmap` | **Ported**. |
| `format_float` | `73-74` | `FloatFmt` | **Ported**: the builder formats through `FloatFmt`. |
| `_get_tags_for_document_type` | `76-102` | `getTagsForDocumentType` | **Ported**. |
| `_is_document_allowance_charge` | `104-106` | `isDocumentAllowanceCharge` | **Ported**. |
| `_get_invoice_node` and the invoice/line/header node builders | `112-509` | none | **Out of scope**: XML node construction. |
| `_add_document_currency_vals` | `515-521` | `computeCurrencyVals` | **Ported**: suffix, decimals and name of the currency in use. |
| `_add_document_tax_grouping_function_vals` | `523-549` | none | **Out of scope**: tax engine grouping. |
| `_add_document_monetary_total_vals` | `551-608` | none | **Unknown**: the monetary-total arithmetic is not ported. |
| `_get_address_node` | `614-629` | `getAddressNode` | **Ported**. |
| `_get_party_node` | `631-676` | `getPartyNode` | **Ported**: name fallbacks, optional tax scheme, NOT_EU_VAT decision. |
| `_get_financial_account_node` | `678-700` | `getFinancialAccountNode` | **Ported**: spaces stripped, BIC branch only with a BIC. |
| `_add_document_tax_total_nodes`, `_add_tax_total_node_in_company_currency` | `706-726` | none | **Out of scope**: XML nodes. |
| `_get_tax_total_node`, `_get_tax_subtotal_node`, `_get_tax_category_node` | `728-785` | none | **Unknown**: the pure node values are not ported. |
| `_add_document_monetary_total_nodes` to `_get_document_allowance_charge_node` | `787-897` | none | **Out of scope**: XML nodes. |
| `_add_document_line_vals` | `899-902` | none | **Out of scope**: calls the two ported helpers. |
| `_add_document_line_total_vals` | `904-923` | `computeDocumentLineTotal` | **Ported**: fixed taxes join the total when exported as allowance/charges and kept by the grouping function. The tax aggregation is the caller's. |
| `_add_document_line_gross_subtotal_and_discount_vals` | `925-966` | `computeGrossSubtotalAndDiscount` | **Ported**: recycling taxes removed, gross subtotal from the discount factor, gross price unit and discount amounts. |
| `_add_document_line_id_nodes` to `_add_document_line_price_nodes` | `968-1089` | none | **Out of scope**: XML nodes. |
| `_get_line_discount_allowance_charge_node` | `1024-1039` | `getLineDiscountAllowanceChargeNode` | **Ported**: no node for a zero discount; allowance (95) when positive, charge when negative. |
| `_get_line_fixed_tax_allowance_charge_nodes` | `1041-1061` | `getLineFixedTaxAllowanceChargeNodes` | **Ported**: AEO charge when positive, 100 allowance when negative. |
| `_add_document_line_pricing_reference_nodes` | `1091-1092` | none | **Out of scope**: empty hook. |
| `_export_invoice_constraints` | `1098-1109` | none | **Unknown**: the constraint checks are not ported. |
| `_import_retrieve_partner_vals`, `_get_postal_address` | `1112-1138` | none | **Out of scope**: XML tree reads. |
| `_import_invoice_ubl_cii`, `_import_fill_invoice` | `1140-1215` | none | **Out of scope**: import pipeline. |
| `_get_tax_nodes`, `_get_*_xpaths`, `_get_product_xpaths` | `1217-1278` | none | **Out of scope**: XML tree constants. |
| `_correct_invoice_tax_amount` | `1280-1312` | none | **Out of scope**: ORM line correction. |

### `account.edi.xml.cii` (`models/account_edi_xml_cii_facturx.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_find_value` | `33-35` | none | **Out of scope**: XML tree lookup. |
| `_export_invoice_filename` | `37-40` | `exportInvoiceFilename` | **Ported**: ZUGFeRD name for a German customer, Factur-X otherwise. |
| `_export_invoice_ecosio_schematrons` | `42-46` | `ciiEcosioSchematrons` | **Ported**: the shared CII schematron ids. |
| `_export_invoice_constraints`, `_check_required_tax`, `_check_non_0_rate_tax` | `48-109` | none | **Unknown**: the constraint checks are not ported. Odoo case: `tests/test_cii_export_facturx_fr.py`. |
| `_get_scheduled_delivery_time` | `111-114` | `getScheduledDeliveryTime` | **Ported**: delivery date or invoice date. |
| `_get_invoicing_period` | `116-119` | `getInvoicingPeriod` | **Ported**: the invoice date. |
| `_get_exchanged_document_vals` | `121-128` | none | **Out of scope**: document values. |
| `_export_invoice_vals`, `_export_invoice` | `130-284` | none | **Out of scope**: XML assembly. |
| `_import_retrieve_partner_vals`, `_get_postal_address` | `286-302` | none | **Out of scope**: XML tree reads. |
| `_import_fill_invoice` | `304-363` | none | **Out of scope**: import pipeline. |
| `_get_tax_nodes`, `_get_*_xpaths` | `365-411` | none | **Out of scope**: XML tree constants. |
| `_get_import_document_amount_sign` | `417-433` | `getCiiImportDocumentAmountSign` | **Ported**: 381/261 are refunds, 380/389/527 invoices unless the grand total is negative. Odoo cases: `tests/test_cii_import_facturx_fr.py`. |
| `_export_invoice_new`, `_export_invoice_constraints_new`, `_get_invoice_node` | `439-478` | none | **Out of scope**: XML assembly. |
| `_get_document_nsmap` | `461-468` | `getCiiDocumentNsmap` | **Ported**. |
| `_import_invoice_ubl_cii`, `_import_prepare_missing_customer_create_values` | `484-503` | none | **Out of scope**: import pipeline. |

### `account.edi.xml.ubl_21` (`models/account_edi_xml_ubl_21.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `13-14` | `exportInvoiceFilename` | **Ported**. |
| `_get_invoice_node`, `_add_invoice_header_nodes`, `_add_document_allowance_charge_nodes`, `_add_invoice_line_period_nodes`, `_add_document_line_allowance_charge_nodes` | `20-75` | none | **Out of scope**: XML node construction. |

### `account.edi.xml.ubl_bis3` (`models/account_edi_xml_ubl_bis3.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_is_customer_behind_chorus_pro` | `35-38` | `isCustomerBehindChorusPro` | **Ported**: the 0009:11000201100044 routing id. |
| `_export_invoice_filename` | `43-44` | `exportInvoiceFilename` | **Ported**. |
| `_can_export_selfbilling` | `50-51` | `canExportSelfbilling` | **Ported**: true when the self-billing customization exists. |
| `_get_customization_id` | `53-58` | `getCustomizationId` | **Ported**: billing and self-billing ids. |
| The BIS3 node overrides | `59-348` | none | **Out of scope**: XML node construction. |
| `_export_invoice_constraints`, `_invoice_constraints_cen_en16931_ubl`, `_invoice_constraints_peppol_en16931_ubl` | `350-404` | none | **Unknown**: the constraint checks are not ported. Odoo cases: `tests/test_ubl_export_bis3_be.py`. |
| `_import_retrieve_partner_vals` | `406-425` | none | **Unknown**: the endpoint-to-routing decision is not ported (the routing identifier helpers are). |
| `_import_order_payment_terms_id`, `_retrieve_order_vals`, `_import_order_ubl`, `_import_invoice_ubl_cii` | `431-480` | none | **Out of scope**: order import pipeline. |

### `account.edi.xml.ubl_a_nz`, `ubl_sg`, `ubl_nl`, `ubl_de`, `ubl_efff`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_invoice_filename` of the five formats | `a_nz:19-20`, `sg:18-19`, `nl:32-33`, `de:14-15`, `efff:17-20` | `exportInvoiceFilename` | **Ported**, including the E-FFF VAT prefix and non-word stripping. |
| `_get_customization_id` of A-NZ, SG, NL, XRechnung | `a_nz:26-29`, `sg:25-28`, `nl:39-42`, `de:32-35` | `getCustomizationId` | **Ported** for the billing process; self-billing has no national id. |
| `_ubl_default_tax_category_grouping_key` overrides (SG, NL) | `sg:29-44`, `nl:43-50` | `sgTaxCategoryGroupingKey` (SG); none (NL) | **Ported** for SG (ZR/SR, cleared reason); **Unknown** for the NLCIUS reason-code clearing. |
| `_ubl_tax_totals_node_grouping_key` overrides (A-NZ, SG, NL, DE) | `a_nz:42-54`, `sg:58-70`, `nl:56-68`, `de:40-52` | none | **Unknown**: the multi-currency grouping decision is not ported. |
| `_ubl_get_line_allowance_charge_discount_node` overrides | `a_nz:30-36`, `sg:46-52`, `nl:70-76`, `de:119-...` | none | **Unknown**: the node tweaks are not ported. |
| `_ubl_add_tax_currency_code_node` and `_ubl_add_customization_id_node` overrides | the five files | none | **Out of scope**: XML nodes. |
| `_ubl_add_payment_means_nodes` override (SG) | `sg:77-84` | none | **Out of scope**: XML node. |
| XRechnung `_export_invoice_constraints` | `de:17-26` | none | **Unknown**: not ported. |
| XRechnung party/endpoint overrides | `de:59-117` | none | **Out of scope**: XML nodes. |

### `account.edi.ubl_pint` (`models/account_edi_ubl_pint.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_ubl_add_profile_id_node`, `_ubl_add_invoice_type_code_node`, `_ubl_add_credit_note_type_code_node` | `16-40` | none | **Unknown**: the document-type to profile/type-code decisions are not ported. |
| `_ubl_add_notes_nodes_all_invoices`, `_ubl_add_notes_nodes` | `42-88` | none | **Unknown**: the withholding note decision needs the tax engine and `formatLang`. |
| `_ubl_add_delivery_nodes` to `_ubl_add_billing_reference_nodes` | `90-149` | none | **Out of scope**: XML node construction. |
| `_ubl_should_export_*_as_line` overrides | `151-161` | `ublShouldExportAsLine` | **Ported**: the PINT family exports none as lines. |
| `_ubl_default_tax_category_grouping_key` override | `163-169` | none | **Unknown**: the cash-rounding guard is not ported. |
| `_ubl_get_partner_address_node` | `171-175` | `getPintPartnerAddressNode` | **Ported**: state code and country name dropped. |
| The PINT party/payment node builders | `177-317` | none | **Out of scope**: XML node construction. |
| `_ubl_get_tax_subtotal_node` | `319-373` | none | **Unknown**: the PINT tax-subtotal recomputation is not ported. |
| `_ubl_tax_totals_node_grouping_key` | `375-393` | none | **Unknown**: not ported. |
| `_ubl_add_legal_monetary_total_*` overrides | `395-433` | none | **Unknown**: not ported. |
| `_init_invoice_export_values`, `_export_document_node_constraints` | `435-645` | none | **Out of scope** (values) and **Unknown** (constraints). |
| `_import_invoice_ubl_cii`, `_import_prepare_missing_customer_create_values` | `647-...` | none | **Out of scope**: import pipeline. |

### `account.edi.ubl_pint_eu`, `account.edi.ubl_cen_en16931`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| PINT-EU `_ubl_add_customization_id_node`, `_ubl_add_profile_id_node` | `pint_eu:11-23` | none | **Unknown**: the document-type to id decisions are not ported. |
| PINT-EU `_ubl_get_delivery_node_from_delivery_address` | `pint_eu:25-40` | none | **Unknown**: the intracom delivery date decision is not ported. |
| PINT-EU `_ubl_add_line_allowance_charge_nodes` | `pint_eu:42-52` | none | **Out of scope**: XML nodes. |
| PINT-EU `_ubl_add_payment_means_nodes` | `pint_eu:54-86` | none | **Unknown**: the Denmark payment code and SEPA mandate decisions are not ported. |
| PINT-EU `_ubl_add_billing_reference_nodes` | `pint_eu:88-105` | none | **Unknown**: the NL credit-note reference decision is not ported. |
| PINT-EU `_export_document_node_constraints` | `pint_eu:107-...` | none | **Unknown**: not ported. |
| CEN-EN16931 `_ubl_add_notes_nodes` | `cen:15-22` | `truncateEn16931Notes` | **Ported**: notes capped at 1024. |
| CEN-EN16931 `_ubl_get_partner_address_node` | `cen:23-38` | `truncateEn16931Address` | **Ported**: address lines capped at 255, postal code at 10. |
| CEN-EN16931 `_ubl_add_line_item_name_description_nodes` | `cen:40-48` | `truncateEn16931ItemName` | **Ported**: item name capped at 255. |
| CEN-EN16931 `_ubl_get_allowance_charge_early_payment_node`, `_ubl_get_allowance_charge_global_discount_node` | `cen:49-59` | none | **Out of scope**: node construction; the truncation itself is ported. |
| CEN-EN16931 `_ubl_truncate_allowance_charge_reason` | `cen:61-69` | `truncateEn16931AllowanceChargeReason` | **Ported**: reason capped at 1024. |
| CEN-EN16931 `_ubl_should_export_*_as_line` overrides | `cen:70-80` | `ublShouldExportAsLine` | **Ported**: the CEN family exports none as lines. |
| CEN-EN16931 `_need_party_tax_scheme_nodes` | `cen:82-93` | `needPartyTaxSchemeNodes` | **Ported**: no tax scheme for the not-subject category O. |
| CEN-EN16931 `_ubl_default_tax_category_grouping_key` override | `cen:95-106` | none | **Unknown**: the cash-rounding/recycling/excise guard is not ported. |
| CEN-EN16931 `_ubl_tax_totals_node_grouping_key` | `cen:108-121` | none | **Unknown**: not ported. |
| CEN-EN16931 `_export_document_node_constraints` | `cen:123-240` | none | **Unknown**: the constraint checks are not ported. |
| CEN-EN16931 `_init_invoice_export_values` | `cen:242-...` | none | **Out of scope**: export values. |

### `account.move`, `account.move.send` (`models/account_move.py`, `models/account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, `_compute_filename`, `_get_fields_to_detach`, `_get_invoice_legal_documents` | `account_move.py:16-79` | none | **Out of scope**: storage and attachment plumbing. |
| `action_group_ungroup_lines_by_tax`, `_ungroup_lines`, `_group_lines_by_tax` | `account_move.py:81-129` | none | **Out of scope**: actions and writes. |
| `_get_line_vals_group_by_tax` | `account_move.py:131-172` | none | **Unknown**: needs the tax engine and commands. |
| `_check_move_for_group_ungroup_lines_by_tax` | `account_move.py:174-182` | none | **Unknown**: the pure draft/line-count checks are not ported. |
| `_post_process_link_to_purchase_order` | `account_move.py:184-208` | none | **Out of scope**: search and writes. |
| `_get_import_file_type` | `account_move.py:214-242` | `classifyUblCiiImportFileType` | **Ported**: attached document, CII, customization ids, UBL versions, generic EN16931; null means the generic fallback. |
| `_unwrap_attachment`, `_ubl_parse_attached_document` | `account_move.py:244-306` | none | **Out of scope**: XML/base64 parsing. |
| `_get_ubl_cii_importable_models`, `_get_edi_decoder` | `account_move.py:308-327` | none | **Out of scope**: registry and decoder wiring. |
| `_need_ubl_cii_xml` | `account_move.py:329-333` | `needUblCiiXml` | **Ported**: no XML yet, a sale document or exportable self invoice, and a known format. |
| `_is_exportable_as_self_invoice` | `account_move.py:335-343` | none | **Unknown**: depends on journal self-billing, partner Peppol format and builder; not ported. |
| `_get_line_vals_list` | `account_move.py:345-358` | `getLineValsList` | **Ported**: tuples to sequence-0 line values; the command wrapping is the caller's. |
| `_get_specific_tax` | `account_move.py:360-369` | none | **Out of scope**: tax prediction search. |
| `_get_move_constraints` | `account_move_send.py:23-28` | none | **Out of scope**: constraint dict plumbing. |
| `_get_alerts` | `account_move_send.py:34-73` | none | **Unknown**: the alert decisions are not ported; `isCustomerBehindChorusPro` is. |
| `_is_xml_embedded_in_pdf` | `account_move_send.py:79-94` | none | **Out of scope**: PDF reading. |
| `_get_invoice_extra_attachments` | `account_move_send.py:96-112` | `shouldAttachUblXmlStandalone` | **Ported** for the decision: keep the standalone XML unless it is embedded in the PDF for Factur-X/ZUGFeRD. |
| `_get_placeholder_mail_attachments_data` | `account_move_send.py:114-133` | none | **Unknown**: the placeholder plan is not ported. |
| `_display_attachments_widget` | `account_move_send.py:135-141` | none | **Out of scope**: UI. |
| `_get_ubl_available_attachments` | `account_move_send.py:143-155` | none | **Unknown**: the attachment split by supported mimetype is not ported. |
| `_hook_invoice_document_before_pdf_report_render`, `_hook_invoice_document_after_pdf_report_render`, `_postprocess_invoice_ubl_xml`, `_link_invoice_documents` | `account_move_send.py:161-354` | none | **Out of scope**: PDF/XML embedding and attachment writes. |
| `_needs_ubl_postprocessing` | `account_move_send.py:265-267` | `needsUblPostprocessing` | **Ported**: only for non-hybrid formats. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and selections | `18-141` | none | **Out of scope**: storage; the format info map is ported below. |
| `_compute_is_ubl_format` | `143-147` | `isUblFormat` | **Ported**. |
| `_compute_routing_scheme_endpoint` | `149-154` | none | **Unknown**: depends on the preferred-identifier selection, not ported. |
| `_compute_routing_identifier` | `156-163` | `computeRoutingIdentifier` | **Ported**: SCHEME:ENDPOINT or null. |
| `_inverse_routing_identifier` | `165-174` | `inverseRoutingIdentifier` | **Ported**: malformed non-empty value is an error, scheme+endpoint kept, otherwise both cleared. The write is the caller's. |
| `_compute_available_routing_schemes` | `176-184` | `computeAvailableRoutingSchemes` | **Ported**: deprecated schemes hidden unless selected. |
| `create`, `write` | `186-194` | none | **Out of scope**: ORM. |
| `_get_all_identifiers_metadata`, `_get_all_identifiers` | `196-199`, `226-232` | none | **Out of scope**: base identifier metadata and records. |
| `_clean_routing_endpoint` | `201-209` | `cleanPeppolRoutingEndpoint` (Peppol part) | **Ported** for the Peppol normalization; the base identifier validation is out of scope. |
| `_validate_identifier_by_scheme` | `211-224` | `cleanPeppolRoutingEndpoint` | **Ported** for the Peppol part: invalid characters stripped, length 1-50, keep or null the value; the error message is the caller's. Odoo cases: `tests/test_partner_routing_fields.py` `test_routing_endpoint_be_vat_form`, `test_routing_endpoint_sanitized_be_additional_identifiers`, `test_validate_fr_vat_routing_identifier`. |
| `_get_preferred_routing_identifier_vals` | `234-254` | none | **Unknown**: the identifier pick depends on metadata not ported. |
| `_get_ubl_cii_formats` | `256-258` | `getUblCiiFormats` | **Ported**. |
| `_get_ubl_cii_formats_info` | `260-275` | `DEFAULT_UBL_CII_FORMATS_INFO` | **Ported** as the default map. |
| `_get_ubl_cii_formats_by_country` | `277-287` | `getUblCiiFormatsByCountry` | **Ported**. Odoo case: `test_partner_ubl_cii_formats`. |
| `_get_suggested_ubl_cii_edi_format` | `289-303` | `getSuggestedUblCiiEdiFormat` | **Ported**: one format, Leitweg-ID prefers XRechnung, else the lowest sequence (100 default). Odoo case: `test_partner_ubl_cii_formats`. |
| `_get_ubl_cii_edi_format` | `305-307` | `getUblCiiEdiFormat` | **Ported**: explicit format or suggestion. |
| `_get_suggested_peppol_edi_format` | `309-312` | `getSuggestedPeppolEdiFormat` | **Ported**: the suggestion when Peppol, else UBL BIS3. |
| `_get_peppol_edi_format` | `314-316` | `getPeppolEdiFormat` | **Ported**: explicit format wins. |
| `_get_peppol_formats` | `318-321` | `getPeppolFormats` | **Ported**. Odoo case: `test_partner_ubl_cii_formats`. |
| `_get_edi_builder` | `323-337` | `getEdiBuilderFormat` | **Ported** as the builder model name. |
| `_import_retrieve_customer_from_routing_identifier` | `339-350` | `retrieveCustomerFromRoutingIdentifier` | **Ported**: scheme and endpoint become a search domain. |

### `account.tax` (`models/account_tax.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Selections and fields | `7-123` | none | **Out of scope**: storage. |
| `_compute_ubl_cii_available_tax_category_codes`, `_compute_ubl_cii_available_tax_exemption_reason_codes` | `125-131` | none | **Out of scope**: field value lists. |
| `_compute_ubl_cii_requires_exemption_reason` | `133-136` | `computeRequiresExemptionReason` | **Ported**: AE, E, G, O and K require a reason. |
| `_onchange_ubl_cii_tax_category_code` | `138-143` | `clearExemptionWhenNotRequired` | **Ported** for the clearing decision; the onchange write is the caller's. |

### `uom.uom` (`models/uom_uom.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and constraint | `7-17` | none | **Out of scope**: storage. |
| `_sanitize_vals` | `19-22` | `sanitizeUneceCodeVals` | **Ported**: a provided code is uppercased. |
| `create`, `write` | `24-29` | none | **Out of scope**: ORM. |
| `_compute_is_unece_code_supported` | `31-39` | `isUneceCodeSupported` | **Ported**: the fiscal country is in the UN/ECE list. |
| `_get_unece_code`, `_get_uom_from_unece_code` | `41-47` | none | **Out of scope**: record chain and search. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Routing fields | `7-9` | none | **Out of scope**: related storage. |
| `_get_l10n_de_stnr` | `11-17` | `getL10nDeStnr` | **Ported**: the Steuernummer only for a DE company with the l10n_de field. |

### `ir.actions.report` and the wizard

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_render_qweb_pdf_prepare_streams` | `models/ir_actions_report.py:9-30` | none | **Out of scope**: PDF embedding through the move-send hooks. |
| `wizard/account_move_send_wizard.py` | file | none | **Out of scope**: wizard. |

## Intentional differences

- Recordsets are plain values and ids are strings; unset values are `null`
  or `false` as in Odoo.
- Node builders return plain objects keyed by Odoo tag names with
  `{ _text, ...attrs }` leaves; the XML serialization is the caller's.
- Translated texts are English strings or descriptors; Odoo runs them
  through `_` in the user language.
- `FloatFmt` is a class, not a float subclass; `String()` and `JSON.stringify`
  use the formatted value.
- Functions Odoo mutates in place (`_turn_price_unit_positive`,
  `_ubl_turn_...`, allowance/charge grouping keys) return copies.
- `floatRepr` uses JavaScript `toFixed`; Python's `%f` formatting can differ
  on an exact half-way binary value.

## Unknown

- The full UBL/CII XML writers and their node values: every `_export_invoice`,
  `_add_*_node`, `_get_*_node` builder listed as out of scope or unknown
  above. The Odoo export tests (`tests/test_ubl_export_*`,
  `test_cii_export_facturx_fr.py`) cover them and are not reproduced.
- The whole import pipeline against the ORM (`_import_invoice_ubl_cii`,
  `_retrieve_line_vals`, `_import_lines`, the collected-values steps), and the
  line price inference helpers on top of the shared fix.
- The tax-engine-dependent parts: base-line tax aggregation, monetary totals,
  tax totals grouping, emptying-tax dispatch, PINT tax-subtotal recomputation.
- The UBL/CII constraint checks (`_export_invoice_constraints`,
  `_cii_constraints`, `_cii_check_*`, the CEN/PINT constraint blocks).
- Vehicle (VIN/license plate) extraction, the partner routing
  preferred-identifier selection, and the endpoint-to-routing import decision.
- Line-specific grouping-key overrides (SG/NL/DE tax totals, PINT cash
  rounding, CEN-EN16931 category guard) beyond the ones ported.
- The PDF embedding paths and the mail placeholder decisions.
