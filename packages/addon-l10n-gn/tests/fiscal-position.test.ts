import { describe, expect, test } from 'bun:test';

import { GN_CHARTS, gnFiscalPositionFor } from '@odoo/addon-l10n-gn';

describe('gnFiscalPositionFor (account/models/partner.py:220-291)', () => {
  test('a Guinea partner gets National in both charts', () => {
    expect(gnFiscalPositionFor('gn', { countryCode: 'GN' })?.xmlid).toBe(
      'fiscal_position_template_1',
    );
    expect(gnFiscalPositionFor('gn_syscebnl', { countryCode: 'GN' })?.xmlid).toBe(
      'syscebnl_fiscal_position_template_1',
    );
  });

  test('any other country gets International', () => {
    for (const countryCode of ['FR', 'SN', 'CI']) {
      expect(gnFiscalPositionFor('gn', { countryCode })?.xmlid).toBe('fiscal_position_template_2');
    }
  });

  test('a partner without a country gets no position', () => {
    expect(gnFiscalPositionFor('gn', { countryCode: null })).toBeNull();
  });

  test('positions are tried by sequence, not by array order', () => {
    const reversed = [...GN_CHARTS.gn.fiscalPositions].reverse();
    expect(gnFiscalPositionFor('gn', { countryCode: 'GN' }, reversed)?.xmlid).toBe(
      'fiscal_position_template_1',
    );
    expect(gnFiscalPositionFor('gn', { countryCode: 'FR' }, reversed)?.xmlid).toBe(
      'fiscal_position_template_2',
    );
  });

  test('inactive or non-auto positions are skipped', () => {
    const inactive = GN_CHARTS.gn.fiscalPositions.map((position) =>
      position.xmlid === 'fiscal_position_template_1' ? { ...position, active: false } : position,
    );
    expect(gnFiscalPositionFor('gn', { countryCode: 'GN' }, inactive)?.xmlid).toBe(
      'fiscal_position_template_2',
    );
    const manual = GN_CHARTS.gn.fiscalPositions.map((position) => ({
      ...position,
      autoApply: false,
    }));
    expect(gnFiscalPositionFor('gn', { countryCode: 'GN' }, manual)).toBeNull();
  });
});
