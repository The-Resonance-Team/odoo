import { prismaWith } from './web.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

export const sessionUser = 7n;

type Row = Record<string, unknown>;

interface Seed {
  accountMove?: Row[];
  accountMoveLine?: Row[];
  accountJournal?: Row[];
  company?: Row[];
  externalIdentifier?: Row[];
  /** Explicit res.groups memberships for the session user in policy tests. */
  userRoles?: bigint[];
  /** Injected failure inside the transaction, to test rollback after SQL. */
  onLineUpdate?: (args: { where: Row; data: Row }) => void;
}

export const company = { id: 1n, name: 'My Company', currencyId: 2n };
export const currency = { id: 2n, code: 'USD', name: 'US Dollar' };
export const journal = {
  id: 7n,
  code: 'MISC',
  name: { en_US: 'Miscellaneous Operations' },
  companyId: 1n,
  currencyId: 2n,
  company: { currencyId: 2n },
};
export const partner = { id: 5n, name: 'Azure Interior' };
export const account = { id: 8n, name: { en_US: 'Receivable' }, code: '400000' };

export const moveRow = (overrides: Row = {}): Row => ({
  id: 10n,
  name: 'INV/2026/0001',
  ref: 'SO001',
  date: new Date('2026-04-01T00:00:00Z'),
  invoiceDate: new Date('2026-04-01T00:00:00Z'),
  invoiceDateDue: new Date('2026-04-30T00:00:00Z'),
  state: 'draft',
  moveType: 'out_invoice',
  paymentState: 'not_paid',
  autoPost: 'no',
  reviewState: 'no_review',
  journalId: 7n,
  companyId: 1n,
  partnerId: 5n,
  commercialPartnerId: 5n,
  currencyId: 2n,
  invoicePaymentTermId: null,
  invoiceUserId: null,
  amountUntaxed: 0,
  amountTax: 0,
  amountTotal: 0,
  amountResidual: 0,
  ...overrides,
});

export const lineRow = (id: bigint, moveId: bigint | null, overrides: Row = {}): Row => ({
  id,
  moveId,
  moveName: 'INV/2026/0001',
  journalId: 7n,
  companyId: 1n,
  companyCurrencyId: 2n,
  currencyId: 2n,
  accountId: 8n,
  partnerId: 5n,
  name: 'Consulting',
  date: new Date('2026-04-01T00:00:00Z'),
  invoiceDate: new Date('2026-04-01T00:00:00Z'),
  dateMaturity: null,
  ref: 'SO001',
  sequence: 100,
  parentState: 'draft',
  displayType: 'product',
  debit: 0,
  credit: 0,
  balance: 0,
  amountCurrency: 0,
  amountResidual: 0,
  amountResidualCurrency: 0,
  reconciled: false,
  ...overrides,
});

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (condition !== null && typeof condition === 'object') {
      if ('in' in condition) return (condition as { in: unknown[] }).in.includes(value);
      if ('notIn' in condition) return !(condition as { notIn: unknown[] }).notIn.includes(value);
      if ('not' in condition) return value !== (condition as { not: unknown }).not;
    }
    return value === condition;
  });
}

function fakeDelegate(rows: Row[], nextId: { value: number }) {
  return {
    async create(args: { data: Row }) {
      const id = BigInt(nextId.value++);
      const row = { id, ...args.data };
      rows.push(row);
      return { id };
    },
    async findMany(args: { where?: Row }) {
      return rows.filter((row) => matches(row, args.where ?? {}));
    },
    async findUnique(args: { where: Row }) {
      return rows.find((row) => matches(row, args.where)) ?? null;
    },
    async update(args: { where: Row; data: Row }) {
      const row = rows.find((item) => matches(item, args.where));
      if (row !== undefined) Object.assign(row, args.data);
      return row ?? null;
    },
    async updateMany(args: { where: Row; data: Row }) {
      let count = 0;
      for (const row of rows) {
        if (matches(row, args.where)) {
          Object.assign(row, args.data);
          count++;
        }
      }
      return { count };
    },
    async deleteMany(args: { where: Row }) {
      const doomed = rows.filter((row) => matches(row, args.where)).map((row) => row.id as bigint);
      for (let i = rows.length - 1; i >= 0; i--) {
        if (matches(rows[i]!, args.where)) rows.splice(i, 1);
      }
      return { count: doomed.length };
    },
  };
}

