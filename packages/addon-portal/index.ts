/**
 * Public entry point of the Odoo 20 `portal` addon port: pure, DB-free
 * behavior of the portal mixin, thread tokens, addresses, the portal wizards,
 * mail formatting, frontend helpers and the pager. Implementation lives in
 * `lib/` and is private (packages/README.md); docs/diff/portal.md maps every
 * Odoo method to ported, gap or out of scope.
 */

export type {
  AccessAction,
  AccessActionInput,
  AccessTokenDomainLeaf,
  AccessTokenPlan,
  AccessUrlAction,
  PortalUrlInput,
  ShareUrlInput,
  ShareUrlPlan,
  SuperAccessAction,
} from './lib/portal-access';
export {
  DEFAULT_ACCESS_URL,
  DEFAULT_ACCESS_WARNING,
  buildShareActionContext,
  buildShareUrl,
  getAccessAction,
  getPortalUrl,
  planAccessToken,
  searchAccessToken,
} from './lib/portal-access';

export type {
  NotifyRecipientsGroupsInput,
  PortalCustomerGroupInput,
  PortalPartner,
  PortalPartnerInput,
  RecipientGroup,
  SignTokenInput,
  ThreadAccess,
  ThreadAccessInput,
  ThreadHashPidInput,
} from './lib/thread-token';
export {
  buildNotifyRecipientsGroups,
  buildPortalCustomerGroup,
  constantEquals,
  enablePortalRecipientGroup,
  getAllowedAccessParams,
  getPortalPartner,
  getThreadWithAccess,
  pythonTupleRepr,
  signToken,
  validateThreadWithHashPid,
  validateThreadWithToken,
} from './lib/thread-token';

export type { Domain, DomainLeaf } from './lib/domain';

export type { CountryAddressInput, ZipApplicability } from './lib/address-country';
export {
  enforceCityChoice,
  getAddressFields,
  getAddressFormatFieldsMapping,
  getCitiesDomain,
  getCitiesFieldsToFetch,
  getPartnerCityField,
  getVatLabel,
  isZipBeforeCity,
} from './lib/address-country';

export type {
  CanBeEditedInput,
  CheckAddressInput,
  MainContactInput,
  RequiredAddressFieldsInput,
} from './lib/address-partner';
export {
  canBeEditedByCurrentCustomer,
  canEditCountry,
  checkBillingAddress,
  checkDeliveryAddress,
  getCurrentPartner,
  getDeliveryAddressDomain,
  getFrontendWritableFields,
  getMandatoryAddressFields,
  getMandatoryBillingAddressFields,
  getMandatoryDeliveryAddressFields,
  getRequiredAddressFields,
  hasConfirmedDocuments,
  isMainContact,
  needsAddress,
  valuesComplete,
} from './lib/address-partner';

export type {
  CreatePortalWizardUserCommand,
  EmailState,
  EmailStateInput,
  PartnerContacts,
  PartnerEmailPlan,
  WizardCheck,
  WizardUserGroups,
  WizardUserGroupsInput,
} from './lib/portal-wizard';
export {
  actionOpenModal,
  assertUserEmailUniqueness,
  computeEmailState,
  computeGroupDetails,
  computeUserId,
  computeUserIdsCommands,
  defaultPartnerIds,
  getSimilarUsersDomain,
  getSimilarUsersFields,
  grantAccessCheck,
  grantAccessGroupCommands,
  inviteAgainCheck,
  isPortalSimilarThanUser,
  revokeAccessCheck,
  updatePartnerEmail,
} from './lib/portal-wizard';

export type { SharePartnerSplit, ShareWizardDefaults } from './lib/portal-share';
export {
  computeAccessWarning,
  computeResourceRef,
  computeShareLink,
  defaultGetValues,
  formatListEn,
  formatShareLogMessage,
  formatSharePartner,
  selectionTargetModel,
  shareNotificationAction,
  splitSharePartners,
} from './lib/portal-share';

export type {
  PortalAuthorMessage,
  PortalMessageValuesInput,
  ReactionGroup,
  ReactionInput,
} from './lib/mail-message';
export {
  applyCurrentUserOrGuestAuthor,
  formatAttachmentValues,
  formatAuthor,
  formatLinkedThread,
  formatMessageValues,
  formatThread,
  getDefaultFormatPropertiesNames,
  groupReactions,
  isMessageSubtypeNote,
  normalizeAttachmentMimetype,
} from './lib/mail-message';

export type { ApiKeyAccessPlan, PortalEntryCard, PortalQwebEnvironmentInput } from './lib/frontend';
export {
  buildPortalQwebValues,
  filterVisiblePortalCards,
  getFrontendSessionInfo,
  getFrontendTranslationModules,
  PORTAL_ENTRY_DEFAULTS,
  planCheckAccessMakeKey,
} from './lib/frontend';

export type { PagerInput, PagerLink, PagerPage, PagerResult } from './lib/pager';
export { pager } from './lib/pager';
