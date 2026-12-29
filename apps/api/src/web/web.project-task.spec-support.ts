import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

export const sessionUser = 7n;

/** Stored stages, projects, tasks and tags shared by the project.task specs. */
export const projectTaskSeed = (): ProjectTaskSeed => ({
  projectTask: [
    taskRow(1n, { name: 'First' }),
    taskRow(2n, { name: 'Second', state: '03_approved' }),
  ],
  projectTags: [tagRow(1n, 'Bug'), tagRow(2n, 'Feature'), tagRow(3n, 'Urgent')],
  projectTagsProjectTask: [
    { projectTaskId: 1n, projectTagsId: 1n },
    { projectTaskId: 2n, projectTagsId: 1n },
    { projectTaskId: 2n, projectTagsId: 2n },
  ],
  projectTaskType: [
    { id: 10n, fold: false, sequence: 1, projectTaskTypeLinks: [{ projectId: 4n }] },
    { id: 20n, fold: true, sequence: 2, projectTaskTypeLinks: [{ projectId: 4n }] },
    { id: 30n, fold: false, sequence: 1, projectTaskTypeLinks: [{ projectId: 5n }] },
  ],
  projectProject: [
    { id: 4n, name: 'App', companyId: 9n },
    { id: 5n, name: 'Private', companyId: null },
  ],
});

/** One project.task call_kw through the generic dispatcher. */
export const callProjectTask = (
  prisma: ReturnType<typeof projectTaskPrisma>['prisma'],
  method: string,
  args: unknown[],
  kwargs: Record<string, unknown> = {},
  user: bigint | undefined = sessionUser,
) => callModel(prisma, { model: 'project.task', method, args, kwargs }, user);

/** Matches the simple `where` clauses used by the fake delegates. */
function matches(row: Record<string, unknown>, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key];
    if (condition !== null && typeof condition === 'object' && 'in' in condition) {
      return (condition as { in: unknown[] }).in.includes(value);
    }
    if (condition !== null && typeof condition === 'object' && 'some' in condition) {
      const links = row[key];
      if (!Array.isArray(links)) return false;
      const some = (condition as { some: Record<string, unknown> }).some;
      return links.some((link) => matches(link as Record<string, unknown>, some));
    }
    return value === condition;
  });
}

