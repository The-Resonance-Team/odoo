import { describe, expect, test } from 'bun:test';

import {
  ALLOWED_FIRST_STEP_TYPES,
  CHATBOT_STEP_TYPES,
  computeAnswerDisplayName,
  computeFirstStepWarning,
  computeIsForwardOperatorChild,
  fetchNextStep,
  getParentStep,
  getWelcomeSteps,
  isLastStep,
} from '../index';
import type { ScriptStepLike, TriggeringAnswerLike } from '../index';

// Odoo 20 source: odoo-old/addons/im_livechat/models/chatbot_script.py and
// chatbot_script_step.py (pinned 67611077d3ee).

function step(
  partial: Partial<ScriptStepLike> &
    Pick<ScriptStepLike, 'id' | 'sequence' | 'scriptId' | 'stepType'>,
): ScriptStepLike {
  return {
    triggeringAnswerIds: [],
    answerIds: [],
    ...partial,
  };
}

describe('chatbot step types', () => {
  test('step type selection matches Odoo', () => {
    expect(CHATBOT_STEP_TYPES).toEqual([
      'text',
      'question_selection',
      'question_email',
      'question_phone',
      'forward_operator',
      'free_input_single',
      'free_input_multi',
    ]);
  });

  test('allowed first step types exclude text/forward_operator', () => {
    expect(ALLOWED_FIRST_STEP_TYPES).toEqual([
      'question_selection',
      'question_email',
      'question_phone',
      'free_input_single',
      'free_input_multi',
    ]);
  });
});

describe('getWelcomeSteps (_get_welcome_steps)', () => {
  test('stops after the first non-text step (inclusive)', () => {
    const steps = [
      step({ id: 1, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 2, sequence: 2, scriptId: 1, stepType: 'text' }),
      step({ id: 3, sequence: 3, scriptId: 1, stepType: 'question_selection' }),
      step({ id: 4, sequence: 4, scriptId: 1, stepType: 'text' }),
    ];
    expect(getWelcomeSteps(steps).map((s) => s.id)).toEqual([1, 2, 3]);
  });

  test('all-text steps are all welcoming', () => {
    const steps = [
      step({ id: 1, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 2, sequence: 2, scriptId: 1, stepType: 'text' }),
    ];
    expect(getWelcomeSteps(steps).map((s) => s.id)).toEqual([1, 2]);
  });

  test('empty script has no welcoming steps', () => {
    expect(getWelcomeSteps([])).toEqual([]);
  });
});

describe('computeFirstStepWarning (_compute_first_step_warning)', () => {
  test('no welcome steps means no warning', () => {
    expect(computeFirstStepWarning([])).toBe(false);
  });

  test('welcome ending with forward_operator warns', () => {
    const welcome = [
      step({ id: 1, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 2, sequence: 2, scriptId: 1, stepType: 'forward_operator' }),
    ];
    expect(computeFirstStepWarning(welcome)).toBe('first_step_operator');
  });

  test('welcome ending with a disallowed type warns as invalid', () => {
    const welcome = [step({ id: 1, sequence: 1, scriptId: 1, stepType: 'text' })];
    expect(computeFirstStepWarning(welcome)).toBe('first_step_invalid');
  });

  test('welcome ending with an allowed question type is fine', () => {
    const welcome = [
      step({ id: 1, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 2, sequence: 2, scriptId: 1, stepType: 'question_selection' }),
    ];
    expect(computeFirstStepWarning(welcome)).toBe(false);
  });
});

