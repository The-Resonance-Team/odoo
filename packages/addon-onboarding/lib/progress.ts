// Pure ports of Odoo 20 onboarding progress/state decisions.
// Sources: odoo-old/addons/onboarding/models/onboarding_progress.py,
// onboarding_progress_step.py, onboarding_onboarding.py (_get_and_update_onboarding_state)

export const ONBOARDING_PROGRESS_STATES = ['not_done', 'just_done', 'done'] as const;
export type OnboardingProgressState = (typeof ONBOARDING_PROGRESS_STATES)[number];

export type OnboardingPanelState = OnboardingProgressState | 'closed';

export function computeOnboardingState(input: {
  readonly totalStepCount: number;
  readonly completedStepCount: number;
}): OnboardingProgressState {
  if (input.totalStepCount > 0 && input.completedStepCount === input.totalStepCount) return 'done';
  return 'not_done';
}

export function consolidateJustDone<
  T extends { readonly id: string | number; readonly stepState: OnboardingProgressState },
>(steps: readonly T[]): { readonly updatedIds: Array<T['id']>; readonly changed: boolean } {
  const updatedIds = steps.filter((s) => s.stepState === 'just_done').map((s) => s.id);
  return { updatedIds, changed: updatedIds.length > 0 };
}

export function setJustDone<
  T extends { readonly id: string | number; readonly stepState: OnboardingProgressState },
>(steps: readonly T[]): { readonly updatedIds: Array<T['id']>; readonly changed: boolean } {
  const updatedIds = steps.filter((s) => s.stepState === 'not_done').map((s) => s.id);
  return { updatedIds, changed: updatedIds.length > 0 };
}

export type PanelStep = {
  readonly id: string | number;
  readonly currentStepState: OnboardingProgressState | null | undefined;
};

/** Ports _get_and_update_onboarding_state result shape (without ORM writes). */
export function getAndUpdateOnboardingState(input: {
  readonly steps: readonly PanelStep[];
  readonly isOnboardingClosed: boolean;
  readonly onboardingState: OnboardingProgressState;
}): Record<string, OnboardingPanelState | string | number> {
  const result: Record<string, OnboardingPanelState | string | number> = {};
  const toConsolidate: Array<PanelStep['id']> = [];
  for (const step of input.steps) {
    const stepState = step.currentStepState ?? 'not_done';
    if (stepState === 'just_done') toConsolidate.push(step.id);
    result[String(step.id)] = stepState;
  }
  if (input.isOnboardingClosed) {
    result.onboarding_state = 'closed';
  } else if (input.onboardingState === 'done') {
    result.onboarding_state = toConsolidate.length > 0 ? 'just_done' : 'done';
  }
  return result;
}
