import { describe, expect, test } from 'bun:test';

import {
  AR_RESPONSIBILITY_TYPES,
  chartTemplateForResponsibility,
  companyRequiresVat,
  localizationUseDocuments,
  responsibilityByCode,
  responsibilityByXmlid,
  responsibilityForChartTemplate,
  roundingMethodForCountry,
} from '@odoo/addon-l10n-ar';

describe('ARCA responsibility types (l10n_ar_afip_responsibility_type_data.xml)', () => {
  test('loads the sixteen rows with their codes and active flags', () => {
    expect(AR_RESPONSIBILITY_TYPES).toHaveLength(16);
    expect(AR_RESPONSIBILITY_TYPES.map((row) => row.code)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      '13',
      '14',
      '15',
      '16',
    ]);
    expect(responsibilityByXmlid('l10n_ar.res_IVARI')).toEqual({
      xmlid: 'l10n_ar.res_IVARI',
      code: '1',
      name: 'IVA Responsable Inscripto',
      active: true,
    });
    expect(responsibilityByXmlid('l10n_ar.res_IVARNI')?.active).toBe(false);
    expect(responsibilityByXmlid('l10n_ar.res_EXT_Prov')?.active).toBe(true);
    expect(responsibilityByCode('10')?.name).toBe('IVA Liberado – Ley Nº 19.640');
    expect(responsibilityByCode('99')).toBeUndefined();
  });

  test('pairs each chart template with its responsibility', () => {
    // account_chart_template.py:11-19
    expect(responsibilityForChartTemplate('ar_base')).toBe('l10n_ar.res_RM');
    expect(responsibilityForChartTemplate('ar_ex')).toBe('l10n_ar.res_IVAE');
    expect(responsibilityForChartTemplate('ar_ri')).toBe('l10n_ar.res_IVARI');
    expect(responsibilityForChartTemplate('generic')).toBeNull();
    // The inverse used by try_loading, lines 44-57.
    expect(chartTemplateForResponsibility('l10n_ar.res_RM')).toBe('ar_base');
    expect(chartTemplateForResponsibility('l10n_ar.res_IVARI')).toBe('ar_ri');
    expect(chartTemplateForResponsibility('l10n_ar.res_CF')).toBeNull();
  });

  test('only a Responsable Inscripto requires a VAT', () => {
    // res_company.py:29-33
    expect(companyRequiresVat('1')).toBe(true);
    expect(companyRequiresVat('4')).toBe(false);
    expect(companyRequiresVat(null)).toBe(false);
  });

  test('documents are used by AR charts, AR fiscal countries or the generic case', () => {
    // res_company.py:35-38
    expect(
      localizationUseDocuments({
        chartTemplate: 'ar_base',
        fiscalCountryCode: 'US',
        generic: false,
      }),
    ).toBe(true);
    expect(
      localizationUseDocuments({ chartTemplate: null, fiscalCountryCode: 'AR', generic: false }),
    ).toBe(true);
    expect(
      localizationUseDocuments({ chartTemplate: null, fiscalCountryCode: null, generic: true }),
    ).toBe(true);
    expect(
      localizationUseDocuments({ chartTemplate: 'us', fiscalCountryCode: 'US', generic: false }),
    ).toBe(false);
  });

  test('an AR company rounds taxes globally', () => {
    // res_company.py:23-27
    expect(roundingMethodForCountry('AR')).toBe('round_globally');
    expect(roundingMethodForCountry('US')).toBeNull();
  });
});
