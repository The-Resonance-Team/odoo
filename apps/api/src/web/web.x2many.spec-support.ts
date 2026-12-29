import { prismaWith } from './web.spec-support';

export const sessionUser = 7n;

/** One in-memory delegate over a transactional row array. */
function fakeDelegate(rows: Record<string, unknown>[], nextId: { value: number }) {
  const matches = (row: Record<string, unknown>, where: Record<string, unknown>): boolean =>
    Object.entries(where).every(([key, condition]) => {
      const value = row[key];
      if (condition !== null && typeof condition === 'object' && 'in' in condition) {
        return (condition as { in: unknown[] }).in.includes(value);
      }
      if (condition !== null && typeof condition === 'object' && 'notIn' in condition) {
        return !(condition as { notIn: unknown[] }).notIn.includes(value);
      }
      return value === condition;
    });
  return {
    async create(args: { data: Record<string, unknown> }) {
      const id = BigInt(nextId.value++);
      const row = { id, ...args.data };
      rows.push(row);
      return { id };
    },
    async createMany(args: { data: readonly Record<string, unknown>[] }) {
      for (const data of args.data) rows.push({ ...data });
      return { count: args.data.length };
    },
    async findMany(args: { where?: Record<string, unknown>; select?: Record<string, unknown> }) {
      return rows.filter((row) => matches(row, args.where ?? {}));
    },
    async updateMany(args: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      let count = 0;
      for (const row of rows) {
        if (matches(row, args.where)) {
          Object.assign(row, args.data);
          count++;
        }
      }
      return { count };
    },
    async update(args: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      const row = rows.find((item) => matches(item, args.where));
      if (row !== undefined) Object.assign(row, args.data);
      return row ?? null;
    },
    async deleteMany(args: { where: Record<string, unknown> }) {
      let count = 0;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (matches(rows[i]!, args.where)) {
          rows.splice(i, 1);
          count++;
        }
      }
      return { count };
    },
  };
}

/** A transactional fake PrismaService with no DB required. */
export function writePrisma(seed: {
  partner?: Record<string, unknown>[];
  partnerCategory?: Record<string, unknown>[];
  partnerCategoryMember?: Record<string, unknown>[];
  onCreateCategory?: () => void;
  onCreatePartner?: () => void;
}) {
  const state = {
    partner: [...(seed.partner ?? [])],
    partnerCategory: [...(seed.partnerCategory ?? [])],
    partnerCategoryMember: [...(seed.partnerCategoryMember ?? [])],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => ({
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [] },
    partner: {
      ...fakeDelegate(draft.partner, nextId),
      create: async (args: { data: Record<string, unknown> }) => {
        seed.onCreatePartner?.();
        return fakeDelegate(draft.partner, nextId).create({
          data: { parentId: null, parent: null, completeName: args.data.name ?? '', ...args.data },
        });
      },
      findMany: async (args: {
        where?: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        const rows = await fakeDelegate(draft.partner, nextId).findMany(args);
        if (args.select?.commercialPartner === undefined) return rows;
        return rows.map((row) => ({
          parent: null,
          commercialPartner: null,
          company: null,
          country: null,
          region: null,
          ...row,
          categories: draft.partnerCategoryMember
            .filter((edge) => edge.partnerId === row.id)
            .map((edge) => ({
              categoryId: edge.categoryId,
              category: { id: edge.categoryId },
            })),
          children: draft.partner
            .filter((child) => child.parentId === row.id)
            .map((child) => ({ id: child.id })),
        }));
      },
    },
    partnerCategory: {
      ...fakeDelegate(draft.partnerCategory, nextId),
      create: async (args: { data: Record<string, unknown> }) => {
        seed.onCreateCategory?.();
        return fakeDelegate(draft.partnerCategory, nextId).create(args);
      },
    },
    partnerCategoryMember: fakeDelegate(draft.partnerCategoryMember, nextId),
  });

  const client = makeClient(state);
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const draft = structuredClone(state);
    const result = await work(makeClient(draft));
    state.partner = draft.partner;
    state.partnerCategory = draft.partnerCategory;
    state.partnerCategoryMember = draft.partnerCategoryMember;
    return result;
  };
  return { prisma: prismaWith(client), state };
}

export const partnerRow = (
  id: bigint,
  categories: bigint[] = [],
  children?: bigint[],
): Record<string, unknown> => ({
  id,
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
  categories: categories.map((categoryId) => ({
    categoryId,
    category: { id: categoryId },
  })),
  ...(children === undefined ? {} : { children: children.map((childId) => ({ id: childId })) }),
});

/** A row as stored for a partner child, with its inverse parentId set. */
export const childRow = (
  id: bigint,
  parentId: bigint | null,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  id,
  name: `Child ${id}`,
  completeName: `Child ${id}`,
  type: 'contact',
  isCompany: false,
  active: true,
  parentId,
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
  color: 0,
  ...overrides,
});

export const seedCategories = () => [
  { id: 1n, name: 'VIP', color: 1, active: true, parentId: null },
  { id: 2n, name: 'Wholesale', color: 2, active: true, parentId: null },
  { id: 3n, name: ' archived ', color: 3, active: false, parentId: null },
];
