export type { OnboardingPanelState, OnboardingProgressState, PanelStep } from './lib/progress';
export {
  ONBOARDING_PROGRESS_STATES,
  computeOnboardingState,
  consolidateJustDone,
  getAndUpdateOnboardingState,
  setJustDone,
} from './lib/progress';
