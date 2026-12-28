/**
 * Public hr_livechat entry point: pure "My Team" livechat filter decisions.
 * Implementation is private under lib/ (packages/README.md).
 * Odoo 20 bridge source: odoo-old/addons/hr_livechat (auto_install bridge,
 * no Python logic; three XML search filters). View registration and ORM domain
 * evaluation are out of scope; docs/diff/hr_livechat.md maps the port.
 */

export type { Domain, DomainLeaf, TeamPartner } from './lib/my-team';
export {
  isHrLivechatAutoInstallable,
  isPartnerInMyTeam,
  myTeamChannelDomain,
  myTeamPartnerDomain,
} from './lib/my-team';
