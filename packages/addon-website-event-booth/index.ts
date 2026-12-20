// Public entry point: pure ports of Odoo 20 website_event_booth behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event-booth.md maps every method to ported, gap or out of
// scope. The ORM wiring, controllers, views, mail and frontend JS are not
// ported.

export type {
  BoothMenuEntryPlan,
  BoothMenuEntryPlanInput,
  BoothMenuUpdateInput,
  EventBoothMenuInput,
  WebsiteMenuEntry,
} from './lib/menu';
export {
  BOOTH_MENU_DOMAIN,
  BOOTH_MENU_ONDELETE,
  BOOTH_MENU_TYPE,
  BOOTH_MENU_TYPE_LABEL,
  computeEventBoothMenu,
  computeTypeBoothMenu,
  getBoothWebsiteMenuEntries,
  getMenuTypeFieldMatching,
  getMenuUpdateFields,
  planBoothMenuEntry,
  shouldUpdateBoothMenuEntry,
} from './lib/menu';

export type {
  BoothContactInput,
  BoothDefaultContact,
  BoothDefaultContactInput,
  BoothPartnerAdditionalValues,
  BoothPartnerRef,
  BoothRegistrationCheckInput,
  BoothRegistrationError,
  BoothRegistrationPartnerInput,
  BoothRegistrationSuccess,
  BoothRegistrationValues,
  BoothVisitorContact,
} from './lib/registration';
export {
  buildBoothRegistrationSuccess,
  computeBoothPartnerAdditionalValues,
  computeBoothRegistrationError,
  computeDefaultContact,
  prepareBoothRegistrationValues,
} from './lib/registration';

export type {
  BoothAvailabilityRef,
  BoothAvailabilityResult,
  BoothChoice,
  BoothDomain,
  BoothMainValues,
  BoothMainValuesInput,
  FoundBooth,
  RequestedBoothsInput,
  RequestedBoothsResult,
} from './lib/selection';
export {
  availableBoothsDomain,
  boothChoiceValues,
  buildBoothRegisterFormUrl,
  computeBoothMainValues,
  computeUnavailableBooths,
  planRequestedBooths,
  requestedBoothsDomain,
} from './lib/selection';