/** A transactional fake PrismaService for account.move and account.move.line. */
export function writePrisma(seed: Seed = {}): {
  prisma: PrismaService;
  state: Required<Omit<Seed, 'onLineUpdate' | 'userRoles'>>;
} {
  const state = {
    accountMove: [...(seed.accountMove ?? [])],
    accountMoveLine: [...(seed.accountMoveLine ?? [])],
    accountJournal: [...(seed.accountJournal ?? [journal])],
    company: [...(seed.company ?? [company])],
    externalIdentifier: [...(seed.externalIdentifier ?? [])],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => {
    const moveDelegate = fakeDelegate(draft.accountMove, nextId);
    const lineDelegate = fakeDelegate(draft.accountMoveLine, nextId);
    const journalById = new Map(draft.accountJournal.map((row) => [row.id, row]));
    const companyById = new Map(draft.company.map((row) => [row.id, row]));
    const currencyById = new Map<bigint, Row>([[currency.id, currency]]);
    for (const row of draft.company) {
      if (row.currencyId !== undefined) {
        currencyById.set(row.currencyId as bigint, { id: row.currencyId, code: 'USD' });
      }
    }

    return {
      userRole: { findMany: async () => (seed.userRoles ?? []).map((roleId) => ({ roleId })) },
      roleInheritance: { findMany: async () => [] },
      accountJournal: fakeDelegate(draft.accountJournal, nextId),
      company: fakeDelegate(draft.company, nextId),
      externalIdentifier: fakeDelegate(draft.externalIdentifier, nextId),
      accountMoveLine: {
        ...lineDelegate,
        update: async (args: { where: Row; data: Row }) => {
          seed.onLineUpdate?.(args);
          return lineDelegate.update(args);
        },
        updateMany: async (args: { where: Row; data: Row }) => {
          seed.onLineUpdate?.(args);
          return lineDelegate.updateMany(args);
        },
        findMany: async (args: { where?: Row }) => {
          const rows = await lineDelegate.findMany(args);
          return rows.map((row) => ({
            move: draft.accountMove.find((move) => move.id === row.moveId) ?? {
              id: row.moveId,
              name: null,
            },
            moveName: row.moveName,
            journal: journalById.get(row.journalId as bigint) ?? null,
            company: companyById.get(row.companyId as bigint) ?? null,
            companyCurrency: currencyById.get(row.companyCurrencyId as bigint) ?? null,
            currency: currencyById.get(row.currencyId as bigint) ?? currency,
            account: row.accountId === null ? null : account,
            partner: row.partnerId === null ? null : partner,
            ...row,
          }));
        },
      },
      accountMove: {
        ...moveDelegate,
        findUnique: async (args: { where: Row }) => {
          const row = await moveDelegate.findUnique(args);
          return row === null
            ? null
            : {
                ...row,
                company: companyById.get(row.companyId as bigint) ?? null,
                name: row.name ?? null,
                moveName: row.name ?? null,
                invoiceDate: row.invoiceDate ?? null,
              };
        },
        deleteMany: async (args: { where: Row }) => {
          const doomed = draft.accountMove
            .filter((row) => matches(row, args.where))
            .map((row) => row.id as bigint);
          // Prisma AccountMoveLine.moveId is onDelete: Cascade.
          for (let i = draft.accountMoveLine.length - 1; i >= 0; i--) {
            if (doomed.includes(draft.accountMoveLine[i]!.moveId as bigint)) {
              draft.accountMoveLine.splice(i, 1);
            }
          }
          return moveDelegate.deleteMany(args);
        },
        findMany: async (args: { where?: Row }) => {
          const rows = await moveDelegate.findMany(args);
          return rows.map((row) => ({
            journal: journalById.get(row.journalId as bigint) ?? journal,
            company: companyById.get(row.companyId as bigint) ?? null,
            partner: row.partnerId === null ? null : partner,
            commercialPartner: row.commercialPartnerId === null ? null : partner,
            currency: currencyById.get(row.currencyId as bigint) ?? currency,
            invoicePaymentTerm: null,
            invoiceUser: null,
            accountMoveLines: draft.accountMoveLine
              .filter((line) => line.moveId === row.id)
              .map((line) => ({ ...line })),
            ...row,
          }));
        },
      },
    };
  };

  const client = makeClient(state);
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const draft = structuredClone(state);
    const result = await work(makeClient(draft));
    state.accountMove = draft.accountMove;
    state.accountMoveLine = draft.accountMoveLine;
    state.accountJournal = draft.accountJournal;
    state.company = draft.company;
    state.externalIdentifier = draft.externalIdentifier;
    return result;
  };
  return { prisma: prismaWith(client), state };
}

export const header = {
  journal_id: 7,
  date: '2026-04-01',
  move_type: 'entry',
};
