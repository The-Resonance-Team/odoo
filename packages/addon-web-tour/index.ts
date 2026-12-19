// Public entry point: pure ports of Odoo 20 web_tour behavior. The tour and
// step JSON sent to the client, search domains and user availability, the
// step active filter and run-command parsing, the tour run/resume/config
// decisions and the localStorage tour states. Implementation lives in lib/
// and is private (packages/README.md). The DOM driving, the HTTP layer, the
// ORM writes and the views are not ported; docs/diff/web-tour.md maps every
// method to ported, gap or out of scope.

export type { StepDefaults, TooltipPosition, TourDefaults } from './lib/defaults';
export {
  defaultStepValues,
  defaultTourValues,
  STEP_DEFAULT_TOOLTIP_POSITION,
  STEP_ORDER,
  TOOLTIP_SELECTION,
  TOUR_DEFAULT_SEQUENCE,
  TOUR_DEFAULT_URL,
  TOUR_ORDER,
  TOUR_RAINBOW_MAN_MESSAGE,
} from './lib/defaults';

export type { TourData, TourJson, TourStepData, TourStepJson } from './lib/tour-json';
export { exportTourJsFile, sharingUrl, stepJson, stepsJson, tourJson } from './lib/tour-json';

export type { Domain, DomainLeaf, TourUser } from './lib/tour-availability';
export {
  canConsumeTour,
  computeTourEnabled,
  consumeTour,
  firstTourJson,
  getCurrentTour,
  isCurrentTourEligible,
  sessionInfoTours,
  tourByNameDomain,
  toursToRunDomain,
} from './lib/tour-availability';

export type {
  RunCommand,
  StepAction,
  StepActionInput,
  StepActiveInput,
  StepStringifyData,
} from './lib/step';
export {
  describeStep,
  editionFromServerVersion,
  getStepContent,
  hasAction,
  isStepActive,
  parseRunCommands,
  STANDARD_ACTIVE_KEYWORDS,
  stepActions,
  STEP_STRINGIFY_FIELDS,
  stringifyStep,
} from './lib/step';

export type {
  FailureStep,
  StepSchemaKind,
  TourConfig,
  TourConfigOptions,
  TourStartPlan,
  TourStepsInput,
  TourStepsSource,
} from './lib/tour-run';
export {
  automaticDebugMode,
  describeWhereIFailed,
  failureWindow,
  normalizeTourSteps,
  planTourStart,
  remainingMacroSteps,
  resolveTourConfig,
  resolveTourSteps,
  shouldEnableToursOnStart,
  shouldResumeTour,
  stepSchemaKind,
  TOUR_CONFIG_DEFAULTS,
  validateStepMode,
} from './lib/tour-run';

export type { KeyValueStorage, TourRecorderState, TourState } from './lib/tour-state';
export {
  createTourRecorderState,
  createTourState,
  TOUR_RECORDER_STATE_KEYS,
  TOUR_STATE_KEYS,
} from './lib/tour-state';
