import { describe, expect, test } from 'bun:test';

import {
  computePlaceOfSupply,
  fiscalStateForMove,
  groupMovesByFiscalState,
  type FiscalStateMove,
  type PlaceOfSupplyMove,
  type SupplyPartner,
  type SupplyState,
} from '@odoo/addon-l10n-in';

const gj: SupplyState = { id: 24, tin: '24', countryCode: 'IN' };
const mh: SupplyState = { id: 27, tin: '27', countryCode: 'IN' };
const hp: SupplyState = { id: 2, tin: '02', countryCode: 'IN' };
const foreign: SupplyState = { id: 96, tin: '96', countryCode: 'IN' };
const usState: SupplyState = { id: 900, tin: null, countryCode: 'US' };

const partner = (
  overrides: Partial<SupplyPartner> & { commercialPartnerId: number | null },
): SupplyPartner => ({
  state: null,
  countryCode: 'IN',
  ...overrides,
});

const move = (overrides: Partial<PlaceOfSupplyMove>): PlaceOfSupplyMove => ({
  countryCode: 'IN',
  isSaleDocument: true,
  journalType: 'sale',
  partner: partner({ commercialPartnerId: 1, state: gj }),
  partnerShipping: partner({ commercialPartnerId: 1, state: gj }),
  commercialPartnerState: gj,
  companyState: gj,
  ...overrides,
});

describe('place of supply (_compute_l10n_in_state_id)', () => {
  test('a sale document uses the shipping partner when it shares the commercial entity', () => {
    expect(
      computePlaceOfSupply(
        move({ partnerShipping: partner({ commercialPartnerId: 1, state: hp }) }),
        foreign,
      ),
    ).toEqual(hp);
  });

  test('a shipping partner of another commercial entity is ignored', () => {
    expect(
      computePlaceOfSupply(
        move({
          partner: partner({ commercialPartnerId: 1, state: gj }),
          partnerShipping: partner({ commercialPartnerId: 2, state: mh }),
        }),
        foreign,
      ),
    ).toEqual(gj);
  });

  test('the partner state, then its commercial partner state, then the company state', () => {
    expect(
      computePlaceOfSupply(
        move({
          partner: partner({ commercialPartnerId: 1, state: null }),
          partnerShipping: partner({ commercialPartnerId: 1, state: null }),
          commercialPartnerState: null,
          companyState: mh,
        }),
        foreign,
      ),
    ).toEqual(mh);
  });

  test('a foreign partner country or a non-Indian state gets the foreign state', () => {
    const foreignPartner = partner({
      commercialPartnerId: 1,
      countryCode: 'US',
      state: usState,
    });
    expect(
      computePlaceOfSupply(
        move({ partner: foreignPartner, partnerShipping: foreignPartner }),
        foreign,
      ),
    ).toEqual(foreign);
    const usStatePartner = partner({ commercialPartnerId: 1, state: usState });
    expect(
      computePlaceOfSupply(
        move({ partner: usStatePartner, partnerShipping: usStatePartner }),
        foreign,
      ),
    ).toEqual(foreign);
  });

  test('a purchase document uses the company state and other journals clear it', () => {
    expect(
      computePlaceOfSupply(move({ journalType: 'purchase', isSaleDocument: false }), foreign),
    ).toEqual(gj);
    expect(
      computePlaceOfSupply(move({ journalType: 'bank', isSaleDocument: false }), foreign),
    ).toBe(null);
    expect(computePlaceOfSupply(move({ countryCode: 'US' }), foreign)).toBe(null);
  });
});

const fiscalMove = (overrides: Partial<FiscalStateMove>): FiscalStateMove => ({
  countryCode: 'IN',
  isInvoice: true,
  partnerAccountPositionId: null,
  partnerShippingAccountPositionId: null,
  gstTreatment: 'regular',
  isSaleDocument: true,
  isPurchaseDocument: false,
  placeOfSupplyState: gj,
  partnerState: gj,
  partnerCountryCode: 'IN',
  companyState: gj,
  ...overrides,
});

describe('fiscal state (_get_fiscal_state)', () => {
  test('non-Indian, non-invoice and manually positioned moves get no state', () => {
    expect(fiscalStateForMove(fiscalMove({ countryCode: 'US' }), foreign, foreign)).toBe(null);
    expect(fiscalStateForMove(fiscalMove({ isInvoice: false }), foreign, foreign)).toBe(null);
    expect(fiscalStateForMove(fiscalMove({ partnerAccountPositionId: 3 }), foreign, foreign)).toBe(
      null,
    );
    expect(
      fiscalStateForMove(fiscalMove({ partnerShippingAccountPositionId: 3 }), foreign, foreign),
    ).toBe(null);
  });

  test('SEZ supply targets the SEZ state', () => {
    expect(
      fiscalStateForMove(fiscalMove({ gstTreatment: 'special_economic_zone' }), foreign, hp),
    ).toEqual(hp);
  });

  test('sale documents use the place of supply, or the foreign state for TIN 96', () => {
    expect(fiscalStateForMove(fiscalMove({ placeOfSupplyState: mh }), foreign, hp)).toEqual(mh);
    expect(fiscalStateForMove(fiscalMove({ placeOfSupplyState: foreign }), foreign, hp)).toEqual(
      foreign,
    );
    // An empty place of supply returns the empty recordset, not the foreign state.
    expect(fiscalStateForMove(fiscalMove({ placeOfSupplyState: null }), foreign, hp)).toBe(null);
  });

  test('purchase documents compare the place of supply with the vendor state', () => {
    const purchase = (
      placeOfSupplyState: SupplyState | null,
      partnerState: SupplyState | null,
    ): FiscalStateMove =>
      fiscalMove({
        isSaleDocument: false,
        isPurchaseDocument: true,
        placeOfSupplyState,
        partnerState,
        companyState: gj,
      });
    // same state -> company state
    expect(fiscalStateForMove(purchase(mh, mh), foreign, hp)).toEqual(gj);
    // different place of supply, not the company state -> place of supply
    expect(fiscalStateForMove(purchase(mh, gj), foreign, hp)).toEqual(mh);
    // different from partner but equal to company state -> partner state
    expect(fiscalStateForMove(purchase(gj, mh), foreign, hp)).toEqual(mh);
    // TIN 96 stays the place of supply
    expect(fiscalStateForMove(purchase(foreign, mh), foreign, hp)).toEqual(foreign);
    // foreign vendor country skips the purchase branch
    expect(
      fiscalStateForMove(purchase(mh, mh), foreign, hp) &&
        fiscalStateForMove({ ...purchase(mh, mh), partnerCountryCode: 'US' }, foreign, hp),
    ).toBe(null);
  });

  test('moves are grouped by state in first-appearance order', () => {
    const groups = groupMovesByFiscalState(
      [
        { id: 1, ...fiscalMove({ placeOfSupplyState: mh }) },
        { id: 2, ...fiscalMove({ placeOfSupplyState: gj }) },
        { id: 3, ...fiscalMove({ placeOfSupplyState: mh }) },
        { id: 4, ...fiscalMove({ countryCode: 'US' }) },
      ],
      foreign,
      hp,
    );
    expect(groups.map((group) => [group.state?.id ?? null, group.moveIds])).toEqual([
      [27, [1, 3]],
      [24, [2]],
      [null, [4]],
    ]);
  });
});
