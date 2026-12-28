// Pure ports of im_livechat chatbot script/step decisions.
// Sources: odoo-old/addons/im_livechat/models/chatbot_script.py and
// chatbot_script_step.py (pinned 67611077d3ee). Recordsets, searches,
// message posting, DML, controllers and the frontend stay in the caller.

export const CHATBOT_STEP_TYPES = [
  'text',
  'question_selection',
  'question_email',
  'question_phone',
  'forward_operator',
  'free_input_single',
  'free_input_multi',
] as const;

export type ChatbotStepType = (typeof CHATBOT_STEP_TYPES)[number];

/**
 * First-welcome-step types accepted without a warning
 * (chatbot.script._compute_first_step_warning).
 */
export const ALLOWED_FIRST_STEP_TYPES: readonly ChatbotStepType[] = [
  'question_selection',
  'question_email',
  'question_phone',
  'free_input_single',
  'free_input_multi',
];

export type FirstStepWarning = 'first_step_operator' | 'first_step_invalid' | false;

export interface WelcomeStepLike {
  readonly stepType: ChatbotStepType;
}

/**
 * _get_welcome_steps: the leading steps the bot says before expecting a first
 * answer. It walks steps in order and stops after the first step that is not
 * of type "text" (that non-text step is included).
 */
export function getWelcomeSteps<T extends WelcomeStepLike>(steps: readonly T[]): T[] {
  const welcome: T[] = [];
  for (const step of steps) {
    welcome.push(step);
    if (step.stepType !== 'text') {
      break;
    }
  }
  return welcome;
}

/**
 * _compute_first_step_warning: warns when the last welcoming step forwards to
 * an operator, or when its type is not one of the allowed first-step types.
 * No welcoming steps means no warning.
 */
export function computeFirstStepWarning(
  welcomeSteps: readonly WelcomeStepLike[],
): FirstStepWarning {
  if (welcomeSteps.length === 0) {
    return false;
  }
  const last = welcomeSteps[welcomeSteps.length - 1];
  if (last.stepType === 'forward_operator') {
    return 'first_step_operator';
  }
  if (!ALLOWED_FIRST_STEP_TYPES.includes(last.stepType)) {
    return 'first_step_invalid';
  }
  return false;
}

export interface TriggeringAnswerLike {
  readonly id: number;
  /** The step this answer belongs to (script_step_id in Odoo). */
  readonly scriptStepId: number;
}

export interface ScriptStepLike {
  readonly id: number;
  readonly sequence: number;
  readonly scriptId: number;
  readonly stepType: ChatbotStepType;
  readonly triggeringAnswerIds: readonly TriggeringAnswerLike[];
  /** Answers offered by this step (answer_ids); used for parent resolution. */
  readonly answerIds: readonly TriggeringAnswerLike[];
}

/**
 * _fetch_next_step: the next step after the current one for the selected
 * answers. Candidates are later steps in the same script; when answers were
 * selected, a candidate must either have no triggering answers or be triggered
 * by the selection (or have a triggering slot left open by the domain's False).
 *
 * Triggering answers are grouped by the step they belong to: OR within a group,
 * AND across groups (see the docstring in chatbot_script_step.py).
 */
export function fetchNextStep<T extends ScriptStepLike>(
  current: Pick<ScriptStepLike, 'sequence' | 'scriptId'>,
  steps: readonly T[],
  selectedAnswerIds: readonly number[],
): T | null {
  const selected = new Set(selectedAnswerIds);
  const candidates = steps
    .filter((step) => step.scriptId === current.scriptId && step.sequence > current.sequence)
    .sort((a, b) => a.sequence - b.sequence || a.id - b.id);

  for (const step of candidates) {
    if (selectedAnswerIds.length > 0) {
      // Mirrors Domain('triggering_answer_ids', 'in', selected + [False]):
      // keep steps with no triggering answers or with one matching selection.
      const hasMatch =
        step.triggeringAnswerIds.length === 0 ||
        step.triggeringAnswerIds.some((answer) => selected.has(answer.id));
      if (!hasMatch) {
        continue;
      }
    }
    if (step.triggeringAnswerIds.length === 0) {
      return step;
    }
    const answersByStep = new Map<number, number[]>();
    for (const answer of step.triggeringAnswerIds) {
      const group = answersByStep.get(answer.scriptStepId) ?? [];
      group.push(answer.id);
      answersByStep.set(answer.scriptStepId, group);
    }
    let matches = true;
    for (const group of answersByStep.values()) {
      if (!group.some((id) => selected.has(id))) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return step;
    }
  }
  return null;
}

