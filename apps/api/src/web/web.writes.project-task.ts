import type { FieldMap } from './web.fields';
import type { ModelWrites, WriteClient } from './web.writes';
import type { RelationTargetWrites } from './web.writes.relations';

/** The Many2one id of a raw client value, or null when absent/cleared. */
function many2oneId(value: unknown): bigint | null {
  if (value === false || value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  return null;
}

interface StageRow {
  readonly id: bigint;
  readonly fold: boolean | null;
}

interface StageDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
    readonly orderBy: readonly Record<string, unknown>[];
    readonly take: number;
  }): Promise<readonly StageRow[]>;
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: { readonly fold: true };
  }): Promise<{ readonly fold: boolean | null } | null>;
}

interface ProjectDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: { readonly companyId: true };
  }): Promise<{ readonly companyId: bigint | null } | null>;
}

interface TaskStateRow {
  readonly id: bigint;
  readonly state: string;
  readonly stage: { readonly fold: boolean | null } | null;
}

interface TaskStateDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly TaskStateRow[]>;
  updateMany(args: {
    readonly where: Record<string, unknown>;
    readonly data: Record<string, unknown>;
  }): Promise<{ readonly count: number }>;
}

function delegateOf<T>(tx: WriteClient, name: string): T {
  const delegate = tx[name];
  if (delegate === undefined || delegate === null) {
    throw new Error(`Prisma delegate ${name} is missing`);
  }
  return delegate as T;
}

/**
 * Resolves create defaults derived from stored rows, never inventing an id:
 * the project's default task stage (`project_project.py:1178-1185`,
 * `order="fold, sequence, id", limit=1` over `project_task_type_rel`),
 * the project's company (`project_task.py:1228-1231`) and the state implied
 * by a folded stage (`project_task.py:83-85` CLOSED_STATES,
 * `project_task.py:1496-1501` update_date_end).
 */
export async function resolveProjectTaskDefaults(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get',
): Promise<Record<string, unknown>> {
  if (mode === 'default_get') return {};
  const stage = delegateOf<StageDelegate>(tx, 'projectTaskType');
  const projectId = many2oneId(values.project_id);
  const out: Record<string, unknown> = {};
  let stageId = many2oneId(values.stage_id);

  if (stageId === null && projectId !== null) {
    const linked = await stage.findMany({
      where: { projectTaskTypeLinks: { some: { projectId } } },
      select: { id: true, fold: true, sequence: true },
      orderBy: [{ fold: 'asc' }, { sequence: 'asc' }, { id: 'asc' }],
      take: 1,
    });
    stageId = linked[0]?.id ?? null;
    if (stageId !== null) out.stageId = stageId;
  }

  if (values.company_id === undefined && projectId !== null) {
    const project = await delegateOf<ProjectDelegate>(tx, 'projectProject').findUnique({
      where: { id: projectId },
      select: { companyId: true },
    });
    out.companyId = project?.companyId ?? null;
  }

  if (values.state === undefined && stageId !== null) {
    const chosen = await stage.findUnique({
      where: { id: stageId },
      select: { fold: true },
    });
    out.state = chosen?.fold === true ? '1_done' : '01_in_progress';
  }
  return out;
}

/**
 * Derives the closed state '1_done' when a write moves a task to a folded
 * stage and does not specify an explicit state. No recurrence, stage mail,
 * rating or timestamp side effects are produced.
 */
export async function syncProjectTaskStateFromStage(
  tx: WriteClient,
  ids: readonly bigint[],
  values?: Record<string, unknown>,
): Promise<void> {
  if (ids.length === 0 || values?.stage_id === undefined || values.state !== undefined) return;
  const task = delegateOf<TaskStateDelegate>(tx, 'projectTask');
  const rows = await task.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, state: true, stage: { select: { fold: true } } },
  });
  const doneIds = rows
    .filter(
      (row) => row.stage?.fold === true && row.state !== '1_done' && row.state !== '1_canceled',
    )
    .map((row) => row.id);
  if (doneIds.length === 0) return;
  await task.updateMany({ where: { id: { in: doneIds } }, data: { state: '1_done' } });
}

/** project.tags field metadata used by tag_ids CREATE(0) and UPDATE(1) commands. */
export const projectTagsFields: FieldMap = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Name', required: true },
  display_name: { type: 'char', string: 'Display Name' },
  color: { type: 'integer', string: 'Color' },
  task_ids: { type: 'many2many', string: 'Tasks', relation: 'project.task' },
};

/**
 * project.tags (project_tags.py): the comodel of project.task.tag_ids.
 * name is translated and required; color has Odoo's random default which is
 * intentionally not reproduced (see docs/diff/web-write.md).
 */
const projectTagsTarget: RelationTargetWrites = {
  prismaModel: 'projectTags',
  fields: projectTagsFields,
  columns: { color: 'color' },
  translatedColumns: { name: 'name' },
};

/**
 * project.task (project_task.py) writes: the stored header columns and
 * tag_ids many2many over the project_tags_project_task_rel join table
 * (Prisma `ProjectTagsProjectTask`: projectTaskId, projectTagsId).
 */
export const projectTaskWrites: ModelWrites = {
  prismaModel: 'projectTask',
  columns: {
    name: 'name',
    description: 'description',
    active: 'active',
    priority: 'priority',
    state: 'state',
    date_deadline: 'dateDeadline',
    allocated_hours: 'allocatedHours',
    color: 'color',
    sequence: 'sequence',
  },
  many2one: {
    stage_id: 'stageId',
    project_id: 'projectId',
    partner_id: 'partnerId',
    parent_id: 'parentId',
    milestone_id: 'milestoneId',
    company_id: 'companyId',
  },
  defaults: {
    active: true,
    priority: '0',
    sequence: 10,
    state: '01_in_progress',
  },
  defaultValues: resolveProjectTaskDefaults,
  afterWrite: syncProjectTaskStateFromStage,
  many2many: {
    tag_ids: {
      joinModel: 'projectTagsProjectTask',
      joinParentColumn: 'projectTaskId',
      joinRelatedColumn: 'projectTagsId',
      target: projectTagsTarget,
    },
  },
};
