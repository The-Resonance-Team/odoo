import { prismaWith } from './web.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

export const sessionUser = 7n;

type Row = Record<string, unknown>;

interface Seed {
  purchaseOrder?: Row[];
  purchaseOrderLine?: Row[];
  accountTax?: Row[];
  accountTaxGroup?: Row[];
  company?: Row[];
  currency?: Row[];
  /** Injected failure inside the transaction, to test rollback after SQL. */
  onLineUpdate?: (args: { where: { id: bigint } }) => void;
}

export const company = {
  id: 1n,
  name: 'My Company',
  currency: { id: 2n, rounding: 0.01, decimalPlaces: 2 },
};
export const currency = { id: 2n, code: 'USD', rounding: 0.01, decimalPlaces: 2 };
export const partner = { id: 5n, name: 'Azure Interior' };
export const product = { id: 30n, template: { name: { en_US: 'Chair' } } };

export const orderRow = (overrides: Row = {}): Row => ({
  id: 10n,
  name: 'P00010',
  state: 'draft',
  priority: '0',
  documentTaxMode: 'tax_excluded',
  dateOrder: new Date('2026-03-10T08:30:00Z'),
  dateApprove: null,
  datePlanned: null,
  partnerRef: null,
  origin: null,
  note: null,
  partnerId: 5n,
  companyId: 1n,
  currencyId: 2n,
  userId: null,
  invoiceStatus: 'no',
  locked: false,
  amountUntaxed: 0,
  amountTax: 0,
  amountTotal: 0,
  amountTotalCc: 0,
  ...overrides,
});

export const lineRow = (id: bigint, orderId: bigint | null, overrides: Row = {}): Row => ({
  id,
  orderId,
  productId: 30n,
  name: `Line ${id}`,
  productQty: 1,
  productUomQty: 1,
  priceUnit: 100,
  discount: 0,
  priceSubtotal: 100,
  priceTotal: 100,
  priceTax: 0,
  sequence: 10,
  displayType: null,
  taxIds: [],
  ...overrides,
});

export const percentTax = (
  id: bigint,
  amount: number,
  priceIncludeOverride: string | null = null,
) => ({
  id,
  name: { en_US: `Tax ${amount}%` },
  sequence: 1,
  amount,
  amountType: 'percent',
  priceIncludeOverride,
  includeBaseAmount: false,
  isBaseAffected: true,
  taxGroupId: 3n,
  taxGroup: {
    id: 3n,
    name: { en_US: 'VAT' },
    sequence: 10,
    precedingSubtotal: null,
    posReceiptLabel: null,
  },
});

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (condition !== null && typeof condition === 'object' && 'in' in condition) {
      return (condition as { in: unknown[] }).in.includes(value);
    }
    if (condition !== null && typeof condition === 'object' && 'notIn' in condition) {
      return !(condition as { notIn: unknown[] }).notIn.includes(value);
    }
    return value === condition;
  });
}

