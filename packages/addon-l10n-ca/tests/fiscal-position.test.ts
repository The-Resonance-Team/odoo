import { describe, expect, test } from 'bun:test';

import {
  applyFiscalPositionSequenceUpdates,
  CA_FISCAL_POSITIONS,
  domesticFiscalPosition,
  localFiscalPositionSequenceUpdates,
  type CaFiscalPositionLike,
} from '@odoo/addon-l10n-ca';

const sequenceOf = (positions: readonly CaFiscalPositionLike[], xmlid: string): number => {
  const position = positions.find((entry) => entry.xmlid === xmlid);
  if (!position) throw new Error(`missing ${xmlid}`);
  return position.sequence;
};

const domestic = (positions: readonly CaFiscalPositionLike[]): string | null =>
  domesticFiscalPosition({ fiscalCountryCode: 'CA', positions })?.xmlid ?? null;

describe('domesticFiscalPosition (account/models/company.py:436-446)', () => {
  test('the lowest sequence wins', () => {
    expect(domestic(CA_FISCAL_POSITIONS)).toBe('fiscal_position_template_ab');
  });

  test('a countryless position is not domestic without a matching country group', () => {
    const international = CA_FISCAL_POSITIONS.find(
      (position) => position.xmlid === 'fiscal_position_template_intl',
    );
    if (!international) throw new Error('missing international position');
    const first = { ...international, sequence: -1 };
    expect(domestic([first, ...CA_FISCAL_POSITIONS])).toBe('fiscal_position_template_ab');
    expect(
      domesticFiscalPosition({
        fiscalCountryCode: 'CA',
        fiscalCountryGroupCodes: ['NA'],
        positions: [{ ...first, countryGroupCodes: ['NA'] }, ...CA_FISCAL_POSITIONS],
      })?.xmlid,
    ).toBe('fiscal_position_template_intl');
  });

  test('a sequence tie prefers the position with a country', () => {
    const countryless: CaFiscalPositionLike = {
      xmlid: 'countryless',
      countryCode: null,
      stateXmlids: [],
      sequence: 10,
    };
    const withCountry: CaFiscalPositionLike = {
      xmlid: 'with-country',
      countryCode: 'CA',
      stateXmlids: [],
      sequence: 10,
    };
    expect(domestic([countryless, withCountry])).toBe('with-country');
    expect(domestic([withCountry, countryless])).toBe('with-country');
  });

  test('no fiscal country matches countryless positions like country_id = False', () => {
    const positions: CaFiscalPositionLike[] = [
      { xmlid: 'countryless', countryCode: null, stateXmlids: [], sequence: 20 },
      { xmlid: 'us', countryCode: 'US', stateXmlids: [], sequence: 10 },
    ];
    expect(domesticFiscalPosition({ fiscalCountryCode: null, positions })?.xmlid).toBe(
      'countryless',
    );
  });
});

describe('localFiscalPositionSequenceUpdates (l10n_ca/models/res_company.py:9-21)', () => {
  test('the Odoo test: ON then QC become the domestic position', () => {
    let current: readonly CaFiscalPositionLike[] = CA_FISCAL_POSITIONS;
    const changeState = (stateXmlid: string): void => {
      const updates = localFiscalPositionSequenceUpdates([
        {
          companyId: 'company',
          chartTemplate: 'ca_2023',
          stateXmlid,
          fiscalPositions: current,
        },
      ]);
      current = applyFiscalPositionSequenceUpdates(current, updates);
    };

    changeState('base.state_ca_on');
    expect(sequenceOf(current, 'fiscal_position_template_on')).toBe(9);
    expect(domestic(current)).toBe('fiscal_position_template_on');

    changeState('base.state_ca_qc');
    expect(sequenceOf(current, 'fiscal_position_template_qc')).toBe(8);
    expect(domestic(current)).toBe('fiscal_position_template_qc');
  });

  test('a branch with no fiscal positions leaves the parent sequence alone (Odoo test)', () => {
    const before = sequenceOf(CA_FISCAL_POSITIONS, 'fiscal_position_template_on');
    const updates = localFiscalPositionSequenceUpdates([
      {
        companyId: 'branch',
        chartTemplate: 'ca_2023',
        stateXmlid: 'base.state_ca_on',
        fiscalPositions: [],
      },
    ]);
    expect(updates).toEqual([]);
    expect(sequenceOf(CA_FISCAL_POSITIONS, 'fiscal_position_template_on')).toBe(before);
  });

  test('only ca_2023 companies with a matching Canadian state are updated', () => {
    const positions = CA_FISCAL_POSITIONS;
    const base = {
      companyId: 'c',
      chartTemplate: 'ca_2023' as string | null,
      stateXmlid: 'base.state_ca_on' as string | null,
      fiscalPositions: positions,
    };
    expect(localFiscalPositionSequenceUpdates([{ ...base, chartTemplate: 'us' }])).toEqual([]);
    expect(localFiscalPositionSequenceUpdates([{ ...base, stateXmlid: null }])).toEqual([]);
    expect(
      localFiscalPositionSequenceUpdates([{ ...base, stateXmlid: 'base.state_us_ca' }]),
    ).toEqual([]);
    expect(localFiscalPositionSequenceUpdates([base])).toEqual([
      { companyId: 'c', fiscalPositionXmlid: 'fiscal_position_template_on', sequence: 9 },
    ]);
  });

  test('the minimum is taken over Canadian positions only', () => {
    const positions: CaFiscalPositionLike[] = [
      { xmlid: 'intl', countryCode: null, stateXmlids: [], sequence: -5 },
      { xmlid: 'on', countryCode: 'CA', stateXmlids: ['base.state_ca_on'], sequence: 90 },
      { xmlid: 'qc', countryCode: 'CA', stateXmlids: ['base.state_ca_qc'], sequence: 110 },
    ];
    expect(
      localFiscalPositionSequenceUpdates([
        {
          companyId: 'c',
          chartTemplate: 'ca_2023',
          stateXmlid: 'base.state_ca_qc',
          fiscalPositions: positions,
        },
      ]),
    ).toEqual([{ companyId: 'c', fiscalPositionXmlid: 'qc', sequence: 89 }]);
  });
});
