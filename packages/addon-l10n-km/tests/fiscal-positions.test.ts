import { describe, expect, test } from 'bun:test';

import {
  KM_FISCAL_POSITIONS,
  KM_SYSCEBNL_FISCAL_POSITIONS,
  KM_SYSCEBNL_TAXES,
  KM_TAXES,
} from '@odoo/addon-l10n-km';

describe('fiscal positions (account.fiscal.position-km*.csv)', () => {
  test('pins the km positions', () => {
    expect(KM_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.km',
      },
      {
        xmlid: 'fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
      },
    ]);
  });

  test('pins the km_syscebnl positions', () => {
    expect(KM_SYSCEBNL_FISCAL_POSITIONS).toEqual([
      {
        xmlid: 'syscebnl_fiscal_position_template_1',
        sequence: 1,
        name: { en_US: 'National' },
        autoApply: true,
        vatRequired: false,
        countryRef: 'base.km',
      },
      {
        xmlid: 'syscebnl_fiscal_position_template_2',
        sequence: 3,
        name: { en_US: 'International' },
        autoApply: true,
        vatRequired: false,
        countryRef: null,
      },
    ]);
  });

  test('every tax fiscal-position reference resolves, and only export taxes use International', () => {
    const pairs = [
      [KM_FISCAL_POSITIONS, KM_TAXES],
      [KM_SYSCEBNL_FISCAL_POSITIONS, KM_SYSCEBNL_TAXES],
    ] as const;
    for (const [positions, taxes] of pairs) {
      const positionIds = new Set(positions.map((position) => position.xmlid));
      for (const row of taxes) {
        for (const ref of row.fiscalPositionXmlids) expect(positionIds.has(ref)).toBe(true);
      }
      const international = positions.find((position) => position.countryRef === null)!;
      const national = positions.find((position) => position.countryRef === 'base.km')!;
      for (const row of taxes) {
        const expected = row.xmlid.endsWith('export_0') ? international : national;
        expect(row.fiscalPositionXmlids).toEqual([expected.xmlid]);
      }
    }
  });
});
