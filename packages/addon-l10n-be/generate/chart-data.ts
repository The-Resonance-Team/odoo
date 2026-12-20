// CSV row parsing for the l10n_be chart data bundle.
//
// Mirrors account.chart.template._parse_csv
// (addons/account/models/chart_template.py:1347-1400): an empty cell is
// skipped (the model default applies), and a continuation row (empty id)
// appends fields to the last record's one2many.
import { boolOf, countryCodeOf, splitList, translated, type BeTranslatedText } from './values';

interface AccountRow {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
  readonly isVehicleAccount: boolean | null;
}

export function accountsOf(rows: readonly Record<string, string>[]): AccountRow[] {
  return rows.map((row) => ({
    xmlid: row['id'] as string,
    name: translated(row, 'name'),
    code: row['code'] || null,
    accountType: row['account_type'] ?? '',
    tagXmlids: splitList(row['tag_ids'] ?? '', ','),
    reconcile: boolOf(row['reconcile'] ?? ''),
    nonTrade: boolOf(row['non_trade'] ?? ''),
    taxXmlids: splitList(row['tax_ids'] ?? '', ','),
    depreciationModelXmlid: row['depreciation_model_id'] || null,
    isVehicleAccount: boolOf(row['is_vehicle_account'] ?? ''),
  }));
}

interface RepartitionRow {
  repartitionType?: string;
  documentType?: string;
  tagNames?: readonly string[];
  accountXmlid?: string | null;
  factorPercent?: string;
}

interface TaxRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly description: BeTranslatedText | null;
  readonly invoiceLabel: string | null;
  readonly name: BeTranslatedText;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly active: boolean | null;
  readonly priceIncludeOverride: string | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly ublCiiTaxCategoryCode: string | null;
  readonly ublCiiTaxExemptionReasonCode: string | null;
  readonly repartitionLines: readonly RepartitionRow[];
}

export function taxesOf(rows: readonly Record<string, string>[]): TaxRow[] {
  const byXmlid = new Map<string, TaxRow & { repartitionLines: RepartitionRow[] }>();
  let current: (TaxRow & { repartitionLines: RepartitionRow[] }) | null = null;
  for (const row of rows) {
    if (row['id']) {
      const xmlid = row['id'];
      current = {
        xmlid,
        sequence: row['sequence'] ? Number(row['sequence']) : null,
        description: Object.keys(translated(row, 'description')).length
          ? translated(row, 'description')
          : null,
        invoiceLabel: row['invoice_label'] || null,
        name: translated(row, 'name'),
        amount: row['amount'] === '' ? null : (row['amount'] as string),
        amountType: row['amount_type'] || 'percent',
        typeTaxUse: row['type_tax_use'] ?? '',
        taxScope: row['tax_scope'] || null,
        active: boolOf(row['active'] ?? ''),
        priceIncludeOverride: row['price_include_override'] || null,
        taxGroupXmlid: row['tax_group_id'] || null,
        fiscalPositionXmlids: splitList(row['fiscal_position_ids'] ?? '', ','),
        originalTaxXmlids: splitList(row['original_tax_ids'] ?? '', ','),
        invoiceLegalNotes: row['invoice_legal_notes'] || null,
        ublCiiTaxCategoryCode: row['ubl_cii_tax_category_code'] || null,
        ublCiiTaxExemptionReasonCode: row['ubl_cii_tax_exemption_reason_code'] || null,
        repartitionLines: [],
      };
      byXmlid.set(xmlid, current);
    }
    if (!current) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        current.repartitionLines.push({});
      }
      const line = current.repartitionLines[current.repartitionLines.length - 1] as RepartitionRow;
      if (field === 'tag_ids') {
        line.tagNames = splitList(value, '||');
      } else if (field === 'account_id') {
        line.accountXmlid = value;
      } else if (field === 'repartition_type') {
        line.repartitionType = value;
      } else if (field === 'document_type') {
        line.documentType = value;
      } else if (field === 'factor_percent') {
        line.factorPercent = value;
      }
    }
  }
  return [...byXmlid.values()];
}

interface FiscalPositionRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
  readonly active: boolean;
  readonly note: BeTranslatedText | null;
  readonly accountMappings: readonly { srcXmlid: string; destXmlid: string }[];
}

export function fiscalPositionsOf(rows: readonly Record<string, string>[]): FiscalPositionRow[] {
  const byXmlid = new Map<
    string,
    FiscalPositionRow & { accountMappings: { srcXmlid: string; destXmlid: string }[] }
  >();
  let current:
    | (FiscalPositionRow & { accountMappings: { srcXmlid: string; destXmlid: string }[] })
    | null = null;
  for (const row of rows) {
    if (row['id']) {
      const note = translated(row, 'note');
      current = {
        xmlid: row['id'],
        sequence: row['sequence'] ? Number(row['sequence']) : 0,
        name: translated(row, 'name'),
        // Odoo Boolean defaults: auto_apply False, vat_required False, active True.
        autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
        vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
        countryCode: countryCodeOf(row['country_id'] ?? ''),
        countryGroupXmlid: row['country_group_id'] || null,
        active: boolOf(row['active'] ?? '') ?? true,
        note: Object.keys(note).length ? note : null,
        accountMappings: [],
      };
      byXmlid.set(row['id'], current);
    }
    if (!current) continue;
    const src = row['account_ids/account_src_id'];
    const dest = row['account_ids/account_dest_id'];
    if (src || dest) current.accountMappings.push({ srcXmlid: src ?? '', destXmlid: dest ?? '' });
  }
  return [...byXmlid.values()];
}

interface DepreciationModelRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export function depreciationModelsOf(
  rows: readonly Record<string, string>[],
): DepreciationModelRow[] {
  return rows.map((row) => ({
    xmlid: row['id'] as string,
    method: row['method'] ?? '',
    methodNumber: Number(row['method_number'] ?? '0'),
    methodPeriod: Number(row['method_period'] ?? '0'),
    methodProgressFactor: row['method_progress_factor'] || null,
  }));
}