/**
 * _get_parent_step: the first preceding step (among candidates ordered by
 * descending sequence) that matches the current step's triggering/answer
 * relation. Returns null when no parent matches.
 */
export function getParentStep<T extends ScriptStepLike>(
  step: T,
  precedingCandidates: readonly T[],
): T | null {
  if (!step.scriptId) {
    return null;
  }
  const triggering = new Set(step.triggeringAnswerIds.map((a) => a.id));
  const answers = new Set(step.answerIds.map((a) => a.id));
  for (const candidate of precedingCandidates) {
    if (candidate.sequence >= step.sequence) {
      continue;
    }
    if (step.triggeringAnswerIds.length > 0) {
      const candidateTriggering = candidate.triggeringAnswerIds;
      const candidateAnswers = candidate.answerIds;
      const allTriggeringCovered =
        candidateTriggering.length === 0 ||
        candidateTriggering.every((a) => triggering.has(a.id));
      const anyAnswerSelected = candidateAnswers.some((a) => triggering.has(a.id));
      if (!(allTriggeringCovered || anyAnswerSelected)) {
        continue;
      }
    } else if (candidate.triggeringAnswerIds.length > 0) {
      continue;
    }
    return candidate;
  }
  return null;
}

/**
 * _is_last_step: a non-question step with no next step ends the script.
 * Question-selection steps are never treated as last by this check.
 */
export function isLastStep(
  stepType: ChatbotStepType,
  hasNextStep: boolean,
): boolean {
  return stepType !== 'question_selection' && !hasNextStep;
}

interface ForwardChildStep extends ScriptStepLike {
  readonly scriptId: number;
}

/**
 * Pure decision of _compute_is_forward_operator_child: a step is a forward-
 * operator child when walking up its parent chain (through question_selection /
 * forward_operator predecessors) reaches a forward_operator step.
 */
export function computeIsForwardOperatorChild<T extends ForwardChildStep>(
  step: T,
  allSteps: readonly T[],
): boolean {
  const parentSteps = allSteps
    .filter(
      (s) =>
        s.scriptId === step.scriptId &&
        (s.stepType === 'forward_operator' || s.stepType === 'question_selection') &&
        s.sequence < step.sequence,
    )
    .sort((a, b) => b.sequence - a.sequence || b.id - a.id);

  let parent: T | null = step;
  for (;;) {
    parent = getParentStep(parent, parentSteps);
    if (!parent || parent.stepType === 'forward_operator') {
      break;
    }
  }
  return !!parent && parent.stepType === 'forward_operator';
}

export interface ChatbotAnswerLike {
  readonly id: number;
  readonly name: string;
  readonly redirectLink?: string | null;
}

/** The chatbot.script.answer display name shortening width (Odoo uses 26). */
export const ANSWER_SHORT_MESSAGE_WIDTH = 26;
export const ANSWER_SHORT_MESSAGE_PLACEHOLDER = ' [...]';

/**
 * Pure part of chatbot.script.answer._compute_display_name: when a step message
 * exists and the short-name context is not active, display is
 * "<shortened step message>: <answer name>". Newlines in the message are
 * collapsed to spaces before shortening.
 */
export function computeAnswerDisplayName(input: {
  readonly answerName: string;
  readonly stepMessage?: string | null;
  readonly shortNameContext?: boolean;
}): string {
  if (input.shortNameContext || !input.stepMessage) {
    return input.answerName;
  }
  const normalized = input.stepMessage.replace(/\n/g, ' ');
  const shortened = shortenText(normalized, ANSWER_SHORT_MESSAGE_WIDTH, ANSWER_SHORT_MESSAGE_PLACEHOLDER);
  return `${shortened}: ${input.answerName}`;
}

function shortenText(text: string, width: number, placeholder: string): string {
  if (text.length <= width) {
    return text;
  }
  const cut = Math.max(0, width - placeholder.length);
  return text.slice(0, cut).trimEnd() + placeholder;
}
