import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

describe('name_get', () => {
  test('returns id/display_name pairs', async () => {
    const prisma = prismaWith({
      partner: {
        findMany: async () => [
          {
            id: 5n,
            name: 'Alice',
            completeName: 'Alice',
            type: 'contact',
            isCompany: false,
            active: true,
            parentId: null,
            parent: null,
            commercialPartner: null,
            company: null,
            email: null,
            phone: null,
            street: null,
            street2: null,
            postalCode: null,
            city: null,
            country: null,
            region: null,
            taxIdentifier: null,
            website: null,
            jobTitle: null,
            language: null,
            timezone: null,
            color: null,
          },
        ],
      },
      userRole: { findMany: async () => [] },
      roleInheritance: { findMany: async () => [] },
      externalIdentifier: { findMany: async () => [] },
    } as any);
    expect(
      await callModel(
        prisma as PrismaService,
        { model: 'res.partner', method: 'name_get', args: [[5]] },
        1n,
      ),
    ).toEqual([[5, 'Alice']]);
  });
});
