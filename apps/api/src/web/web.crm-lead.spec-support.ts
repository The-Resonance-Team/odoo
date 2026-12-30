import { prismaWith } from './web.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

export const sessionUser = 7n;

type Row = Record<string, unknown>;

interface Seed {
  crmLead?: Row[];
  crmStage?: Row[];
  crmStageCrmTeam?: Row[];
  crmTag?: Row[];
  crmLeadTag?: Row[];
  user?: Row[];
  userRole?: Row[];
  roleInheritance?: Row[];
  externalIdentifier?: Row[];
  /** Injected failure inside the transaction to test rollback. */
  onTagLink?: (args: { data: readonly Row[] }) => void;
}

export const stageRow = (id: bigint, overrides: Row = {}): Row => ({
  id,
  name: { en_US: `Stage ${id}` },
  fold: false,
  isWon: false,
  sequence: Number(id),
  ...overrides,
});

export const leadRow = (overrides: Row = {}): Row => ({
  id: 10n,
  name: 'Big Deal',
  active: true,
  type: 'opportunity',
  priority: '2',
  stageId: 1n,
  userId: 7n,
  teamId: null,
  partnerId: 5n,
  companyId: 1n,
  contactName: 'Bob',
  partnerName: 'Acme Corp',
  emailFrom: 'bob@acme.test',
  phone: '+123456789',
  city: 'Metropolis',
  stateId: 8n,
  countryId: 9n,
  expectedRevenue: 1500.5,
  probability: 30,
  automatedProbability: 30,
  dateDeadline: new Date('2026-04-01T00:00:00Z'),
  dateOpen: new Date('2026-03-10T09:00:00Z'),
  dateClosed: null,
  dateLastStageUpdate: new Date('2026-03-10T09:00:00Z'),
  createdAt: new Date('2026-03-01T08:00:00Z'),
  updatedAt: new Date('2026-03-11T08:00:00Z'),
  description: '<p>Important</p>',
  lostReasonId: null,
  color: 1,
  campaignId: 12n,
  mediumId: 13n,
  sourceId: 14n,
  wonStatus: 'pending',
  ...overrides,
});

const baseExternalIdentifiers = (): Row[] => [
  { module: 'base', name: 'group_user', recordId: 1n },
  { module: 'base', name: 'group_erp_manager', recordId: 2n },
  { module: 'base', name: 'group_system', recordId: 3n },
  { module: 'base', name: 'group_public', recordId: 4n },
  { module: 'base', name: 'group_allow_export', recordId: 6n },
  { module: 'crm', name: 'group_use_lead', modelName: 'res.groups', recordId: 5n },
];

const defaultStages = (): Row[] => [
  stageRow(1n, { name: { en_US: 'New' }, sequence: 1, fold: false, isWon: false }),
  stageRow(2n, { name: { en_US: 'Won' }, sequence: 2, fold: false, isWon: true }),
  stageRow(3n, { name: { en_US: 'Archived Stage' }, sequence: 0, fold: true, isWon: false }),
];

const defaultTags = (): Row[] => [
  { id: 10n, name: { en_US: 'VIP' }, color: 1 },
  { id: 11n, name: { en_US: 'New Lead' }, color: 2 },
  { id: 12n, name: { en_US: 'Partner' }, color: 3 },
];

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'module_name' && condition !== null && typeof condition === 'object') {
      return row.module === (condition as Row).module && row.name === (condition as Row).name;
    }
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
    async createMany(args: { data: readonly Row[] }) {
      for (const data of args.data) rows.push({ ...data });
      return { count: args.data.length };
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
    async update(args: { where: Row; data: Row }) {
      const row = rows.find((item) => matches(item, args.where));
      if (row !== undefined) Object.assign(row, args.data);
      return row ?? null;
    },
    async deleteMany(args: { where: Row }) {
      let count = 0;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (matches(rows[i]!, args.where)) {
          rows.splice(i, 1);
          count++;
        }
      }
      return { count: count };
    },
  };
}

