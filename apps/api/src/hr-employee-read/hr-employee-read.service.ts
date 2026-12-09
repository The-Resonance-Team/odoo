import { Injectable } from '@nestjs/common';
import {
  computeDepartmentCompleteName,
  computeDepartmentDisplayName,
  computeEmployeeDisplayName,
  computeJobTitle,
  computeVersionCompanyId,
  computeVersionDates,
  computeVersionPeriodState,
  getContractWage,
} from '@odoo/addon-hr';
import { PrismaService } from '@odoo/pkg-db';

import { assertId, ReadInputError } from '../common/read-input';
import { resolveTranslatedText } from '../common/translated-text';

import type { CalendarDate } from '@odoo/addon-hr';
import type {
  HrDepartmentRead,
  HrEmployeeReadInput,
  HrEmployeeReadResult,
  HrEmployeeVersionRead,
  HrJobRead,
} from './hr-employee-read.types';

const EMPLOYEE_SELECT = {
  id: true,
  name: true,
  active: true,
  companyId: true,
  workEmail: true,
  workPhone: true,
  company: { select: { id: true, name: true } },
} as const;

const VERSION_SELECT = {
  id: true,
  dateVersion: true,
  contractDateStart: true,
  contractDateEnd: true,
  departmentId: true,
  jobId: true,
  jobTitle: true,
  isCustomJobTitle: true,
  wage: true,
  companyId: true,
} as const;

/** A Prisma DECIMAL: exact text is read through toString. */
interface DecimalLike {
  toString(): string;
}

interface VersionRow {
  readonly id: bigint;
  readonly dateVersion: Date;
  readonly contractDateStart: Date | null;
  readonly contractDateEnd: Date | null;
  readonly departmentId: bigint | null;
  readonly jobId: bigint | null;
  readonly jobTitle: string | null;
  readonly isCustomJobTitle: boolean | null;
  readonly wage: DecimalLike | null;
  readonly companyId: bigint | null;
}

interface DepartmentNode {
  readonly id: bigint;
  readonly name: unknown;
  readonly parentId: bigint | null;
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A stored @db.Date column is a UTC-midnight Date; its ISO prefix is the
 * calendar day Odoo stores.
 */
function calendarDate(value: Date): CalendarDate {
  return value.toISOString().slice(0, 10);
}

function utcToday(): CalendarDate {
  return new Date().toISOString().slice(0, 10);
}

/** Fail before any query on a malformed date, like the id check. */
function assertCalendarDate(value: unknown, label: string): CalendarDate {
  const parsed =
    typeof value === 'string' && CALENDAR_DATE.test(value) ? new Date(value + 'T00:00:00Z') : null;
  if (
    parsed === null ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new ReadInputError(label + ' must be a calendar date (YYYY-MM-DD), got ' + String(value));
  }
  return value as CalendarDate;
}

/**
 * Read-only HR employee aggregate (hr.employee, its company, and the
 * department, job and latest hr.version it inherits through _inherits)
 * through Prisma, normalized with the pure addon-hr ports. No write, no route
 * and no authorization of its own: the caller must be trusted internal code.
 *
 * Company record rules, access groups, the public employee model and the
 * per-user timezone are not modelled.
 */
@Injectable()
export class HrEmployeeReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getEmployee(input: HrEmployeeReadInput): Promise<HrEmployeeReadResult | null> {
    const id = assertId(input.id, 'id');
    const language = input.language ?? 'en_US';
    const today = assertCalendarDate(input.today ?? utcToday(), 'today');
    const employee = await this.prisma.client.hrEmployee.findUnique({
      where: { id },
      select: EMPLOYEE_SELECT,
    });
    if (employee === null) return null;
    const versions = await this.prisma.client.hrVersion.findMany({
      // Odoo's active_test default: archived versions are skipped.
      where: { employeeId: id, active: true },
      select: VERSION_SELECT,
      orderBy: [{ dateVersion: 'desc' }, { id: 'desc' }],
    });
    const latest = versions[0] ?? null;
    const [department, job] = await Promise.all([
      latest?.departmentId == null
        ? Promise.resolve(null)
        : this.readDepartment(latest.departmentId, language),
      latest?.jobId == null ? Promise.resolve(null) : this.readJob(latest.jobId, language),
    ]);
    return {
      id: employee.id,
      name: employee.name,
      // Odoo's active default is true; the rewrite stores a default as NULL.
      active: employee.active ?? true,
      displayName: computeEmployeeDisplayName({ hasReadAccess: true, name: employee.name }),
      workEmail: employee.workEmail,
      workPhone: employee.workPhone,
      company: { id: employee.company.id, name: employee.company.name },
      department,
      job,
      latestVersion:
        latest === null
          ? null
          : this.toVersion(latest, versions, employee.companyId, job?.name ?? null, today),
    };
  }

