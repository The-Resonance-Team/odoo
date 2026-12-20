/** Record parsers for the AR chart-template CSVs (Odoo `_parse_csv` semantics). */
import { boolOf, optionalNumber, optionalString, splitList, translated } from './values';

export interface BundleAccount {
  xmlid: string;
  parentXmlid: string | null;
  active: boolean;
  code: string | null;
  accountType: string;
  name: ReturnType<typeof translated>;
  reconcile: boolean;
  nonTrade: boolean;
  description: ReturnType<typeof translated>;
  depreciationModelXmlid: string | null;
  taxXmlids: string[];
}

export interface BundleTaxGroup {
  xmlid: string;
  name: ReturnType<typeof translated>;
  vatAfipCode: string | null;
  countryCode: string | null;
  sequence: number | null;
  tributeAfipCode: string | null;
}

export interface BundleRepartitionLine {
  repartitionType: string;
  documentType: string;
  factorPercent: string | null;
  accountXmlid: string | null;
  tagNames: string[];
}

export interface BundleTax {
  xmlid: string;
  name: ReturnType<typeof translated>;
  description: ReturnType<typeof translated>;
  invoiceLabel: ReturnType<typeof translated>;
  sequence: number | null;
  active: boolean;
  amountType: string;
  amount: string | null;
  typeTaxUse: string;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: string[];
  originalTaxXmlids: string[];
  childrenTaxXmlids: string[];
  repartitionLines: BundleRepartitionLine[];
}

export interface BundleFiscalPosition {
  xmlid: string;
  sequence: number;
  name: ReturnType<typeof translated>;
  autoApply: boolean;
  vatRequired: boolean;
  active: boolean;
  countryCode: string | null;
  responsibilityTypeXmlids: string[];
}

export interface BundleDepreciationModel {
  xmlid: string;
  method: string;
  methodNumber: number;
  methodPeriod: number;
  methodProgressFactor: string | null;
}

export function parseAccounts(rows: Record<string, string>[]): BundleAccount[] {
  return rows.map((row) => ({
    xmlid: row.id ?? '',
    parentXmlid: optionalString(row.parent_id ?? ''),
    active: boolOf(row.active ?? '') ?? true,
    code: optionalString(row.code ?? ''),
    accountType: row.account_type ?? '',
    name: translated(row.name ?? '', row['name@es'] ?? ''),
    reconcile: boolOf(row.reconcile ?? '') ?? false,
    nonTrade: boolOf(row.non_trade ?? '') ?? false,
    description: translated(row.description ?? '', row['description@es'] ?? ''),
    depreciationModelXmlid: optionalString(row.depreciation_model_id ?? ''),
    taxXmlids: splitList(row.tax_ids ?? ''),
  }));
}

export function parseTaxGroups(rows: Record<string, string>[]): BundleTaxGroup[] {
  return rows.map((row) => ({
    xmlid: row.id ?? '',
    name: translated(row.name ?? '', row['name@es'] ?? ''),
    vatAfipCode: optionalString(row.l10n_ar_vat_afip_code ?? ''),
    countryCode: row.country_id ? (row.country_id.split('.').pop()?.toUpperCase() ?? null) : null,
    sequence: optionalNumber(row.sequence ?? ''),
    tributeAfipCode: optionalString(row.l10n_ar_tribute_afip_code ?? ''),
  }));
}

export function parseTaxes(rows: Record<string, string>[]): BundleTax[] {
  const taxes = new Map<string, BundleTax>();
  let current: BundleTax | null = null;
  for (const row of rows) {
    if (row.id) {
      current = {
        xmlid: row.id,
        name: translated(row.name ?? '', row['name@es'] ?? ''),
        description: translated(row.description ?? '', row['description@es'] ?? ''),
        invoiceLabel: translated(row.invoice_label ?? '', row['invoice_label@es'] ?? ''),
        sequence: optionalNumber(row.sequence ?? ''),
        active: boolOf(row.active ?? '') ?? true,
        amountType: row.amount_type || 'percent',
        amount: optionalString(row.amount ?? ''),
        typeTaxUse: row.type_tax_use ?? '',
        taxGroupXmlid: optionalString(row.tax_group_id ?? ''),
        fiscalPositionXmlids: splitList(row.fiscal_position_ids ?? ''),
        originalTaxXmlids: splitList(row.original_tax_ids ?? ''),
        childrenTaxXmlids: splitList(row.children_tax_ids ?? ''),
        repartitionLines: [],
      };
      taxes.set(current.xmlid, current);
    }
    if (!current) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || value === '') continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        current.repartitionLines.push({
          repartitionType: '',
          documentType: '',
          factorPercent: null,
          accountXmlid: null,
          tagNames: [],
        });
      }
      const line = current.repartitionLines[current.repartitionLines.length - 1];
      if (!line) continue;
      if (field === 'repartition_type') line.repartitionType = value;
      else if (field === 'document_type') line.documentType = value;
      else if (field === 'factor_percent') line.factorPercent = value;
      else if (field === 'account_id') line.accountXmlid = optionalString(value);
      else if (field === 'tag_ids') line.tagNames = splitList(value, '||');
    }
  }
  return [...taxes.values()];
}

export function parseFiscalPositions(rows: Record<string, string>[]): BundleFiscalPosition[] {
  return rows.map((row) => ({
    xmlid: row.id ?? '',
    sequence: Number(row.sequence || '0'),
    name: translated(row.name ?? '', row['name@es'] ?? ''),
    autoApply: boolOf(row.auto_apply ?? '') ?? false,
    vatRequired: boolOf(row.vat_required ?? '') ?? false,
    active: boolOf(row.active ?? '') ?? true,
    countryCode: row.country_id ? (row.country_id.split('.').pop()?.toUpperCase() ?? null) : null,
    responsibilityTypeXmlids: splitList(row.l10n_ar_afip_responsibility_type_ids ?? ''),
  }));
}

export function parseDepreciationModels(rows: Record<string, string>[]): BundleDepreciationModel[] {
  return rows.map((row) => ({
    xmlid: row.id ?? '',
    method: row.method ?? '',
    methodNumber: Number(row.method_number || '0'),
    methodPeriod: Number(row.method_period || '0'),
    methodProgressFactor: optionalString(row.method_progress_factor ?? ''),
  }));
}