/** One in-memory delegate over a transactional row array. */
function fakeDelegate(rows: Record<string, unknown>[], nextId: { value: number }) {
  return {
    async create(args: { data: Record<string, unknown> }) {
      const id = BigInt(nextId.value++);
      const row = { ...args.data, id };
      rows.push(row);
      return { id };
    },
    async createMany(args: { data: readonly Record<string, unknown>[] }) {
      for (const data of args.data) rows.push({ ...data });
      return { count: args.data.length };
    },
    async findMany(args: {
      where?: Record<string, unknown>;
      select?: Record<string, unknown>;
      orderBy?: readonly Record<string, unknown>[];
      take?: number;
    }) {
      let found = rows.filter((row) => matches(row, args.where ?? {}));
      for (const order of [...(args.orderBy ?? [])].reverse()) {
        const [key, direction] = Object.entries(order)[0]!;
        found = [...found].sort((a, b) => {
          const av = a[key];
          const bv = b[key];
          const cmp = av === bv ? 0 : (av as number | boolean) < (bv as number | boolean) ? -1 : 1;
          return direction === 'desc' ? -cmp : cmp;
        });
      }
      if (args.take !== undefined) found = found.slice(0, args.take);
      return found;
    },
    async findUnique(args: { where: Record<string, unknown> }) {
      return rows.find((row) => matches(row, args.where)) ?? null;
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

export interface ProjectTaskSeed {
  projectTask?: Record<string, unknown>[];
  projectTags?: Record<string, unknown>[];
  projectTagsProjectTask?: Record<string, unknown>[];
  projectTaskType?: Record<string, unknown>[];
  projectProject?: Record<string, unknown>[];
  onCreateTag?: () => void;
  onDeleteTag?: () => void;
  onUpdateTask?: (data: Record<string, unknown>) => void;
  externalIdentifier?: Record<string, unknown>[];
  userRole?: Record<string, unknown>[];
}

/**
 * A transactional fake PrismaService for project.task writes and reads.
 * A thrown error discards the transaction draft (rollback), so validation and
 * relation-command failures leave no partial header or tag rows behind.
 */
export function projectTaskPrisma(seed: ProjectTaskSeed = {}) {
  const state = {
    projectTask: [...(seed.projectTask ?? [])],
    projectTags: [...(seed.projectTags ?? [])],
    projectTagsProjectTask: [...(seed.projectTagsProjectTask ?? [])],
    projectTaskType: [...(seed.projectTaskType ?? [])],
    projectProject: [...(seed.projectProject ?? [])],
  };
  const nextId = { value: 100 };

  const makeClient = (draft: typeof state): Record<string, unknown> => ({
    userRole: { findMany: async () => [...(seed.userRole ?? [])] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [...(seed.externalIdentifier ?? [])] },
    projectTask: {
      ...fakeDelegate(draft.projectTask, nextId),
      findMany: async (args: {
        where?: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        const rows = await fakeDelegate(draft.projectTask, nextId).findMany(args);
        if (args.select?.projectTagsProjectTasks === undefined) {
          if (args.select?.stage !== undefined) {
            return rows.map((row) => {
              const stage = draft.projectTaskType.find((s) => s.id === row.stageId) ?? null;
              return { ...row, stage: stage === null ? null : { fold: stage.fold } };
            });
          }
          return rows;
        }
        return rows.map((row) => {
          const stage = draft.projectTaskType.find((s) => s.id === row.stageId) ?? null;
          const project = draft.projectProject.find((p) => p.id === row.projectId) ?? null;
          return {
            ...row,
            stage: stage === null ? null : { id: stage.id, name: stage.name },
            project: project === null ? null : { id: project.id, name: project.name },
            partner: null,
            company: null,
            milestone: null,
            parent: null,
            projectTaskStagePersonals: [],
            projectTagsProjectTasks: draft.projectTagsProjectTask
              .filter((edge) => edge.projectTaskId === row.id)
              .map((edge) => ({ projectTagsId: edge.projectTagsId })),
          };
        });
      },
      updateMany: async (args: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        seed.onUpdateTask?.(args.data);
        return fakeDelegate(draft.projectTask, nextId).updateMany(args);
      },
    },
    projectTags: {
      ...fakeDelegate(draft.projectTags, nextId),
      create: async (args: { data: Record<string, unknown> }) => {
        seed.onCreateTag?.();
        return fakeDelegate(draft.projectTags, nextId).create(args);
      },
      deleteMany: async (args: { where: Record<string, unknown> }) => {
        seed.onDeleteTag?.();
        const deleted = await fakeDelegate(draft.projectTags, nextId).deleteMany(args);
        // ProjectTagsProjectTask.projectTagsId has onDelete: Cascade.
        for (let i = draft.projectTagsProjectTask.length - 1; i >= 0; i--) {
          if (
            !draft.projectTags.some(
              (tag) => tag.id === draft.projectTagsProjectTask[i]!.projectTagsId,
            )
          ) {
            draft.projectTagsProjectTask.splice(i, 1);
          }
        }
        return deleted;
      },
    },
    projectTagsProjectTask: fakeDelegate(draft.projectTagsProjectTask, nextId),
    projectTaskType: fakeDelegate(draft.projectTaskType, nextId),
    projectProject: fakeDelegate(draft.projectProject, nextId),
  });

  const client = makeClient(state);
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const draft = structuredClone(state);
    const result = await work(makeClient(draft));
    Object.assign(state, draft);
    return result;
  };
  return { prisma: prismaWith(client), state };
}

/** One project.task row as the read surface loads it. */
export const taskRow = (
  id: bigint,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  id,
  name: `Task ${id}`,
  active: true,
  sequence: 10,
  priority: '0',
  description: null,
  state: '01_in_progress',
  stageId: null,
  projectId: null,
  partnerId: null,
  companyId: null,
  parentId: null,
  milestoneId: null,
  dateDeadline: null,
  dateAssign: null,
  dateLastStageUpdate: null,
  createdAt: null,
  updatedAt: null,
  color: 0,
  isTemplate: false,
  ...overrides,
});

export const tagRow = (id: bigint, name = 'Tag', overrides: Record<string, unknown> = {}) => ({
  id,
  name: { en_US: name },
  color: null,
  ...overrides,
});