  private toVersion(
    row: VersionRow,
    versions: readonly VersionRow[],
    employeeCompanyId: bigint,
    jobName: string | null,
    today: CalendarDate,
  ): HrEmployeeVersionRead {
    const dateVersion = calendarDate(row.dateVersion);
    const contractDateStart =
      row.contractDateStart === null ? null : calendarDate(row.contractDateStart);
    const contractDateEnd = row.contractDateEnd === null ? null : calendarDate(row.contractDateEnd);
    const { dateStart, dateEnd } = computeVersionDates({
      dateVersion,
      contractDateStart,
      contractDateEnd,
      employeeVersionDates: versions.map((version) => calendarDate(version.dateVersion)),
    });
    const period = computeVersionPeriodState({ dateStart, dateEnd, today });
    const storedWage = row.wage === null ? null : row.wage.toString();
    return {
      id: row.id,
      dateVersion,
      contractDateStart,
      contractDateEnd,
      departmentId: row.departmentId,
      jobId: row.jobId,
      jobName,
      storedJobTitle: row.jobTitle,
      // A persisted version is its own origin: only the not-custom branch applies.
      jobTitle: computeJobTitle({
        jobId: row.jobId,
        originJobId: row.jobId,
        jobName,
        isCustomJobTitle: row.isCustomJobTitle ?? false,
        jobTitle: row.jobTitle,
      }),
      isCustomJobTitle: row.isCustomJobTitle ?? false,
      companyId: computeVersionCompanyId({
        employeeCompanyId,
        currentCompanyId: row.companyId,
      }),
      storedCompanyId: row.companyId,
      storedWage,
      contractWage: getContractWage({
        wage: storedWage === null ? null : Number(storedWage),
      }),
      dateStart,
      dateEnd,
      isCurrent: period.isCurrent,
      isPast: period.isPast,
      isFuture: period.isFuture,
    };
  }

  private async readJob(id: bigint, language: string): Promise<HrJobRead | null> {
    const row = await this.prisma.client.hrJob.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (row === null) return null;
    return { id: row.id, name: resolveTranslatedText(row.name, language) };
  }

  private async readDepartment(id: bigint, language: string): Promise<HrDepartmentRead | null> {
    const chain = await this.loadDepartmentChain(id);
    const node = chain.get(id);
    if (node === undefined) return null;
    const name = resolveTranslatedText(node.name, language);
    const completeName = this.computeDepartmentCompleteName(
      id,
      chain,
      language,
      new Map(),
      new Set(),
    );
    return {
      id,
      parentId: node.parentId,
      name,
      completeName,
      displayName: computeDepartmentDisplayName({ name: name ?? '', completeName }),
    };
  }

  /**
   * Parents needed by _compute_complete_name, loaded level by level and keyed
   * by id. A requested set terminates on a stored cycle.
   */
  private async loadDepartmentChain(id: bigint): Promise<ReadonlyMap<bigint, DepartmentNode>> {
    const chain = new Map<bigint, DepartmentNode>();
    const requested = new Set<bigint>();
    await this.extendDepartmentChain(chain, requested, [id]);
    return chain;
  }

  /** One level per call: load every still-missing parent, then recurse. */
  private async extendDepartmentChain(
    chain: Map<bigint, DepartmentNode>,
    requested: Set<bigint>,
    ids: readonly bigint[],
  ): Promise<void> {
    const pending = ids.filter((candidate) => !requested.has(candidate));
    if (pending.length === 0) return;
    for (const candidate of pending) requested.add(candidate);
    const rows = await this.prisma.client.hrDepartment.findMany({
      where: { id: { in: pending } },
      select: { id: true, name: true, parentId: true },
    });
    for (const row of rows) chain.set(row.id, row);
    await this.extendDepartmentChain(
      chain,
      requested,
      rows.flatMap((row) => (row.parentId === null ? [] : [row.parentId])),
    );
  }

  /** _compute_complete_name up the parent chain; a stored cycle breaks at the revisit. */
  private computeDepartmentCompleteName(
    id: bigint,
    chain: ReadonlyMap<bigint, DepartmentNode>,
    language: string,
    memo: Map<bigint, string>,
    visiting: Set<bigint>,
  ): string {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const node = chain.get(id);
    if (node === undefined) return '';
    if (visiting.has(id)) return '';
    visiting.add(id);
    const parentCompleteName =
      node.parentId === null
        ? undefined
        : this.computeDepartmentCompleteName(node.parentId, chain, language, memo, visiting);
    visiting.delete(id);
    const completeName = computeDepartmentCompleteName({
      name: resolveTranslatedText(node.name, language) ?? '',
      parentId: node.parentId,
      ...(parentCompleteName === undefined ? {} : { parentCompleteName }),
    });
    memo.set(id, completeName);
    return completeName;
  }
}
