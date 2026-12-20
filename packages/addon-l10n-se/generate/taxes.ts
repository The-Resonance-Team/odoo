/**
 * Tax-CSV parsing for the Sweden bundle generator.
 *
 * Mirrors account.chart.template._parse_csv for a one2many column: a row with
 * an id starts a tax, every `repartition_line_ids/...` row appends one
 * repartition line, and empty cells are skipped (chart_template.py:1347-1400).
 */
import { splitList, translatedOf, type TranslatedText } from './values';

export interface SeRepartitionRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly factorPercent: string;
}

export interface SeTaxRow {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly description: TranslatedText;
  readonly invoiceLabel: TranslatedText;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly SeRepartitionRow[];
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const record = res.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = res.get(lastId);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fieldName = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[fieldName] = value;
    }
  }
  return res;
}

export function generateTaxes(rows: Record<string, string>[]): SeTaxRow[] {
  const parsed = parseTaxCsv(rows);
  const xmlids = rows.filter((r) => r['id']).map((r) => r['id'] as string);
  return xmlids.map((xmlid) => {
    const record = parsed.get(xmlid);
    if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
    const top = record.top;
    return {
      xmlid,
      name: translatedOf(top, 'name'),
      description: translatedOf(top, 'description'),
      invoiceLabel: translatedOf(top, 'invoice_label'),
      amount: top['amount'] || null,
      // No amount_type column in the SE CSV: Odoo's 'percent' default applies.
      amountType: top['amount_type'] || 'percent',
      typeTaxUse: top['type_tax_use'] ?? '',
      taxGroupXmlid: top['tax_group_id'] || null,
      fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
      originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
      invoiceLegalNotes: top['invoice_legal_notes'] || null,
      repartitionLines: record.repartition.map((line) => ({
        repartitionType: line['repartition_type'] ?? '',
        documentType: line['document_type'] ?? '',
        // Tax tag delimiter is '||' (chart_template.py:33).
        tagNames: splitList(line['tag_ids'] ?? '', '||'),
        accountXmlid: line['account_id'] || null,
        factorPercent: line['factor_percent'] || '100',
      })),
    };
  });
}
