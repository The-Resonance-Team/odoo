import { describe, expect, it } from 'bun:test';

import { BE_COUNTRY_CODE, BE_INTRACOM_FISCAL_POSITION_XMLID, bePosDataReadRecords } from '../index';
import type { BePosDataContext, PosDataRecord } from '../index';

function records(): PosDataRecord[] {
  return [
    { id: 1, name: 'Main Shop', currency_id: 20 },
    { id: 2, name: 'Second Shop' },
  ];
}

function context(overrides: Partial<BePosDataContext> = {}): BePosDataContext {
  return { countryCode: 'BE', intracomFiscalPosition: { taxIds: [21, 22] }, ...overrides };
}

describe('constants', () => {
  it('transcribes the Odoo values', () => {
    expect(BE_COUNTRY_CODE).toBe('BE');
    expect(BE_INTRACOM_FISCAL_POSITION_XMLID).toBe('fiscal_position_template_3');
  });
});

describe('bePosDataReadRecords', () => {
  it('adds the intracom tax ids to the first record for a Belgian company', () => {
    expect(bePosDataReadRecords(records(), context())).toEqual([
      { id: 1, name: 'Main Shop', currency_id: 20, _intracom_tax_ids: [21, 22] },
      { id: 2, name: 'Second Shop' },
    ]);
  });

  it('keeps the tax ids in fiscal position order', () => {
    const result = bePosDataReadRecords(
      records(),
      context({ intracomFiscalPosition: { taxIds: [30, 10, 20] } }),
    );
    expect(result[0]._intracom_tax_ids).toEqual([30, 10, 20]);
  });

  it('stores an empty list when the fiscal position has no tax', () => {
    const result = bePosDataReadRecords(
      records(),
      context({ intracomFiscalPosition: { taxIds: [] } }),
    );
    expect(result[0]._intracom_tax_ids).toEqual([]);
  });

  it('overwrites a value already on the first record, like the Odoo assignment', () => {
    const readRecords = [{ id: 1, _intracom_tax_ids: [99] }, { id: 2 }];
    expect(bePosDataReadRecords(readRecords, context())[0]._intracom_tax_ids).toEqual([21, 22]);
  });

  it('returns an empty read unchanged, even with a fiscal position', () => {
    expect(bePosDataReadRecords([], context())).toEqual([]);
  });

  it('does nothing when the fiscal position is missing', () => {
    for (const intracomFiscalPosition of [undefined, null]) {
      expect(bePosDataReadRecords(records(), context({ intracomFiscalPosition }))).toEqual(
        records(),
      );
    }
  });

  it('does nothing when the company is not Belgian', () => {
    for (const countryCode of ['FR', 'be', '', undefined, null]) {
      expect(bePosDataReadRecords(records(), context({ countryCode }))).toEqual(records());
    }
  });

  it('does not mutate the read records', () => {
    const readRecords = records();
    bePosDataReadRecords(readRecords, context());
    expect(readRecords).toEqual([
      { id: 1, name: 'Main Shop', currency_id: 20 },
      { id: 2, name: 'Second Shop' },
    ]);
  });

  it('returns a new array and a new first record', () => {
    const readRecords = records();
    const result = bePosDataReadRecords(readRecords, context());
    expect(result).not.toBe(readRecords);
    expect(result[0]).not.toBe(readRecords[0]);
    expect(result[1]).toBe(readRecords[1]);
  });
});
