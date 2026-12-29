import { prismaWith } from './web.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

export const sessionUser = 7n;

type Row = Record<string, unknown>;

interface Seed {
  stockPicking?: Row[];
  stockMoveLine?: Row[];
  stockPickingType?: Row[];
  productVariant?: Row[];
  externalIdentifier?: Row[];
  /** Explicit res.groups memberships for the session user in policy tests. */
  userRoles?: bigint[];
  /** Injected failure inside the transaction, to test rollback after SQL. */
  onLineUpdate?: (args: { where: Row; data: Row }) => void;
}

export const company = { id: 1n, name: 'My Company' };
export const partner = { id: 5n, name: 'Azure Interior' };
export const user = { id: 2n, login: 'admin', partner: { name: 'Mitchell Admin' } };
export const location = { id: 10n, name: 'Stock', completeName: 'WH/Stock' };
export const locationDest = { id: 11n, name: 'Customers', completeName: 'Partners/Customers' };
export const pickingType = {
  id: 3n,
  name: { en_US: 'Delivery Orders' },
  code: 'outgoing',
  moveType: 'direct',
  companyId: 1n,
  defaultLocationSrcId: 10n,
  defaultLocationDestId: 11n,
};
export const uom = { id: 4n, name: { en_US: 'Units' } };
export const product = { id: 30n, template: { name: { en_US: 'Chair' }, uomId: 4n } };

export const pickingRow = (overrides: Row = {}): Row => ({
  id: 10n,
  name: 'WH/OUT/0001',
  origin: 'SO001',
  note: 'Deliver carefully',
  state: 'draft',
  moveType: 'direct',
  priority: '0',
  scheduledDate: new Date('2026-04-01T08:00:00Z'),
  dateDeadline: new Date('2026-04-02T08:00:00Z'),
  dateDone: null,
  isLocked: true,
  partnerId: 5n,
  companyId: 1n,
  userId: 2n,
  pickingTypeId: 3n,
  locationId: 10n,
  locationDestId: 11n,
  backorderId: null,
  ...overrides,
});

