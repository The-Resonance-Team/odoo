// Public entry point: pure ports of the Odoo 20 website_mail_group bridge
// between mail_group and website. Implementation lives in lib/ and is private
// (packages/README.md). The HTTP route, ORM browse/sudo/access checks, token
// HMAC generation, member lookup, views/snippets, frontend JS and menus are
// not ported; docs/diff/website_mail_group.md maps every method to ported, gap
// or out of scope.

export type { GoToWebsiteAction } from './lib/group-website';
export { GROUP_PAGE_PREFIX, groupPageUrl, planGoToWebsiteAction } from './lib/group-website';

export type {
  GroupIsMemberIdentity,
  GroupIsMemberMember,
  GroupIsMemberResult,
  PlanGroupIsMemberInput,
} from './lib/is-member';
export {
  GROUP_IS_MEMBER_ROUTE,
  isGroupIsMemberTokenRejected,
  normalizeGroupId,
  planGroupIsMember,
  resolveGroupIsMemberIdentity,
  usesSudoForGroupIsMember,
} from './lib/is-member';
