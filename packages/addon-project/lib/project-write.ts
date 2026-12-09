// Pure parts of Odoo 20 project.project write and task-mapping helpers.
// Source: odoo-old/addons/project/models/project_project.py
//   write                    :721-825 (date normalization :764-777)
//   _map_tasks_default_values :531-538
// The ORM write itself, the partner collaborator creation and the mail
// notifications stay in the caller.

export interface ProjectDateValues {
  readonly dateStart: string | null;
  readonly date: string | null;
}

export type ProjectWriteValues = Readonly<Record<string, string | null | undefined | false>>;

/**
 * `write` date handling (project_project.py:764-777): an explicit empty start
 * or end date clears both; otherwise an update of one date is dropped when the
 * other date is not set on every project yet (the pair is only written
 * together once both exist). Keys are the Odoo field names `date_start` and
 * `date`.
 */
export function normalizeProjectDateWrites(
  vals: ProjectWriteValues,
  projects: readonly ProjectDateValues[],
): Record<string, string | null | undefined | false> {
  const result: Record<string, string | null | undefined | false> = { ...vals };
  const hasDateStart = Object.hasOwn(vals, 'date_start');
  const hasDate = Object.hasOwn(vals, 'date');
  const dateStart = hasDateStart ? vals.date_start : true;
  const dateEnd = hasDate ? vals.date : true;
  if (!dateStart || !dateEnd) {
    result.date_start = false;
    result.date = false;
    return result;
  }
  const noCurrentDateBegin = !projects.every((project) => project.dateStart);
  const noCurrentDateEnd = !projects.every((project) => project.date);
  if (hasDateStart && noCurrentDateEnd && !hasDate) {
    delete result.date_start;
  } else if (hasDate && noCurrentDateBegin && !hasDateStart) {
    delete result.date;
  }
  return result;
}

export interface TaskProjectValues {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

export interface TaskDefaultValues {
  readonly state: '01_in_progress';
  readonly company_id: bigint | null;
  readonly project_id: bigint;
}

/**
 * `_map_tasks_default_values` (project_project.py:531-538): the defaults of a
 * task copied with its project.
 */
export function mapTasksDefaultValues(project: TaskProjectValues): TaskDefaultValues {
  return {
    state: '01_in_progress',
    company_id: project.companyId,
    project_id: project.id,
  };
}