export const lineRow = (id: bigint, pickingId: bigint | null, overrides: Row = {}): Row => ({
  id,
  pickingId,
  moveId: null,
  companyId: 1n,
  productId: 30n,
  uomId: 4n,
  locationId: 10n,
  locationDestId: 11n,
  packageId: null,
  resultPackageId: null,
  lotId: null,
  ownerId: null,
  quantity: 2,
  quantityProductUom: 2,
  picked: false,
  isEntirePack: false,
  lotName: null,
  date: null,
  state: 'draft',
  ...overrides,
});

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (condition !== null && typeof condition === 'object') {
      if ('in' in condition) return (condition as { in: unknown[] }).in.includes(value);
      if ('notIn' in condition) return !(condition as { notIn: unknown[] }).notIn.includes(value);
      if ('not' in condition) return value !== (condition as { not: unknown }).not;
      if ('module' in condition && 'name' in condition) {
        const ref = value as { module: string; name: string } | undefined;
        return (
          ref?.module === (condition as { module: string }).module &&
          ref?.name === (condition as { name: string }).name
        );
      }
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
    async findMany(args: { where?: Row; select?: Row }) {
      return rows.filter((row) => matches(row, args.where ?? {}));
    },
    async findUnique(args: { where: Row }) {
      return rows.find((row) => matches(row, args.where)) ?? null;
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

/** A transactional fake PrismaService for stock.picking and stock.move.line. */
export function writePrisma(seed: Seed = {}): {
  prisma: PrismaService;
  state: Required<Omit<Seed, 'onLineUpdate' | 'userRoles'>>;
} {
  const state = {
    stockPicking: [...(seed.stockPicking ?? [])],
    stockMoveLine: [...(seed.stockMoveLine ?? [])],
    stockPickingType: [...(seed.stockPickingType ?? [pickingType])],
    productVariant: [...(seed.productVariant ?? [product])],
    externalIdentifier: [...(seed.externalIdentifier ?? [])],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => {
    const lineDelegate = fakeDelegate(draft.stockMoveLine, nextId);
    const pickingDelegate = fakeDelegate(draft.stockPicking, nextId);
    const typeById = new Map(draft.stockPickingType.map((row) => [row.id, row]));

    return {
      userRole: { findMany: async () => (seed.userRoles ?? []).map((roleId) => ({ roleId })) },
      roleInheritance: { findMany: async () => [] },
      stockPickingType: fakeDelegate(draft.stockPickingType, nextId),
      productVariant: fakeDelegate(draft.productVariant, nextId),
      externalIdentifier: fakeDelegate(draft.externalIdentifier, nextId),
      stockMoveLine: {
        ...lineDelegate,
        updateMany: async (args: { where: Row; data: Row }) => {
          seed.onLineUpdate?.(args);
          return lineDelegate.updateMany(args);
        },
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await lineDelegate.findMany(args);
          return rows.map((row) => ({
            picking: row.pickingId === null ? null : { id: row.pickingId, name: 'WH/OUT/0001' },
            move: row.moveId === null ? null : { id: row.moveId, reference: 'SM00001' },
            company: { id: row.companyId, name: 'My Company' },
            product: row.productId === null ? null : product,
            uom,
            location: row.locationId === null ? null : location,
            locationDest: row.locationDestId === null ? null : locationDest,
            package: row.packageId === null ? null : { id: row.packageId, name: 'PACK1' },
            resultPackage:
              row.resultPackageId === null ? null : { id: row.resultPackageId, name: 'PACK2' },
            lot: row.lotId === null ? null : { id: row.lotId, name: 'LOT1' },
            owner: row.ownerId === null ? null : { id: row.ownerId, name: 'Owner' },
            ...row,
          }));
        },
      },
      stockPicking: {
        ...pickingDelegate,
        deleteMany: async (args: { where: Row }) => {
          const doomed = draft.stockPicking
            .filter((row) => matches(row, args.where))
            .map((row) => row.id as bigint);
          // Prisma StockMoveLine.pickingId is onDelete: SetNull.
          for (const line of draft.stockMoveLine) {
            if (doomed.includes(line.pickingId as bigint)) line.pickingId = null;
          }
          return pickingDelegate.deleteMany(args);
        },
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await pickingDelegate.findMany(args);
          return rows.map((row) => {
            const typeRow = typeById.get(row.pickingTypeId as bigint) ?? pickingType;
            const backorderRow =
              row.backorderId === null
                ? null
                : (draft.stockPicking.find((item) => item.id === row.backorderId) ?? {
                    id: row.backorderId,
                    name: 'WH/OUT/0000',
                  });
            return {
              partner: row.partnerId === null ? null : partner,
              company: row.companyId === null ? null : company,
              user: row.userId === null ? null : user,
              pickingType: { id: typeRow.id, name: typeRow.name },
              location:
                row.locationId === null
                  ? location
                  : { ...location, id: row.locationId, completeName: 'WH/Stock' },
              locationDest:
                row.locationDestId === null
                  ? locationDest
                  : { ...locationDest, id: row.locationDestId, completeName: 'Partners/Customers' },
              backorder: backorderRow,
              moveLines: draft.stockMoveLine
                .filter((line) => line.pickingId === row.id)
                .map((line) => ({ id: line.id })),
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
    state.stockPicking = draft.stockPicking;
    state.stockMoveLine = draft.stockMoveLine;
    state.stockPickingType = draft.stockPickingType;
    state.productVariant = draft.productVariant;
    state.externalIdentifier = draft.externalIdentifier;
    return result;
  };
  return { prisma: prismaWith(client), state };
}

export const header = {
  name: 'WH/OUT/0099',
  picking_type_id: 3,
};
