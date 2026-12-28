// Public entry point: pure ports of Odoo 20 website_mass_mailing behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// routes, ORM reads/writes, session storage, recaptcha transport, website form
// framework, mail/thread side effects, views, assets and snippets are not
// ported; docs/diff/website-mass-mailing.md maps every method to ported, gap
// or out of scope.

export type {
  ExistingSubscriptionDecision,
  IsSubscriberInput,
  IsSubscriberResult,
  NewSubscriptionPlan,
  ParsedSubscriptionContact,
  PrivateListGuardInput,
  SubscriptionContactInput,
  SubscriptionType,
  Toast,
  ToastType,
} from './lib/subscription';
export {
  INVALID_MAILING_LIST,
  INVALID_SUBSCRIPTION_TYPE,
  NEWSLETTER_SUBSCRIBE_SUCCESS,
  RECAPTCHA_SUBSCRIBE_ACTION,
  computeIsSubscriber,
  decideExistingSubscription,
  isPrivateListSubscriptionBlocked,
  planNewSubscription,
  privateListBlockedToast,
  recaptchaErrorToast,
  resolveSubscriptionContact,
  resolveVisitorSubscriptionValue,
  subscribeSuccessToast,
  subscriptionFieldName,
  subscriptionNormalizedField,
  subscriptionSessionKey,
} from './lib/subscription';

export type {
  AuthenticatedMailingContactInsertPlan,
  MailingContactInsertInput,
  MailingListRef,
  WebsiteFormListIdsParse,
  WebsiteFormMailingContactGuardResult,
} from './lib/website-form';
export {
  MAILING_CONTACT_FORM_METADATA,
  MAILING_CONTACT_MODEL,
  MAILING_LISTS_NOT_FOUND_ERROR,
  WEBSITE_FORM_MAILING_CONTACT_WHITELIST,
  cannotSubscribeToPrivateListsError,
  commandSetIds,
  guardMailingContactWebsiteForm,
  isCommandSet,
  parseWebsiteFormListIds,
  planAuthenticatedMailingContactInsert,
  privateMailingLists,
  shouldReuseAuthenticatedMailingContact,
} from './lib/website-form';
