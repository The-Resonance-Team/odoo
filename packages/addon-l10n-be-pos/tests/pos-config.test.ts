import { describe, expect, it } from 'bun:test';

import {
  BE_CASH_ROUNDING_NAME,
  BE_COUNTRY_CODE,
  bePosConfigCreateValues,
  bePosConfigCreateValuesList,
} from '../index';
import type { BeCashRoundingRow, BeCompany, BePosCreateContext } from '../index';

const beCompany: BeCompany = { id: 1, countryCode: 'BE' };
const frCompany: BeCompany = { id: 2, countryCode: 'FR' };

function context(overrides: Partial<BePosCreateContext> = {}): BePosCreateContext {
  return { companies: [beCompany, frCompany], cashRoundingRows: [], ...overrides };
}

function roundingRow(overrides: Partial<BeCashRoundingRow> = {}): BeCashRoundingRow {
  return { id: 10, name: BE_CASH_ROUNDING_NAME, companyId: 1, sequence: 10, ...overrides };
}

describe('constants', () => {
  it('transcribes the Odoo values', () => {
    expect(BE_CASH_ROUNDING_NAME).toBe('Round to 0.05');
    expect(BE_COUNTRY_CODE).toBe('BE');
  });
});

describe('bePosConfigCreateValues', () => {
  it('sets the three rounding fields for a Belgian company with the rounding method', () => {
    const vals = { name: 'Shop', company_id: 1 };
    expect(bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow()] }))).toEqual({
      name: 'Shop',
      company_id: 1,
      cash_rounding: true,
      rounding_method: 10,
      only_round_cash_method: true,
    });
  });

  it('leaves the values unchanged without a matching rounding method', () => {
    const vals = { name: 'Shop', company_id: 1 };
    expect(bePosConfigCreateValues(vals, context())).toEqual(vals);
  });

  it('ignores a rounding method of another company', () => {
    const vals = { company_id: 1 };
    expect(
      bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow({ companyId: 2 })] })),
    ).toEqual(vals);
  });

  it('ignores a rounding method when the company is not Belgian', () => {
    const vals = { company_id: 2 };
    expect(
      bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow({ companyId: 2 })] })),
    ).toEqual(vals);
  });

  it('ignores a rounding method when the company has no country', () => {
    const companies = [{ id: 3 }];
    const vals = { company_id: 3 };
    expect(
      bePosConfigCreateValues(
        vals,
        context({
          companies,
          cashRoundingRows: [roundingRow({ companyId: 3 })],
        }),
      ),
    ).toEqual(vals);
  });

  it('is case-sensitive on the country code', () => {
    const companies = [{ id: 3, countryCode: 'be' }];
    const vals = { company_id: 3 };
    expect(
      bePosConfigCreateValues(
        vals,
        context({ companies, cashRoundingRows: [roundingRow({ companyId: 3 })] }),
      ),
    ).toEqual(vals);
  });

  it('ignores a company that does not exist', () => {
    const vals = { company_id: 99 };
    expect(
      bePosConfigCreateValues(
        vals,
        context({ cashRoundingRows: [roundingRow({ companyId: 99 })] }),
      ),
    ).toEqual(vals);
  });

  it('ignores missing or non-numeric company_id', () => {
    const ctx = context({ cashRoundingRows: [roundingRow()] });
    expect(bePosConfigCreateValues({}, ctx)).toEqual({});
    expect(bePosConfigCreateValues({ company_id: false }, ctx)).toEqual({ company_id: false });
    expect(bePosConfigCreateValues({ company_id: null }, ctx)).toEqual({ company_id: null });
  });

  it('ignores archived rounding methods, like the default active filter', () => {
    const vals = { company_id: 1 };
    expect(
      bePosConfigCreateValues(
        vals,
        context({ cashRoundingRows: [roundingRow({ active: false })] }),
      ),
    ).toEqual(vals);
  });

  it('matches the name exactly', () => {
    const vals = { company_id: 1 };
    for (const name of ['Arrondi à 0.05', 'Round to 0.5', 'Round to 0.05 ', 'round to 0.05']) {
      expect(
        bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow({ name })] })),
      ).toEqual(vals);
    }
  });

  it('picks the first row in sequence, id order', () => {
    const rows = [
      roundingRow({ id: 30, sequence: 20 }),
      roundingRow({ id: 20, sequence: 5 }),
      roundingRow({ id: 40, sequence: 5 }),
    ];
    expect(bePosConfigCreateValues({ company_id: 1 }, context({ cashRoundingRows: rows }))).toEqual(
      {
        company_id: 1,
        cash_rounding: true,
        rounding_method: 20,
        only_round_cash_method: true,
      },
    );
  });

  it('uses sequence 10 when the row has none', () => {
    const rows = [
      roundingRow({ id: 50, sequence: undefined }),
      roundingRow({ id: 60, sequence: 9 }),
    ];
    expect(
      bePosConfigCreateValues({ company_id: 1 }, context({ cashRoundingRows: rows }))
        .rounding_method,
    ).toBe(60);
  });

  it('overwrites values already present, like the Odoo assignments', () => {
    const vals = {
      company_id: 1,
      cash_rounding: false,
      rounding_method: 7,
      only_round_cash_method: false,
    };
    expect(bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow()] }))).toEqual({
      company_id: 1,
      cash_rounding: true,
      rounding_method: 10,
      only_round_cash_method: true,
    });
  });

  it('does not mutate the input values', () => {
    const vals = { company_id: 1 };
    bePosConfigCreateValues(vals, context({ cashRoundingRows: [roundingRow()] }));
    expect(vals).toEqual({ company_id: 1 });
  });
});

describe('bePosConfigCreateValuesList', () => {
  it('maps every entry independently and keeps the order', () => {
    const companies = [beCompany, frCompany, { id: 3, countryCode: 'BE' }];
    const list = [{ company_id: 1 }, { company_id: 2 }, { company_id: 3 }, { name: 'No company' }];
    expect(
      bePosConfigCreateValuesList(
        list,
        context({
          companies,
          cashRoundingRows: [roundingRow(), roundingRow({ id: 11, companyId: 3 })],
        }),
      ),
    ).toEqual([
      {
        company_id: 1,
        cash_rounding: true,
        rounding_method: 10,
        only_round_cash_method: true,
      },
      { company_id: 2 },
      {
        company_id: 3,
        cash_rounding: true,
        rounding_method: 11,
        only_round_cash_method: true,
      },
      { name: 'No company' },
    ]);
  });

  it('returns an empty list for an empty input', () => {
    expect(bePosConfigCreateValuesList([], context())).toEqual([]);
  });
});
