// Pure ports of the mail_plugin whitelist extensions.
// Source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _mail_models_access_whitelist :129-135
//   _translation_modules_whitelist :137-141
// The has_access checks and the webclient translation read stay in the caller.

export interface MailModelAccess {
  /** `request.env['project.project'].has_access(access)`. */
  readonly project: boolean;
  /** `request.env['project.task'].has_access(access)`. */
  readonly task: boolean;
}

/**
 * `_mail_models_access_whitelist` (:129-135): the parent list plus the project
 * models the user may access, project.project first. Odoo mutates the parent
 * list; the port returns a new list.
 */
export function extendMailModelsWhitelist(
  base: readonly string[],
  access: MailModelAccess,
): string[] {
  const whitelist = [...base];
  if (access.project) {
    whitelist.push('project.project');
  }
  if (access.task) {
    whitelist.push('project.task');
  }
  return whitelist;
}

/**
 * `_translation_modules_whitelist` (:137-141): the addon's module is
 * translated only when the user may create tasks.
 */
export function extendTranslationModulesWhitelist(
  base: readonly string[],
  canCreateTask: boolean,
): string[] {
  return canCreateTask ? [...base, 'project_mail_plugin'] : [...base];
}
