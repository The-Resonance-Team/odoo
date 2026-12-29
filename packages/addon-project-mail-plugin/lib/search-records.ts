// Pure dispatch decisions of the project_mail_plugin search_records
// overrides.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   search_records :18-25
//   _search_records :27-35

export type SearchRecordsHandler = 'project' | 'task' | 'super';

/**
 * `_search_records` (:27-35): project.project and project.task are handled
 * here; every other model goes to the mail_plugin parent.
 */
export function selectSearchRecordsHandler(model: string): SearchRecordsHandler {
  if (model === 'project.project') {
    return 'project';
  }
  if (model === 'project.task') {
    return 'task';
  }
  return 'super';
}

/**
 * `search_records` (:18-25): an empty query on project.project searches all
 * projects. Python truthiness: null, '' and [] are empty; a non-empty list is
 * not.
 */
export function shouldSearchAllProjects(
  model: string,
  query: string | readonly string[] | null | undefined,
): boolean {
  if (model !== 'project.project') {
    return false;
  }
  if (query === null || query === undefined) {
    return true;
  }
  return query.length === 0;
}