describe('fetchNextStep (_fetch_next_step)', () => {
  // Docstring example from chatbot_script_step.py.
  const a1: TriggeringAnswerLike = { id: 101, scriptStepId: 1 }; // A
  const b1: TriggeringAnswerLike = { id: 102, scriptStepId: 1 }; // B
  const c2: TriggeringAnswerLike = { id: 201, scriptStepId: 2 }; // C
  const d2: TriggeringAnswerLike = { id: 202, scriptStepId: 2 }; // D
  const e3: TriggeringAnswerLike = { id: 301, scriptStepId: 3 }; // E

  const steps: ScriptStepLike[] = [
    step({ id: 1, sequence: 1, scriptId: 7, stepType: 'question_selection', answerIds: [a1, b1] }),
    step({ id: 2, sequence: 2, scriptId: 7, stepType: 'question_selection', answerIds: [c2, d2] }),
    step({ id: 3, sequence: 3, scriptId: 7, stepType: 'question_selection', answerIds: [e3] }),
    step({
      id: 4,
      sequence: 4,
      scriptId: 7,
      stepType: 'text',
      triggeringAnswerIds: [a1, b1, c2, e3],
    }),
  ];

  test('scenario 1 (A, C, E) satisfies step 4', () => {
    const next = fetchNextStep(steps[2], steps, [a1.id, c2.id, e3.id]);
    expect(next?.id).toBe(4);
  });

  test('scenario 2 (B, D, E) does not satisfy step 4', () => {
    const next = fetchNextStep(steps[2], steps, [b1.id, d2.id, e3.id]);
    expect(next).toBeNull();
  });

  test('a step with no triggering answers is selected', () => {
    const linear: ScriptStepLike[] = [
      step({ id: 10, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 11, sequence: 2, scriptId: 1, stepType: 'text' }),
    ];
    expect(fetchNextStep(linear[0], linear, [])?.id).toBe(11);
  });

  test('returns null when no later step exists', () => {
    const only: ScriptStepLike[] = [step({ id: 10, sequence: 1, scriptId: 1, stepType: 'text' })];
    expect(fetchNextStep(only[0], only, [])).toBeNull();
  });

  test('ignores steps from other scripts and earlier sequences', () => {
    const mixed: ScriptStepLike[] = [
      step({ id: 10, sequence: 1, scriptId: 1, stepType: 'text' }),
      step({ id: 11, sequence: 2, scriptId: 2, stepType: 'text' }),
      step({ id: 12, sequence: 0, scriptId: 1, stepType: 'text' }),
      step({ id: 13, sequence: 2, scriptId: 1, stepType: 'text' }),
    ];
    expect(fetchNextStep(mixed[0], mixed, [])?.id).toBe(13);
  });
});

describe('isLastStep (_is_last_step)', () => {
  test('non-question with no next step is last', () => {
    expect(isLastStep('text', false)).toBe(true);
    expect(isLastStep('free_input_single', false)).toBe(true);
  });

  test('non-question with a next step is not last', () => {
    expect(isLastStep('text', true)).toBe(false);
  });

  test('question_selection is never last by this check', () => {
    expect(isLastStep('question_selection', false)).toBe(false);
  });
});

describe('getParentStep / computeIsForwardOperatorChild', () => {
  test('finds a preceding question step as parent when triggering answers match', () => {
    const a1: TriggeringAnswerLike = { id: 101, scriptStepId: 1 };
    const s1 = step({
      id: 1,
      sequence: 1,
      scriptId: 1,
      stepType: 'question_selection',
      answerIds: [a1],
    });
    const s2 = step({
      id: 2,
      sequence: 2,
      scriptId: 1,
      stepType: 'text',
      triggeringAnswerIds: [a1],
    });
    const parent = getParentStep(s2, [s1]);
    expect(parent?.id).toBe(1);
  });

  test('forward-operator child is detected through the parent chain', () => {
    const a1: TriggeringAnswerLike = { id: 101, scriptStepId: 1 };
    const s1 = step({
      id: 1,
      sequence: 1,
      scriptId: 1,
      stepType: 'question_selection',
      answerIds: [a1],
    });
    const s2 = step({ id: 2, sequence: 2, scriptId: 1, stepType: 'forward_operator' });
    const s3 = step({
      id: 3,
      sequence: 3,
      scriptId: 1,
      stepType: 'text',
      triggeringAnswerIds: [a1],
    });
    // s3's nearest parent is s2 (forward_operator) => child of forward operator.
    expect(computeIsForwardOperatorChild(s3, [s1, s2, s3])).toBe(true);
    // s2's parent is s1 (question_selection) and s1 has no forward-operator parent.
    expect(computeIsForwardOperatorChild(s2, [s1, s2, s3])).toBe(false);
    expect(computeIsForwardOperatorChild(s1, [s1, s2, s3])).toBe(false);
  });

  test('a step directly after forward_operator with no triggering answers is a child', () => {
    const s1 = step({ id: 1, sequence: 1, scriptId: 1, stepType: 'forward_operator' });
    const s2 = step({ id: 2, sequence: 2, scriptId: 1, stepType: 'text' });
    expect(computeIsForwardOperatorChild(s2, [s1, s2])).toBe(true);
  });
});

describe('computeAnswerDisplayName', () => {
  test('returns answer name when short-name context is set', () => {
    expect(
      computeAnswerDisplayName({ answerName: 'Yes', stepMessage: 'Hello', shortNameContext: true }),
    ).toBe('Yes');
  });

  test('shortens step message and prefixes answer name', () => {
    const name = computeAnswerDisplayName({
      answerName: 'Yes',
      stepMessage: 'This is a very long message that should be shortened',
    });
    expect(name.endsWith(': Yes')).toBe(true);
    expect(name).toContain(' [...]');
  });

  test('collapses newlines in step message', () => {
    const name = computeAnswerDisplayName({ answerName: 'Ok', stepMessage: 'Hello\nWorld' });
    expect(name).toBe('Hello World: Ok');
  });
});
