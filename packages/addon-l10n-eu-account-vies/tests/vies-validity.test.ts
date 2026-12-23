import { describe, expect, test } from 'bun:test';

import {
  groupPartnersByVat,
  hasVat,
  planViesUpdate,
  planViesValidity,
  viesStatusUpdate,
} from '@odoo/addon-l10n-eu-account-vies';

// Source: l10n_eu_account_vies/models/res_partner.py (Odoo 20 @ 67611077d3ee)
// and the addon tests test_vat_numbers.py / test_vies_iap.py.

describe('has_vat (odoo/addons/base/models/res_partner.py:942-945)', () => {
  test('placeholder values are not usable VATs', () => {
    expect(hasVat('BE0477472701')).toBe(true);
    expect(hasVat(null)).toBe(false);
    expect(hasVat('')).toBe(false);
    expect(hasVat('/')).toBe(false);
    expect(hasVat('na')).toBe(false);
    expect(hasVat('NA')).toBe(false);
  });

  test('only the exact placeholders are rejected', () => {
    expect(hasVat('na ')).toBe(true);
    expect(hasVat('Na')).toBe(true);
  });
});

describe('_update_vies_status (res_partner.py:169-180)', () => {
  test('valid marks the VAT valid with a chatter message', () => {
    expect(viesStatusUpdate('valid')).toEqual({
      viesValid: true,
      message: 'The Intra-Community validity has been updated to: valid.',
    });
  });

  test('unassigned is invalid and reports the status', () => {
    expect(viesStatusUpdate('unassigned')).toEqual({
      viesValid: false,
      message: 'The Intra-Community validity has been updated to: unassigned.',
    });
  });

  test('pending and fault are invalid with their own messages', () => {
    expect(viesStatusUpdate('pending')).toEqual({
      viesValid: false,
      message: 'The VIES check is pending. The status will be updated soon.',
    });
    expect(viesStatusUpdate('fault')).toEqual({
      viesValid: false,
      message: 'The VIES check failed. Please check the Tax ID manually.',
    });
  });

  test('any other status is invalid and silent', () => {
    expect(viesStatusUpdate('invalid')).toEqual({ viesValid: false, message: null });
  });
});

describe('_compute_vies_valid (res_partner.py:43-58)', () => {
  test('no company with the VIES check marks every partner invalid without calling IAP', () => {
    let calls = 0;
    const updates = planViesValidity({
      anyCompanyVatCheckVies: false,
      checkVat: () => {
        calls += 1;
        return 'valid';
      },
      partners: [
        { id: '1', vat: 'BE0477472701', parent: null, viesValid: true },
        { id: '2', vat: null, parent: null, viesValid: true },
      ],
    });
    expect(updates.map((update) => [update.id, update.viesValid])).toEqual([
      ['1', false],
      ['2', false],
    ]);
    expect(calls).toBe(0);
  });

  test('a partner without a usable VAT is invalid without calling IAP', () => {
    let calls = 0;
    const updates = planViesValidity({
      anyCompanyVatCheckVies: true,
      checkVat: () => {
        calls += 1;
        return 'valid';
      },
      partners: [{ id: '1', vat: '/', parent: null, viesValid: true }],
    });
    expect(updates).toEqual([{ id: '1', viesValid: false, message: null, status: null }]);
    expect(calls).toBe(0);
  });

  test('a child sharing its parent VAT inherits the parent computed in the same batch', () => {
    // Mirrors test_vies_valid_child_computed_before_parent_in_batch: the
    // child is listed first, the parent is checked first because parents sort
    // before children.
    const updates = planViesValidity({
      anyCompanyVatCheckVies: true,
      checkVat: (vat) => (vat === 'BE0477472701' ? 'valid' : 'unassigned'),
      partners: [
        {
          id: 'child',
          vat: 'BE0477472701',
          parent: { id: 'parent', vat: 'BE0477472701', viesValid: false },
          viesValid: false,
        },
        { id: 'parent', vat: 'BE0477472701', parent: null, viesValid: false },
      ],
    });
    expect(updates).toEqual([
      {
        id: 'parent',
        viesValid: true,
        message: 'The Intra-Community validity has been updated to: valid.',
        status: 'valid',
      },
      { id: 'child', viesValid: true, message: null, status: null },
    ]);
  });

  test('a child inherits a parent outside the batch from its stored value', () => {
    const updates = planViesValidity({
      anyCompanyVatCheckVies: true,
      checkVat: () => 'fault',
      partners: [
        {
          id: 'child',
          vat: 'BE0477472701',
          parent: { id: 'parent', vat: 'BE0477472701', viesValid: true },
          viesValid: false,
        },
      ],
    });
    expect(updates).toEqual([{ id: 'child', viesValid: true, message: null, status: null }]);
  });

  test('a different VAT from the parent is checked and status messages are applied', () => {
    const updates = planViesValidity({
      anyCompanyVatCheckVies: true,
      checkVat: () => 'pending',
      partners: [
        {
          id: 'child',
          vat: 'BE0477472701',
          parent: { id: 'parent', vat: 'ATU12345675', viesValid: true },
          viesValid: true,
        },
      ],
    });
    expect(updates).toEqual([
      {
        id: 'child',
        viesValid: false,
        message: 'The VIES check is pending. The status will be updated soon.',
        status: 'pending',
      },
    ]);
  });

  test('parents keep their input order and are processed before children', () => {
    const checked: string[] = [];
    planViesValidity({
      anyCompanyVatCheckVies: true,
      checkVat: (vat) => {
        checked.push(vat);
        return 'valid';
      },
      partners: [
        {
          id: 'child',
          vat: 'CHILD',
          parent: { id: 'parent', vat: 'PARENT', viesValid: false },
          viesValid: false,
        },
        { id: 'first', vat: 'FIRST', parent: null, viesValid: false },
        { id: 'parent', vat: 'PARENT', parent: null, viesValid: false },
      ],
    });
    expect(checked).toEqual(['FIRST', 'PARENT', 'CHILD']);
  });
});

describe('_cron_check_vies_validity_iap grouping (res_partner.py:136-148)', () => {
  const partners = [
    { id: '1', vat: 'BE0477472701' },
    { id: '2', vat: 'ATU12345675' },
    { id: '3', vat: 'BE0477472701' },
    { id: '4', vat: null },
  ];

  test('partners are grouped by the VAT keys of the IAP response', () => {
    expect(
      groupPartnersByVat(partners, { BE0477472701: 'valid', ATU12345675: 'unassigned' }),
    ).toEqual([
      { vat: 'BE0477472701', partnerIds: ['1', '3'], status: 'valid' },
      { vat: 'ATU12345675', partnerIds: ['2'], status: 'unassigned' },
    ]);
  });

  test('a VAT with no partner is dropped and a partner VAT outside the response is ignored', () => {
    expect(groupPartnersByVat(partners, { FR123: 'valid' })).toEqual([]);
    expect(groupPartnersByVat([{ id: '5', vat: 'XX1' }], { BE0477472701: 'valid' })).toEqual([]);
  });

  test('the update plan applies each status to its whole group', () => {
    expect(planViesUpdate(partners, { BE0477472701: 'valid' })).toEqual([
      {
        id: '1',
        viesValid: true,
        message: 'The Intra-Community validity has been updated to: valid.',
        status: 'valid',
      },
      {
        id: '3',
        viesValid: true,
        message: 'The Intra-Community validity has been updated to: valid.',
        status: 'valid',
      },
    ]);
  });
});
