import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate } from './web.records';
import { projectTaskWrites } from './web.writes.project-task';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

function odooDate(date: Date | null | undefined): string | false {
  return date === null || date === undefined ? false : formatDate(date);
}

/** project.project (project_project.py), served from the ProjectProject table. */
export const projectModel: ModelDescriptor = {
  model: 'project.project',
  order: 'sequence, name, id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    label_tasks: { type: 'char', string: 'Use Tasks as' },
    description: { type: 'html', string: 'Description' },
    partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    user_id: { type: 'many2one', string: 'Project Manager', relation: 'res.users' },
    stage_id: { type: 'many2one', string: 'Stage', relation: 'project.project.stage' },
    color: { type: 'integer', string: 'Color Index' },
    privacy_visibility: {
      type: 'selection',
      string: 'Visibility',
      selection: [
        ['followers', 'Team members only'],
        ['invited_users', 'Team members and invited portal users'],
        ['employees', 'All internal users'],
        ['portal', 'All internal users and invited portal users'],
      ],
    },
    date_start: { type: 'date', string: 'Start Date' },
    date: { type: 'date', string: 'Expiration Date' },
    allow_milestones: { type: 'boolean', string: 'Milestones' },
    allow_task_dependencies: { type: 'boolean', string: 'Task Dependencies' },
    allow_recurring_tasks: { type: 'boolean', string: 'Recurring Tasks' },
    is_template: { type: 'boolean', string: 'Template' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.projectProject.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        sequence: true,
        labelTasks: true,
        description: true,
        partner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        stage: { select: { id: true, name: true } },
        color: true,
        privacyVisibility: true,
        dateStart: true,
        date: true,
        allowMilestones: true,
        allowTaskDependencies: true,
        allowRecurringTasks: true,
        isTemplate: true,
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const userName = row.user?.partner?.name ?? row.user?.login ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          active: row.active ?? true,
          sequence: row.sequence ?? 10,
          label_tasks: resolveTranslatedText(row.labelTasks) ?? 'Tasks',
          description: row.description ?? false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          user_id: row.user ? [Number(row.user.id), userName] : false,
          stage_id: row.stage
            ? [Number(row.stage.id), resolveTranslatedText(row.stage.name) ?? '']
            : false,
          color: row.color ?? 0,
          privacy_visibility: row.privacyVisibility,
          date_start: odooDate(row.dateStart),
          date: odooDate(row.date),
          allow_milestones: row.allowMilestones ?? false,
          allow_task_dependencies: row.allowTaskDependencies ?? false,
          allow_recurring_tasks: row.allowRecurringTasks ?? false,
          is_template: row.isTemplate ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};

/** project.task (project_task.py), served from the ProjectTask table. */
export const taskModel: ModelDescriptor = {
  model: 'project.task',
  order: 'priority desc, sequence, date_deadline asc, id desc',
  writes: projectTaskWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Title', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    priority: {
      type: 'selection',
      string: 'Priority',
      selection: [
        ['0', 'Low priority'],
        ['1', 'Medium priority'],
        ['2', 'High priority'],
        ['3', 'Urgent'],
      ],
    },
    description: { type: 'html', string: 'Description' },
    allocated_hours: { type: 'float', string: 'Allocated Time' },
    project_id: { type: 'many2one', string: 'Project', relation: 'project.project' },
    partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    stage_id: { type: 'many2one', string: 'Stage', relation: 'project.task.type' },
    milestone_id: { type: 'many2one', string: 'Milestone', relation: 'project.milestone' },
    parent_id: { type: 'many2one', string: 'Parent Task', relation: 'project.task' },
    user_ids: { type: 'many2many', string: 'Assignees', relation: 'res.users' },
    tag_ids: { type: 'many2many', string: 'Tags', relation: 'project.tags' },
    state: {
      type: 'selection',
      string: 'State',
      selection: [
        ['01_in_progress', 'In Progress'],
        ['02_changes_requested', 'Changes Requested'],
        ['03_approved', 'Approved'],
        ['1_done', 'Done'],
        ['1_canceled', 'Cancelled'],
        ['04_waiting_normal', 'Waiting'],
      ],
    },
    date_deadline: { type: 'datetime', string: 'Deadline' },
    date_assign: { type: 'datetime', string: 'Assigning Date', readonly: true },
    date_last_stage_update: { type: 'datetime', string: 'Last Stage Update', readonly: true },
    create_date: { type: 'datetime', string: 'Created On', readonly: true },
    write_date: { type: 'datetime', string: 'Last Updated On', readonly: true },
    color: { type: 'integer', string: 'Color Index' },
    is_template: { type: 'boolean', string: 'Template' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.projectTask.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        sequence: true,
        priority: true,
        description: true,
        project: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true } },
        milestone: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
        projectTaskStagePersonals: { select: { userId: true } },
        projectTagsProjectTasks: { select: { projectTagsId: true } },
        state: true,
        dateDeadline: true,
        dateAssign: true,
        dateLastStageUpdate: true,
        createdAt: true,
        updatedAt: true,
        color: true,
        isTemplate: true,
      },
      orderBy: [{ id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          active: row.active ?? true,
          sequence: row.sequence ?? 10,
          priority: row.priority ?? '0',
          description: row.description ?? false,
          project_id: row.project
            ? [Number(row.project.id), resolveTranslatedText(row.project.name) ?? '']
            : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          stage_id: row.stage
            ? [Number(row.stage.id), resolveTranslatedText(row.stage.name) ?? '']
            : false,
          milestone_id: row.milestone ? [Number(row.milestone.id), row.milestone.name] : false,
          parent_id: row.parent ? [Number(row.parent.id), row.parent.name] : false,
          user_ids: row.projectTaskStagePersonals.map((r: { userId: bigint }) => Number(r.userId)),
          tag_ids: row.projectTagsProjectTasks.map((r: { projectTagsId: bigint }) =>
            Number(r.projectTagsId),
          ),
          state: row.state,
          date_deadline: odooDateTime(row.dateDeadline),
          date_assign: odooDateTime(row.dateAssign),
          date_last_stage_update: odooDateTime(row.dateLastStageUpdate),
          create_date: odooDateTime(row.createdAt),
          write_date: odooDateTime(row.updatedAt),
          color: row.color ?? 0,
          is_template: row.isTemplate ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
