import { describe, expect, test } from 'bun:test';
import { WebService } from './web.service';
import { prismaWith } from './web.spec-support';

function serviceWith(overrides: Record<string, unknown>) {
  return new WebService(prismaWith(overrides));
}

describe('has_groups / context_get', () => {
  test('has_groups returns whether the session user is in the group', async () => {
    const service = serviceWith({
      user: { findUnique: async () => ({ id: 7n }) },
      externalIdentifier: {
        findUnique: async ({ where }: { where: { module_name: { name: string } } }) =>
          where.module_name.name === 'group_system'
            ? { modelName: 'res.groups', recordId: 6n }
            : null,
      },
      userRole: { findMany: async () => [{ roleId: 6n }] },
      roleInheritance: { findMany: async () => [] },
    });
    expect(
      await service.callKw(
        { model: 'res.users', method: 'has_groups', args: ['base.group_system'] },
        7n,
      ),
    ).toBe(true);
    expect(
      await service.callKw(
        { model: 'res.users', method: 'has_groups', args: ['base.group_missing'] },
        7n,
      ),
    ).toBe(false);
  });

  test('context_get returns safe context', async () => {
    const service = serviceWith({
      user: {
        findUnique: async () => ({
          id: 7n,
          defaultCompanyId: 1n,
          partner: { language: 'en_US', timezone: 'UTC' },
          companies: [{ companyId: 1n }, { companyId: 2n }],
        }),
      },
    });
    expect(
      await service.callKw({ model: 'res.users', method: 'context_get', args: [] }, 7n),
    ).toEqual({ uid: 7, lang: 'en_US', tz: 'UTC', allowed_company_ids: [1, 2] });
  });
});
