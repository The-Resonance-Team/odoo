import { describe, expect, test } from 'bun:test';
import { checkPartnerCompany, checkPartnerName, checkPartnerParent } from '@odoo/addon-base';

// Odoo 20 source: odoo/addons/base/models/res_partner.py.
// _check_name: :422-426, _check_parent_id: :611-614 (ORM _has_cycle:
// odoo/orm/models.py:5125-5184), _check_partner_company: :616-626.

describe('checkPartnerName', () => {
  test('a contact without a name is rejected', () => {
    expect(checkPartnerName({ name: null, type: 'contact' })).toBe('Contacts require a name');
  });

  test('a null type passes, because the SQL check is then NULL', () => {
    // PostgreSQL accepts a CHECK that evaluates to NULL; the model default is
    // 'contact' (res_partner.py:353-354), but NULL is a stored possibility.
    expect(checkPartnerName({ name: null, type: null })).toBeNull();
    expect(checkPartnerName({ name: null })).toBeNull();
  });

  test('an empty name passes, because the SQL check is IS NOT NULL', () => {
    expect(checkPartnerName({ name: '', type: 'contact' })).toBeNull();
  });

  test('a non-contact address type may be unnamed', () => {
    expect(checkPartnerName({ name: null, type: 'invoice' })).toBeNull();
    expect(checkPartnerName({ name: null, type: 'delivery' })).toBeNull();
    expect(checkPartnerName({ name: null, type: 'other' })).toBeNull();
  });

  test('a named contact passes', () => {
    expect(checkPartnerName({ name: 'John', type: 'contact' })).toBeNull();
  });
});

describe('checkPartnerParent', () => {
  test('a valid nested chain has no cycle', () => {
    const parents = new Map<bigint, bigint | null>([
      [1n, null],
      [2n, 1n],
      [3n, 2n],
    ]);
    expect(checkPartnerParent(3n, parents)).toBeNull();
    expect(checkPartnerParent(1n, parents)).toBeNull();
  });

  test('a record that reaches itself is rejected', () => {
    const parents = new Map<bigint, bigint | null>([
      [1n, 2n],
      [2n, 1n],
    ]);
    expect(checkPartnerParent(1n, parents)).toBe(
      'You cannot create recursive Partner hierarchies.',
    );
  });

  test('a self-parent is rejected', () => {
    expect(checkPartnerParent(1n, new Map([[1n, 1n]]))).toBe(
      'You cannot create recursive Partner hierarchies.',
    );
  });

  test('a cycle elsewhere on the chain is not reported, like _has_cycle', () => {
    // _has_cycle only selects rows where source = destination, and source stays
    // the checked record: a tail into a cycle is not a cycle of that record.
    const parents = new Map<bigint, bigint | null>([
      [1n, 2n],
      [2n, 1n],
      [3n, 1n],
    ]);
    expect(checkPartnerParent(3n, parents)).toBeNull();
  });

  test('a missing parent ends the chain', () => {
    expect(checkPartnerParent(5n, new Map())).toBeNull();
    expect(checkPartnerParent(5n, new Map([[5n, 9n]]))).toBeNull();
  });
});

describe('checkPartnerCompany', () => {
  test('a company partner matching its company passes', () => {
    expect(
      checkPartnerCompany({ id: 10n, isCompany: true, companyId: 100n }, [
        { companyId: 100n, partnerId: 10n },
      ]),
    ).toBeNull();
  });

  test('a company partner assigned to another company is rejected', () => {
    expect(
      checkPartnerCompany({ id: 10n, isCompany: true, companyId: 101n }, [
        { companyId: 100n, partnerId: 10n },
      ]),
    ).toBe(
      'The company assigned to this partner does not match the company this partner represents.',
    );
  });

  test('one mismatching company among several is rejected', () => {
    expect(
      checkPartnerCompany({ id: 10n, isCompany: true, companyId: 100n }, [
        { companyId: 100n, partnerId: 10n },
        { companyId: 101n, partnerId: 10n },
      ]),
    ).toBe(
      'The company assigned to this partner does not match the company this partner represents.',
    );
  });

  test('non-company partners and partners without a company are skipped', () => {
    expect(
      checkPartnerCompany({ id: 10n, isCompany: false, companyId: 101n }, [
        { companyId: 100n, partnerId: 10n },
      ]),
    ).toBeNull();
    expect(
      checkPartnerCompany({ id: 10n, isCompany: true, companyId: null }, [
        { companyId: 100n, partnerId: 10n },
      ]),
    ).toBeNull();
  });

  test('a company partner without a matching company row passes', () => {
    expect(
      checkPartnerCompany({ id: 10n, isCompany: true, companyId: 100n }, [
        { companyId: 100n, partnerId: 11n },
      ]),
    ).toBeNull();
    expect(checkPartnerCompany({ id: 10n, isCompany: true, companyId: 100n }, [])).toBeNull();
  });
});