function fakeDelegate(
  rows: Row[],
  nextId: { value: number },
  hooks: { create?: (data: Row) => Row; deleteMany?: (ids: bigint[]) => void } = {},
) {
  return {
    async create(args: { data: Row }) {
      const id = BigInt(nextId.value++);
      const row = { id, ...hooks.create?.(args.data), ...args.data };
      rows.push(row);
      return { id };
    },
    async findMany(args: { where?: Row; select?: Row }) {
      return rows.filter((row) => matches(row, args.where ?? {}));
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
    async update(args: { where: Row; data: Row }) {
      const row = rows.find((item) => matches(item, args.where));
      if (row !== undefined) Object.assign(row, args.data);
      return row ?? null;
    },
    async deleteMany(args: { where: Row }) {
      const doomed = rows.filter((row) => matches(row, args.where)).map((row) => row.id as bigint);
      hooks.deleteMany?.(doomed);
      for (let i = rows.length - 1; i >= 0; i--) {
        if (matches(rows[i]!, args.where)) rows.splice(i, 1);
      }
      return { count: doomed.length };
    },
  };
}

/** A transactional fake PrismaService for purchase.order and purchase.order.line. */
export function writePrisma(seed: Seed = {}): {
  prisma: PrismaService;
  state: Required<Omit<Seed, 'onLineUpdate'>>;
} {
  const state = {
    purchaseOrder: [...(seed.purchaseOrder ?? [])],
    purchaseOrderLine: [...(seed.purchaseOrderLine ?? [])],
    accountTax: [...(seed.accountTax ?? [])],
    accountTaxGroup: [...(seed.accountTaxGroup ?? [])],
    company: [...(seed.company ?? [{ id: 1n, name: 'My Company', currencyId: 2n }])],
    currency: [...(seed.currency ?? [currency])],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => {
    const lineDelegate = fakeDelegate(draft.purchaseOrderLine, nextId, {
      create: (data) => ({
        priceUnit: 0,
        productQty: 0,
        discount: 0,
        sequence: 10,
        displayType: null,
        ...data,
      }),
    });
    const orderDelegate = fakeDelegate(draft.purchaseOrder, nextId, {
      create: (data) => ({
        priority: '0',
        state: 'draft',
        invoiceStatus: 'no',
        locked: false,
        documentTaxMode: 'tax_excluded',
        ...data,
      }),
      deleteMany: (ids) => {
        // Prisma's onDelete: Cascade on PurchaseOrderLine.orderId.
        for (let i = draft.purchaseOrderLine.length - 1; i >= 0; i--) {
          if (ids.includes(draft.purchaseOrderLine[i]!.orderId as bigint)) {
            draft.purchaseOrderLine.splice(i, 1);
          }
        }
      },
    });
    const taxById = new Map(draft.accountTax.map((tax) => [tax.id, tax]));
    const companyById = new Map(draft.company.map((c) => [c.id, c]));
    const currencyById = new Map(draft.currency.map((c) => [c.id, c]));

    return {
      userRole: { findMany: async () => [] },
      roleInheritance: { findMany: async () => [] },
      externalIdentifier: { findMany: async () => [] },
      accountTax: fakeDelegate(draft.accountTax, nextId),
      accountTaxGroup: fakeDelegate(draft.accountTaxGroup, nextId),
      company: fakeDelegate(draft.company, nextId),
      currency: fakeDelegate(draft.currency, nextId),
      purchaseOrderLine: {
        ...lineDelegate,
        update: async (args: { where: Row; data: Row }) => {
          seed.onLineUpdate?.(args as unknown as { where: { id: bigint } });
          return lineDelegate.update(args);
        },
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await lineDelegate.findMany(args);
          return rows.map((row) => ({
            order: draft.purchaseOrder.find((order) => order.id === row.orderId) ?? null,
            product: row.productId === null ? null : product,
            ...row,
          }));
        },
      },
      purchaseOrder: {
        ...orderDelegate,
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await orderDelegate.findMany(args);
          return rows.map((row) => {
            const companyRow = companyById.get(row.companyId as bigint) ?? company;
            const orderCurrency =
              currencyById.get((row.currencyId as bigint | null) ?? 2n) ?? company.currency;
            return {
              partner,
              company: { ...companyRow, currency: orderCurrency },
              currency: orderCurrency,
              user: null,
              purchaseOrderLines: draft.purchaseOrderLine
                .filter((line) => line.orderId === row.id)
                .sort((a, b) => Number(a.sequence ?? 10) - Number(b.sequence ?? 10))
                .map((line) => ({
                  ...line,
                  taxes: ((line.taxIds as bigint[] | undefined) ?? []).map((taxId) => ({
                    tax: taxById.get(taxId) ?? null,
                  })),
                })),
              ...row,
            };
          });
        },
      },
    };
  };

  const client = makeClient(state);
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const draft = structuredClone(state);
    const result = await work(makeClient(draft));
    state.purchaseOrder = draft.purchaseOrder;
    state.purchaseOrderLine = draft.purchaseOrderLine;
    state.accountTax = draft.accountTax;
    state.accountTaxGroup = draft.accountTaxGroup;
    state.company = draft.company;
    state.currency = draft.currency;
    return result;
  };
  return { prisma: prismaWith(client), state };
}

export const header = {
  name: 'P00099',
  date_order: '2026-04-01 09:00:00',
  partner_id: 5,
  company_id: 1,
  currency_id: 2,
};