/** A transactional fake PrismaService for crm.lead, crm.stage and crm.tag. */
export function writeCrmLeadPrisma(seed: Seed = {}): {
  prisma: PrismaService;
  state: Required<Omit<Seed, 'onTagLink'>>;
} {
  const state = {
    crmLead: [...(seed.crmLead ?? [])],
    crmStage: [...(seed.crmStage ?? defaultStages())],
    crmStageCrmTeam: [...(seed.crmStageCrmTeam ?? [])],
    crmTag: [...(seed.crmTag ?? defaultTags())],
    crmLeadTag: [...(seed.crmLeadTag ?? [])],
    user: [
      ...(seed.user ?? [{ id: sessionUser, login: 'sales', partner: { name: 'Sales User' } }]),
    ],
    userRole: [...(seed.userRole ?? [])],
    roleInheritance: [...(seed.roleInheritance ?? [])],
    externalIdentifier: [...(seed.externalIdentifier ?? baseExternalIdentifiers())],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => {
    const crmLeadDelegate = fakeDelegate(draft.crmLead, nextId);
    const crmLeadTagDelegate = fakeDelegate(draft.crmLeadTag, nextId);
    const stageById = new Map(draft.crmStage.map((row) => [row.id, row]));

    return {
      userRole: {
        findMany: async (args: { where?: Row; select?: Row }) =>
          draft.userRole.filter((row) => matches(row, args.where ?? {})),
      },
      roleInheritance: {
        findMany: async (args: { where?: Row; select?: Row }) =>
          draft.roleInheritance.filter((row) => matches(row, args.where ?? {})),
      },
      externalIdentifier: {
        findMany: async (args: { where?: Row; select?: Row }) =>
          draft.externalIdentifier.filter((row) => matches(row, args.where ?? {})),
        findUnique: async (args: { where: Row }) =>
          draft.externalIdentifier.find((row) => matches(row, args.where)) ?? null,
      },
      user: fakeDelegate(draft.user, nextId),
      crmStage: fakeDelegate(draft.crmStage, nextId),
      crmStageCrmTeam: fakeDelegate(draft.crmStageCrmTeam, nextId),
      crmTag: fakeDelegate(draft.crmTag, nextId),
      crmLeadTag: {
        ...crmLeadTagDelegate,
        createMany: async (args: { data: readonly Row[] }) => {
          seed.onTagLink?.(args);
          return crmLeadTagDelegate.createMany(args);
        },
      },
      crmLead: {
        ...crmLeadDelegate,
        deleteMany: async (args: { where: Row }) => {
          const doomed = draft.crmLead
            .filter((row) => matches(row, args.where))
            .map((row) => row.id as bigint);
          // Prisma CrmLeadTag.lead has onDelete: Cascade.
          for (let i = draft.crmLeadTag.length - 1; i >= 0; i--) {
            if (doomed.includes(draft.crmLeadTag[i]!.leadId as bigint)) {
              draft.crmLeadTag.splice(i, 1);
            }
          }
          return crmLeadDelegate.deleteMany(args);
        },
        findMany: async (args: { where?: Row; select?: Row }) => {
          const rows = await crmLeadDelegate.findMany(args);
          return rows.map((row) => {
            const stage = row.stageId === null ? null : (stageById.get(row.stageId) ?? null);
            const tagLinks = draft.crmLeadTag
              .filter((link) => link.leadId === row.id)
              .map((link) => ({ tagId: link.tagId }));
            const named = (id: unknown, name: unknown) =>
              id === null || id === undefined ? null : { id, name };
            return {
              stage,
              user:
                row.userId === null || row.userId === undefined
                  ? null
                  : { id: row.userId, login: 'sales', partner: { name: 'Sales User' } },
              team: named(row.teamId, { en_US: 'Sales Team' }),
              partner: named(row.partnerId, 'Acme'),
              company: named(row.companyId, 'My Company'),
              state: named(row.stateId, 'California'),
              country: named(row.countryId, { en_US: 'United States' }),
              lostReason: named(row.lostReasonId, { en_US: 'Too expensive' }),
              campaign: named(row.campaignId, 'Spring'),
              medium: named(row.mediumId, 'Email'),
              source: named(row.sourceId, 'Web'),
              crmLeadTags: tagLinks,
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
    // Copy committed rows back in place so the outer client's delegates see them.
    for (const key of Object.keys(state) as (keyof typeof state)[]) {
      const target = state[key] as Row[];
      target.splice(0, target.length, ...(draft[key] as Row[]));
    }
    return result;
  };
  return { prisma: prismaWith(client), state };
}
