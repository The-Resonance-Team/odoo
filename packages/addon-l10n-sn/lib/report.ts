import { computeFoldability, computeHierarchyLevel } from './report-derive';
import { SN_RAW_REPORT_LINES } from './report-lines';
import type { SnReportLine, SnTaxReport } from './report-types';

const childXmlids = new Set(
  SN_RAW_REPORT_LINES.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
);

const lines: readonly SnReportLine[] = (() => {
  const levelByXmlid = new Map<string, number>();
  return SN_RAW_REPORT_LINES.map((line) => {
    if (line.parentXmlid !== null && !levelByXmlid.has(line.parentXmlid)) {
      throw new Error(`report line ${line.xmlid} has unknown parent ${line.parentXmlid}`);
    }
    const parentLevel = line.parentXmlid === null ? null : levelByXmlid.get(line.parentXmlid)!;
    const hierarchyLevel = computeHierarchyLevel(parentLevel);
    levelByXmlid.set(line.xmlid, hierarchyLevel);
    return {
      ...line,
      hierarchyLevel,
      // The XML root has no auto_sequence attribute, so the loader assigns no
      // sequence and the Integer field default 0 stays
      // (odoo/tools/convert.py:628, :661-666). The array order still keeps
      // document order.
      sequence: 0,
      foldability: computeFoldability(
        childXmlids.has(line.xmlid),
        line.expressions.map((expression) => expression.engine),
      ),
    };
  });
})();

/**
 * The Senegal VAT report, from l10n_sn/data/account_tax_report_data.xml
 * (account_tax_report_sn, lines 3-336): one report, 2 columns, 20 lines and
 * 31 expressions.
 *
 * The XML sets no sequence and its root has no auto_sequence attribute, so
 * the loader assigns none and every record keeps the field default 0
 * (odoo/tools/convert.py:628, :661-666). The report is available per country
 * (`availability_condition` `country`) and allows a foreign VAT number. Only
 * the structure is ported; the report engine, rendering and exports are not
 * built.
 */
export const SN_TAX_REPORT: SnTaxReport = {
  xmlid: 'account_tax_report_sn',
  name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
  countryRef: 'base.sn',
  rootReportRef: 'account.generic_tax_report',
  sequence: 0,
  allowForeignVat: true,
  availabilityCondition: 'country',
  columns: [
    {
      xmlid: 'account_tax_report_sn_base',
      name: { en_US: 'Base', fr_FR: 'Base' },
      expressionLabel: 'base',
      sequence: 0,
    },
    {
      xmlid: 'account_tax_report_sn_tax',
      name: { en_US: 'Tax', fr_FR: 'Taxe' },
      expressionLabel: 'tax',
      sequence: 0,
    },
  ],
  lines,
};
