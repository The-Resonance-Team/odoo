// Pure part of the project_mail_plugin project create endpoint.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   project_create :189-192
// The create itself is storage-backed and stays in the caller.

export interface ProjectCreateResult {
  readonly id: bigint;
  readonly name: string;
}

/** The response field list of `project_create` (:191-192): id and name. */
export function formatProjectCreateResult(project: {
  readonly id: bigint;
  readonly name: string;
}): ProjectCreateResult {
  return { id: project.id, name: project.name };
}
