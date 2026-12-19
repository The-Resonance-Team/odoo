// Public entry point: pure ports of Odoo 20 website_mail behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// HTTP routes, ORM access and writes, mail sending, recaptcha verification,
// views and frontend assets are not ported; docs/diff/website-mail.md maps
// every method to ported, gap or out of scope.

export { computeFrontendTranslationModules } from './lib/ir-http';

export { computePublisherWarrantyMessage } from './lib/publisher-warranty';

export type { FollowPartnerValues, PartnerFinder } from './lib/follow';
export {
  DEFAULT_MESSAGE_IS_FOLLOWER,
  computeFollowResult,
  computeNoCreate,
  parseFollowerState,
  selectFollowPartner,
  selectPartnerFinder,
  shouldStorePartnerInSession,
  shouldSubscribe,
} from './lib/follow';

export type {
  EffectivePartner,
  FollowerInfo,
  FollowerInfoValues,
  FollowerRow,
  UserPartnerValues,
} from './lib/is-follower';
export { collectFollowerResIds, computeFollowerInfo, resolveUserPartner } from './lib/is-follower';
