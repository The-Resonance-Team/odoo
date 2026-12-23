import { describe, expect, test } from 'bun:test';
import { NotFoundException } from '@nestjs/common';

import { serviceWith } from './web.spec-support';

// Odoo 20: /web/dataset/call_kw (web controllers/dataset.py).
describe('WebService.callKw', () => {
  test('has_group follows implied groups and rejects unknown xmlids', async () => {
    const service = serviceWith({
      user: { findUnique: async () => ({ id: 7n }) },
      externalIdentifier: {
        findUnique: async ({ where }: { where: { module_name: { name: string } } }) =>
          where.module_name.name === 'group_system'
            ? { modelName: 'res.groups', recordId: 6n }
            : null,
      },
      userRole: { findMany: async () => [{ roleId: 5n }] },
      roleInheritance: { findMany: async () => [{ roleId: 5n, impliedRoleId: 6n }] },
    });

    expect(
      await service.callKw({
        model: 'res.users',
        method: 'has_group',
        args: [7, 'base.group_system'],
      }),
    ).toBe(true);
    expect(
      await service.callKw({
        model: 'res.users',
        method: 'has_group',
        args: [7, 'base.group_missing'],
      }),
    ).toBe(false);
  });

  test('a currency read projects the requested fields with the latest rate', async () => {
    const service = serviceWith({
      currency: {
        findMany: async () => [
          {
            id: 2n,
            code: 'USD',
            symbol: '$',
            fullName: 'US Dollar',
            active: true,
            position: 'before',
            rounding: 0.01,
            decimalPlaces: 2,
            isoNumeric: 840,
            unitLabel: null,
            subunitLabel: null,
          },
        ],
      },
      currencyRate: {
        findMany: async () => [
          { currencyId: 2n, rate: 0.5, effectiveDate: new Date('2026-01-02T00:00:00Z') },
        ],
      },
    });

    expect(
      await service.callKw({
        model: 'res.currency',
        method: 'read',
        args: [[2], ['inverse_rate', 'rate_date']],
      }),
    ).toEqual([{ id: 2, inverse_rate: 2, rate_date: '2026-01-02' }]);
  });

  test('a company search_read filters with the domain and projects fields', async () => {
    const company = {
      id: 1n,
      name: 'My Company',
      active: true,
      sequence: 1,
      currency: { id: 2n, code: 'USD' },
      partner: { id: 3n, name: 'My Company', country: null },
      parent: null,
      children: [{ id: 4n }],
      email: null,
      phone: null,
    };
    const service = serviceWith({
      company: { findMany: async () => [company] },
    });

    const records = (await service.callKw({
      model: 'res.company',
      method: 'search_read',
      args: [[['name', '=', 'My Company']], ['id', 'name', 'child_ids']],
    })) as Record<string, unknown>[];

    expect(records).toEqual([{ id: 1, name: 'My Company', child_ids: [4] }]);
  });

  test('call_button uses the same dispatch as call_kw', async () => {
    const service = serviceWith({
      user: { findUnique: async () => ({ id: 7n }) },
      externalIdentifier: {
        findUnique: async () => ({ modelName: 'res.groups', recordId: 6n }),
      },
      userRole: { findMany: async () => [{ roleId: 6n }] },
      roleInheritance: { findMany: async () => [] },
    });

    expect(
      await service.callButton({
        model: 'res.users',
        method: 'has_group',
        args: [7, 'base.group_system'],
      }),
    ).toBe(true);
  });

  test('an unexposed model method fails loudly', async () => {
    const service = serviceWith({});
    await expect(service.callKw({ model: 'mail.message', method: 'read' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
