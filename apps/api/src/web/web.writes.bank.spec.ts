import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;

/** A PrismaService over a fake client with no access groups and a passthrough transaction. */
function writePrisma(overrides: Record<string, unknown> = {}): PrismaService {
  const client: Record<string, unknown> = {
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [] },
    ...overrides,
  };
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
  return prismaWith(client);
}

const clearingRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: 'IBAN',
  country: { id: 3n, name: { en_US: 'Belgium' }, code: 'BE' },
  ...overrides,
});

const bankRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  active: true,
  accountNumber: 'BE68 5390 0754 7034',
  sanitizedAccountNumber: 'BE68539007547034',
  holderName: 'Alice',
  partner: { id: 5n, name: 'Alice' },
  allowOutgoingPayment: false,
  bankName: null,
  street: null,
  street2: null,
  postalCode: null,
  city: null,
  region: null,
  country: null,
  bankBic: null,
  clearingLabel: { id: 1n, name: 'IBAN' },
  clearingNumber: null,
  sequence: 10,
  company: null,
  note: null,
  ...overrides,
});

const bankComputeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  accountNumber: 'BE68 5390 0754 7034',
  bankBic: 'gebabebb',
  ...overrides,
});

describe('clearing.label writes', () => {
  test('create maps fields and returns the new id', async () => {
    let created: Record<string, unknown> | undefined;
    const prisma = writePrisma({
      clearingLabel: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 1n };
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'clearing.label',
          method: 'create',
          args: [{ name: 'IBAN', country_id: [3, 'Belgium'] }],
        },
        sessionUser,
      ),
    ).toBe(1);
    expect(created).toEqual({ name: 'IBAN', countryId: 3n });
  });

  test('web_save on empty ids creates and returns the web_read projection', async () => {
    const prisma = writePrisma({
      clearingLabel: {
        create: async () => ({ id: 1n }),
        findMany: async () => [clearingRow()],
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'clearing.label',
          method: 'web_save',
          args: [[], { name: 'IBAN', country_id: 3 }],
          kwargs: { specification: { name: {}, country_id: { fields: { display_name: {} } } } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 1, name: 'IBAN', country_id: { id: 3, display_name: 'Belgium' } }]);
  });
});

describe('res.partner.bank writes', () => {
  test('create maps fields and sanitizes the stored account number and BIC', async () => {
    let created: Record<string, unknown> | undefined;
    const updates: unknown[] = [];
    const prisma = writePrisma({
      partnerBankAccount: {
        create: async (args: { data: Record<string, unknown> }) => {
          created = args.data;
          return { id: 10n };
        },
        findMany: async () => [bankComputeRow()],
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner.bank',
          method: 'create',
          args: [
            {
              account_number: 'BE68 5390 0754 7034',
              partner_id: 5,
              clearing_label_id: 1,
              bank_bic: 'gebabebb',
              allow_out_payment: true,
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(10);
    expect(created).toEqual({
      active: true,
      allowOutgoingPayment: true,
      sequence: 10,
      accountNumber: 'BE68 5390 0754 7034',
      partnerId: 5n,
      clearingLabelId: 1n,
      bankBic: 'gebabebb',
    });
    expect(updates).toEqual([
      {
        where: { id: 10n },
        data: { sanitizedAccountNumber: 'BE68539007547034', bankBic: 'GEBABEBB' },
      },
    ]);
  });

  test('write maps values and refreshes the sanitized account number', async () => {
    const updates: unknown[] = [];
    const prisma = writePrisma({
      partnerBankAccount: {
        updateMany: async () => ({ count: 1 }),
        findMany: async () => [
          bankComputeRow({ accountNumber: 'FR76 3000 6000 0112 3456 7890 189', bankBic: null }),
        ],
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner.bank',
          method: 'write',
          args: [[10], { account_number: 'FR76 3000 6000 0112 3456 7890 189', bank_name: 'BNP' }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(updates).toEqual([
      {
        where: { id: 10n },
        data: { sanitizedAccountNumber: 'FR7630006000011234567890189' },
      },
    ]);
  });

  test('web_save on empty ids creates and returns the web_read projection', async () => {
    const prisma = writePrisma({
      partnerBankAccount: {
        create: async () => ({ id: 10n }),
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.partner !== undefined ? [bankRow()] : [bankComputeRow({ bankBic: null })],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner.bank',
          method: 'web_save',
          args: [
            [],
            { account_number: 'BE68 5390 0754 7034', partner_id: 5, clearing_label_id: 1 },
          ],
          kwargs: {
            specification: { account_number: {}, partner_id: { fields: { display_name: {} } } },
          },
        },
        sessionUser,
      ),
    ).toEqual([
      {
        id: 10,
        account_number: 'BE68 5390 0754 7034',
        partner_id: { id: 5, display_name: 'Alice' },
      },
    ]);
  });

  test('a write without a session is forbidden', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'res.partner.bank',
        method: 'write',
        args: [[10], { bank_name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
