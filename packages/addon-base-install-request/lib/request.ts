// Pure port of base_install_request's module activation request wizard.
// Source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
// (:9-68, Odoo 20 @ 67611077d3ee). Recordsets, QWeb rendering, mail.mail
// creation and sending stay with the caller.

import { UNINSTALLED_MODULE_DOMAIN, type ModuleFieldDescription } from './fields';
import { isHtmlEmpty } from './html';

/** The request template of `qweb_template_xmlid` (:22). */
export const REQUEST_TEMPLATE_XMLID = 'base_install_request.mail_installation_request_template';
/** The Apps menu linked by the request mail (:30). */
export const APPS_MENU_XMLID = 'base.menu_apps';
/** The Settings group whose users receive the request (:26). */
export const SYSTEM_GROUP_XMLID = 'base.group_system';
/** The light notification layout wrapping the request mail (:43). */
export const NOTIFICATION_LIGHT_XMLID = 'mail.mail_notification_light';

/** `base.module.install.request` fields (:14-22). */
export const INSTALL_REQUEST_FIELDS: readonly ModuleFieldDescription[] = [
  {
    name: 'module_id',
    comodel: 'ir.module.module',
    string: 'Module',
    required: true,
    domain: UNINSTALLED_MODULE_DOMAIN,
    ondelete: 'cascade',
    readOnly: true,
  },
  { name: 'user_id', comodel: 'res.users', required: true },
  {
    name: 'user_ids',
    comodel: 'res.users',
    type: 'many2many',
    string: 'Send to:',
    compute: '_compute_user_ids',
  },
  { name: 'body_html', type: 'html', string: 'Body' },
  { name: 'qweb_template_xmlid', type: 'char', string: 'Template Id', required: true },
];

/** Wizard defaults (:19, :22): the acting user and the request template. */
export function installRequestDefaults(currentUserId: number): {
  readonly user_id: number;
  readonly qweb_template_xmlid: string;
} {
  return { user_id: currentUserId, qweb_template_xmlid: REQUEST_TEMPLATE_XMLID };
}

/** An Odoo (6, 0, ids) set command. */
export type SetCommand = readonly [6, 0, readonly number[]];

/**
 * `_compute_user_ids` (:24-27): the recipients are every user of the Settings
 * group. The group's implied users (`all_user_ids`) are resolved by the
 * caller.
 */
export function computeRequestRecipientIds(systemGroupUserIds: readonly number[]): SetCommand {
  return [6, 0, [...systemGroupUserIds]];
}

/** The record projections the request template reads. */
export interface RequestModuleRef {
  readonly id: number;
  readonly shortdesc: string;
}
export interface RequestPartnerRef {
  readonly name: string;
}

export interface RequestTemplateInput {
  readonly bodyHtml: string | null;
  readonly menuId: number;
  readonly module: RequestModuleRef;
  readonly partner: RequestPartnerRef;
  /** The wizard record, passed through for the template. */
  readonly request: unknown;
}

/** The values `action_send_request` renders the request template with (:32-41). */
export interface RequestTemplateContext {
  readonly body_html: string | null;
  readonly menu_id: number;
  readonly module_id: RequestModuleRef;
  readonly partner: RequestPartnerRef;
  readonly request: unknown;
  readonly show_body: boolean;
}

/**
 * The request template values (:32-41). `show_body` is
 * `not is_html_empty(body_html)`; `user_id` in the template is the QWeb
 * environment's current user, not a value the addon passes.
 */
export function buildRequestTemplateContext(input: RequestTemplateInput): RequestTemplateContext {
  return {
    body_html: input.bodyHtml,
    menu_id: input.menuId,
    module_id: input.module,
    partner: input.partner,
    request: input.request,
    show_body: !isHtmlEmpty(input.bodyHtml),
  };
}
