// Public entry point: pure ports of Odoo 20 base_install_request (the module
// activation request and review wizards, the ir.module.module request action
// and the productivity apps post-init hook). Implementation lives in lib/ and
// is private (packages/README.md). docs/diff/base_install_request.md maps every
// method to ported, gap or out of scope.

export { InstallRequestError } from './lib/errors';

export { UNINSTALLED_MODULE_DOMAIN } from './lib/fields';
export type { FieldDomain, ModuleFieldDescription } from './lib/fields';

export { isHtmlEmpty } from './lib/html';

export { buildInstallRequestAction, isInstallRequestVisible } from './lib/module-action';
export type {
  InstallRequestAction,
  InstallRequestModule,
  RequestButtonValues,
} from './lib/module-action';

export {
  APPS_MENU_XMLID,
  buildRequestTemplateContext,
  computeRequestRecipientIds,
  INSTALL_REQUEST_FIELDS,
  installRequestDefaults,
  NOTIFICATION_LIGHT_XMLID,
  REQUEST_TEMPLATE_XMLID,
  SYSTEM_GROUP_XMLID,
} from './lib/request';
export type {
  RequestModuleRef,
  RequestPartnerRef,
  RequestTemplateContext,
  RequestTemplateInput,
  SetCommand,
} from './lib/request';

export {
  buildRequestMailValues,
  buildRequestNotificationContext,
  buildRequestSentNotification,
  requestEmailFrom,
  requestMailSubject,
} from './lib/request-mail';
export type {
  LinkCommand,
  RequestMailInput,
  RequestMailValues,
  RequestSentNotification,
} from './lib/request-mail';

export {
  buildInstallModuleAction,
  collectDependingApps,
  INSTALL_REVIEW_FIELDS,
  MODULE_ALREADY_INSTALLED,
  NO_MODULE_SELECTED,
  planReviewDescription,
} from './lib/review';
export type {
  InstallModuleAction,
  ReviewDescriptionPlan,
  ReviewModuleRef,
  UpstreamDependencies,
} from './lib/review';

export {
  autoInstallDomain,
  PRODUCTIVITY_APP_NAMES,
  PRODUCTIVITY_APPS_CONFIG,
  selectAutoInstallModules,
} from './lib/auto-install';
export type { ModuleNameState } from './lib/auto-install';
