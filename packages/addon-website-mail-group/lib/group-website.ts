// Pure ports of the website_mail_group model decision.
// Source: odoo-old/addons/website_mail_group/models/mail_group.py (pinned
// 67611077d3ee)
//   MailGroup.action_go_to_website :11-17
// The ir.http._slug() computation, the ORM browse/ensure_one, the
// ir.actions.act_url routing and the website page itself stay in the caller.

/** The public group page prefix used by the website route (mail_group.py:17). */
export const GROUP_PAGE_PREFIX = '/groups';

export interface GoToWebsiteAction {
  readonly type: 'ir.actions.act_url';
  readonly target: 'self';
  readonly url: string;
}

/**
 * `action_go_to_website` (mail_group.py:16): the group page URL is
 * `/groups/<slug>`, where `slug` is the value produced by
 * `self.env['ir.http']._slug(self)`. The slug computation (name
 * slugification plus record id) is ORM/ir.http logic and is not ported; the
 * caller supplies the already-slugged identifier.
 */
export function groupPageUrl(slug: string): string {
  return `${GROUP_PAGE_PREFIX}/${slug}`;
}

/**
 * `action_go_to_website` (mail_group.py:12-17): opens the group page in the
 * same window as an `ir.actions.act_url` record.
 */
export function planGoToWebsiteAction(slug: string): GoToWebsiteAction {
  return {
    type: 'ir.actions.act_url',
    target: 'self',
    url: groupPageUrl(slug),
  };
}
