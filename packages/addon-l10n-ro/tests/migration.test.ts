import { describe, expect, test } from 'bun:test';

import { RO_MODULE, RO_VAT_REPORT, roMigrationTargets } from '@odoo/addon-l10n-ro';

const lineXmlids = new Set(RO_VAT_REPORT.lines.map((line) => `${RO_MODULE}.${line.xmlid}`));

describe('RO 1.1 pre-migration targets (pre-migrate.py:5-20)', () => {
  test('pins the target lists and their order', () => {
    const targets = roMigrationTargets();
    expect(targets.deleteLineXmlids).toHaveLength(30);
    expect(targets.removeAggregationLineXmlids).toHaveLength(6);
    expect(targets.deleteLineXmlids.slice(0, 2)).toEqual([
      'l10n_ro.account_tax_report_ro_baza_rd91',
      'l10n_ro.account_tax_report_ro_baza_rd92',
    ]);
    expect(targets.deleteLineXmlids[15]).toBe('l10n_ro.account_tax_report_ro_tva_rd91');
    expect(targets.deleteLineXmlids[29]).toBe('l10n_ro.account_tax_report_ro_tva_rd273');
    expect(targets.removeAggregationLineXmlids).toEqual([
      'l10n_ro.account_tax_report_ro_baza_rd24',
      'l10n_ro.account_tax_report_ro_baza_rd25',
      'l10n_ro.account_tax_report_ro_baza_rd26',
      'l10n_ro.account_tax_report_ro_tva_rd24',
      'l10n_ro.account_tax_report_ro_tva_rd25',
      'l10n_ro.account_tax_report_ro_tva_rd26',
    ]);
  });

  test('missing xmlids are tolerated (raise_if_not_found=False)', () => {
    const targets = roMigrationTargets();
    expect(targets.deleteLineXmlids.filter((xmlid) => lineXmlids.has(xmlid))).toEqual([]);
    expect(targets.removeAggregationLineXmlids.filter((xmlid) => lineXmlids.has(xmlid))).toEqual([
      'l10n_ro.account_tax_report_ro_baza_rd24',
      'l10n_ro.account_tax_report_ro_baza_rd25',
      'l10n_ro.account_tax_report_ro_tva_rd24',
      'l10n_ro.account_tax_report_ro_tva_rd25',
    ]);
  });

  test('the code lists are parameters', () => {
    expect(roMigrationTargets(['1'], ['2'])).toEqual({
      deleteLineXmlids: [
        'l10n_ro.account_tax_report_ro_baza_rd1',
        'l10n_ro.account_tax_report_ro_tva_rd1',
      ],
      removeAggregationLineXmlids: [
        'l10n_ro.account_tax_report_ro_baza_rd2',
        'l10n_ro.account_tax_report_ro_tva_rd2',
      ],
    });
  });
});
