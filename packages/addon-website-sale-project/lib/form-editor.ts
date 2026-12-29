// Pure port of the registry extension in
// odoo-old/addons/website_sale_project/static/src/website_builder/
// website_sale_project_form_editor.js:5-22 (pinned 67611077d3ee).
// Registry lookup/registration and { force: true } stay with the caller.

export interface RequestWithdrawalField {
  readonly name: string;
  readonly type: string;
  readonly relation?: string;
  readonly string?: string;
  readonly domain?: readonly (readonly [string, string, boolean])[];
  readonly createAction?: string;
  readonly [key: string]: unknown;
}

export interface RequestWithdrawalFormEditorInfo {
  readonly fields: readonly RequestWithdrawalField[];
  readonly [key: string]: unknown;
}

/** The field descriptor added to the request_withdrawal form editor (:13-20). */
export const REQUEST_WITHDRAWAL_PROJECT_FIELD: RequestWithdrawalField = {
  name: 'project_id',
  type: 'many2one',
  relation: 'project.project',
  string: 'Project',
  domain: [['is_template', '=', false]],
  createAction: 'project.open_view_project_all',
};

/**
 * The spread in registry.category("builder.form_editor_actions").add(...) (:9-21):
 * copy the existing action info and append the project_id field descriptor.
 */
export function addProjectFieldToRequestWithdrawalForm(
  info: RequestWithdrawalFormEditorInfo,
): RequestWithdrawalFormEditorInfo {
  return { ...info, fields: [...info.fields, REQUEST_WITHDRAWAL_PROJECT_FIELD] };
}
