import { prismaWith } from './web.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

export const sessionUser = 7n;
type Row = Record<string, unknown>;
interface Seed {
  products?: ReadonlyMap<unknown, Row>;
  saleOrder?: Row[];
  saleOrderLine?: Row[];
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
export const partner = { id: 5n, name: 'Alice' };
export const product = { id: 30n, template: { name: { en_US: 'Chair' } } };
export const orderRow = (overrides: Row = {}): Row => ({
  id: 10n,
  name: 'S00010',
  state: 'draft',
  documentTaxMode: 'tax_excluded',
  dateOrder: new Date('2026-03-10T08:30:00Z'),
  commitmentDate: null,
  validityDate: null,
  createdAt: new Date('2026-03-10T08:00:00Z'),
  clientOrderRef: null,
  origin: null,
  reference: null,
  note: null,
  partnerId: 5n,
  partnerInvoiceId: 5n,
  partnerShippingId: 5n,
  companyId: 1n,
  currencyId: 2n,
  currencyRate: 1,
  pricelistId: null,
  userId: null,
  teamId: null,
  paymentTermId: null,
  fiscalPositionId: null,
  incoterm: null,
  incotermLocation: null,
  invoiceStatus: 'no',
  amountUntaxed: 0,
  amountTax: 0,
  amountTotal: 0,
  locked: false,
  requireSignature: false,
  signedBy: null,
  signedOn: null,
  ...overrides,
});

const invoiceResults = { qtyInvoiced: null, qtyToInvoice: null, invoiceStatus: null };
export const lineRow = (id: bigint, orderId: bigint | null, overrides: Row = {}): Row => ({
  id,
  orderId,
  productId: 30n,
  name: `Line ${id}`,
  productUomQty: 1,
  priceUnit: 100,
  discount: 0,
  priceSubtotal: 100,
  priceTotal: 100,
  priceTax: 0,
  sequence: 10,
  displayType: null,
  isDownpayment: null,
  qtyDelivered: null,
  ...invoiceResults,
  untaxedAmountInvoiced: null,
  untaxedAmountToInvoice: null,
  saleOrderLineInvoices: [],
  accountAnalyticLineSales: [],
  customerLead: 0,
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

/** A transactional fake PrismaService for sale.order and sale.order.line. */
export function writePrisma(seed: Seed = {}): {
  prisma: PrismaService;
  state: Required<Omit<Seed, 'onLineUpdate' | 'products'>>;
} {
  const state = {
    saleOrder: [...(seed.saleOrder ?? [])],
    saleOrderLine: [...(seed.saleOrderLine ?? [])],
    accountTax: [...(seed.accountTax ?? [])],
    accountTaxGroup: [...(seed.accountTaxGroup ?? [])],
    company: [...(seed.company ?? [{ id: 1n, name: 'My Company', currencyId: 2n }])],
    currency: [...(seed.currency ?? [currency])],
    saleOrderLineTax: [] as Row[],
  };
  const nextId = { value: 100 };
  const productFor = (id: unknown) => (id === null ? null : (seed.products?.get(id) ?? product));
  const makeClient = (draft: typeof state): Record<string, unknown> => {
    const lineDelegate = fakeDelegate(draft.saleOrderLine, nextId, {
      create: (data) => ({
        displayType: null,
        isDownpayment: null,
        qtyDelivered: null,
        ...invoiceResults,
        saleOrderLineInvoices: [],
        accountAnalyticLineSales: [],
        customerLead: 0,
        priceUnit: 0,
        productUomQty: 1,
        discount: 0,
        sequence: 10,
        ...data,
      }),
    });
    const orderDelegate = fakeDelegate(draft.saleOrder, nextId, {
      create: (data) => ({
        state: 'draft',
        documentTaxMode: 'tax_excluded',
        locked: null,
        ...data,
      }),
      deleteMany: (ids) => {
        // Prisma's onDelete: Cascade on SaleOrderLine.orderId.
        for (let i = draft.saleOrderLine.length - 1; i >= 0; i--) {
          if (ids.includes(draft.saleOrderLine[i]!.orderId as bigint)) {
            draft.saleOrderLine.splice(i, 1);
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
      saleOrderLine: {
        ...lineDelegate,
        update: async (args: { where: Row; data: Row }) => {
          seed.onLineUpdate?.(args as unknown as { where: { id: bigint } });
          return lineDelegate.update(args);
        },
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await lineDelegate.findMany(args);
          return rows.map((row) => ({
            order: draft.saleOrder.find((o) => o.id === row.orderId),
            product: productFor(row.productId),
            ...row,
          }));
        },
      },
      saleOrder: {
        ...orderDelegate,
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await orderDelegate.findMany(args);
          return rows.map((row) => {
            const companyRow = companyById.get(row.companyId as bigint) ?? company;
            const orderCurrency =
              currencyById.get((row.currencyId as bigint | null) ?? 2n) ?? company.currency;
            return {
              invoiceOverages: null,
              partner,
              partnerInvoice: partner,
              partnerShipping: partner,
              company: { ...companyRow, currency: orderCurrency },
              currency: orderCurrency,
              pricelist: null,
              user: null,
              team: null,
              paymentTerm: null,
              fiscalPosition: null,
              incotermRel: null,
              saleOrderLines: draft.saleOrderLine
                .filter((line) => line.orderId === row.id)
                .sort(
                  (a, b) =>
                    Number(a.sequence ?? 10) - Number(b.sequence ?? 10) ||
                    Number(a.id) - Number(b.id),
                )
                .map((line) => ({
                  product: productFor(line.productId),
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
    Object.assign(state, draft);
    return result;
  };
  return { prisma: prismaWith(client), state };
}

export const header = {
  name: 'S00099',
  date_order: '2026-04-01 09:00:00',
  partner_id: 5,
  partner_invoice_id: 5,
  partner_shipping_id: 5,
  company_id: 1,
};
