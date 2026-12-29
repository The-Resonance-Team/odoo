import { describe, expect, it } from 'bun:test';

import {
  computeOnboardingState,
  consolidateJustDone,
  getAndUpdateOnboardingState,
  setJustDone,
} from '../index';

describe('onboarding progress', () => {
  it('computes onboarding state from step completion counts', () => {
    expect(computeOnboardingState({ totalStepCount: 2, completedStepCount: 2 })).toBe('done');
    expect(computeOnboardingState({ totalStepCount: 2, completedStepCount: 1 })).toBe('not_done');
    expect(computeOnboardingState({ totalStepCount: 0, completedStepCount: 0 })).toBe('not_done');
  });

  it('consolidates just_done steps', () => {
    expect(
      consolidateJustDone([
        { id: 1, stepState: 'just_done' },
        { id: 2, stepState: 'done' },
      ]),
    ).toEqual({ updatedIds: [1], changed: true });
    expect(consolidateJustDone([{ id: 2, stepState: 'done' }])).toEqual({
      updatedIds: [],
      changed: false,
    });
  });

  it('sets not_done steps to just_done', () => {
    expect(
      setJustDone([
        { id: 1, stepState: 'not_done' },
        { id: 2, stepState: 'done' },
      ]),
    ).toEqual({ updatedIds: [1], changed: true });
  });

  it('builds panel state and consolidates just_done markers', () => {
    const out = getAndUpdateOnboardingState({
      steps: [
        { id: 1, currentStepState: 'just_done' },
        { id: 2, currentStepState: 'done' },
      ],
      isOnboardingClosed: false,
      onboardingState: 'done',
    });
    expect(out['1']).toBe('just_done');
    expect(out['2']).toBe('done');
    expect(out.onboarding_state).toBe('just_done');
  });

  it('reports closed panel state', () => {
    const out = getAndUpdateOnboardingState({
      steps: [],
      isOnboardingClosed: true,
      onboardingState: 'not_done',
    });
    expect(out.onboarding_state).toBe('closed');
  });
});
