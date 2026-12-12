// Pure ports of the survey.user_input line saving decisions.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _save_lines               :281-307
//   _save_line_simple_answer  :309-315
//   _save_line_choice         :317-332
//   _save_line_matrix         :334-353
//   _get_line_answer_values   :355-375
//   _get_line_comment_values  :376-386
// The searches, creates, writes and unlinks stay in the caller: the plans say
// which branch runs and which values it would write.

import type { AnswerType } from './types';

const SIMPLE_ANSWER_TYPES = ['char_box', 'text_box', 'scale', 'numerical_box', 'date', 'datetime'];
const CHOICE_ANSWER_TYPES = ['simple_choice', 'multiple_choice'];

export type SaveLinesBranch = 'simple' | 'choice' | 'matrix' | 'error';

export interface SaveLinesPlanInput {
  readonly questionType: string;
  readonly hasOldAnswers: boolean;
  readonly overwriteExisting: boolean;
}

export interface SaveLinesPlan {
  readonly branch: SaveLinesBranch;
  /** The UserError or AttributeError message, null for a branch. */
  readonly error: string | null;
}

/** _save_lines (:281-307): the error for an existing answer, else the type branch. */
export function planSaveLines(input: SaveLinesPlanInput): SaveLinesPlan {
  if (input.hasOldAnswers && !input.overwriteExisting) {
    return { branch: 'error', error: 'This answer cannot be overwritten.' };
  }
  if (SIMPLE_ANSWER_TYPES.includes(input.questionType)) {
    return { branch: 'simple', error: null };
  }
  if (CHOICE_ANSWER_TYPES.includes(input.questionType)) {
    return { branch: 'choice', error: null };
  }
  if (input.questionType === 'matrix') {
    return { branch: 'matrix', error: null };
  }
  return {
    branch: 'error',
    error: `${input.questionType}: This type of question has no saving function`,
  };
}

export interface LineAnswerValuesInput {
  readonly userInputId: number;
  readonly questionId: number;
  /** The raw answer: a suggested answer id, a number or a string. */
  readonly answer: string | number | null;
  /** survey.user_input.line.answer_type to save. */
  readonly answerType: AnswerType;
}

export interface LineAnswerValues {
  readonly userInputId: number;
  readonly questionId: number;
  readonly skipped: boolean;
  readonly answerType: AnswerType | null;
  readonly suggestedAnswerId?: number;
  readonly valueNumericalBox?: number;
  readonly valueScale?: number;
  readonly valueCharBox?: string;
  readonly valueTextBox?: string;
  readonly valueDate?: string;
  readonly valueDatetime?: string;
}

/** Python int(): truncates a float but raises ValueError on a non-integer string. */
function pythonInt(answer: string | number): number {
  if (typeof answer === 'number') {
    return Math.trunc(answer);
  }
  const value = Number(answer.trim());
  if (answer.trim() === '' || !Number.isInteger(value)) {
    throw new Error(`invalid literal for int() with base 10: '${answer}'`);
  }
  return value;
}

/** Python float(): raises ValueError on a string that is not a number. */
function pythonFloat(answer: string | number): number {
  if (typeof answer === 'number') {
    return answer;
  }
  const value = Number(answer.trim());
  if (answer.trim() === '' || Number.isNaN(value)) {
    throw new Error(`could not convert string to float: '${answer}'`);
  }
  return value;
}

/**
 * _get_line_answer_values (:355-375): the line values for one answer. An
 * empty answer saves a skipped line with no answer type; choice answers are
 * cast to an id, numerical to a float and scale to an int (malformed values
 * raise like Python's int()/float()), the other values are kept as given (the
 * ORM parses dates).
 */
export function computeLineAnswerValues(input: LineAnswerValuesInput): LineAnswerValues {
  const base = {
    userInputId: input.userInputId,
    questionId: input.questionId,
    skipped: false,
    answerType: input.answerType,
  };
  const answer = input.answer;
  const isEmpty = !answer || (typeof answer === 'string' && answer.trim() === '');
  if (isEmpty) {
    return { ...base, skipped: true, answerType: null };
  }
  if (input.answerType === 'suggestion') {
    return { ...base, suggestedAnswerId: pythonInt(answer) };
  }
  if (input.answerType === 'numerical_box') {
    return { ...base, valueNumericalBox: pythonFloat(answer) };
  }
  if (input.answerType === 'scale') {
    return { ...base, valueScale: pythonInt(answer) };
  }
  if (input.answerType === 'char_box') {
    return { ...base, valueCharBox: String(answer) };
  }
  if (input.answerType === 'text_box') {
    return { ...base, valueTextBox: String(answer) };
  }
  if (input.answerType === 'date') {
    return { ...base, valueDate: String(answer) };
  }
  return { ...base, valueDatetime: String(answer) };
}

export interface LineCommentValuesInput {
  readonly userInputId: number;
  readonly questionId: number;
  readonly comment: string;
}

export interface LineCommentValues {
  readonly userInputId: number;
  readonly questionId: number;
  readonly skipped: false;
  readonly answerType: 'char_box';
  readonly valueCharBox: string;
}

/** _get_line_comment_values (:376-386): a comment is saved as a char box line. */
export function computeLineCommentValues(input: LineCommentValuesInput): LineCommentValues {
  return {
    userInputId: input.userInputId,
    questionId: input.questionId,
    skipped: false,
    answerType: 'char_box',
    valueCharBox: input.comment,
  };
}

export interface LineChoiceInput {
  /** Odoo's answers after its scalar-to-list normalization. */
  readonly answers: readonly number[];
  readonly comment: string | null;
  readonly commentCountAsAnswer: boolean;
}

export interface LineChoicePlan {
  /** Answer ids to save; false forces a skipped line. */
  readonly answerIds: readonly (number | false)[];
  /** Whether the comment line is saved too. */
  readonly hasComment: boolean;
}

/**
 * _save_line_choice (:317-332): no selected answer saves a [False] line so the
 * question counts as skipped, unless a comment counts as an answer.
 */
export function planLineChoice(input: LineChoiceInput): LineChoicePlan {
  let answerIds: (number | false)[] = [...input.answers];
  if (answerIds.length === 0 && !(input.comment && input.commentCountAsAnswer)) {
    answerIds = [false];
  }
  return { answerIds, hasComment: Boolean(input.comment) };
}

export interface LineMatrixInput {
  /** answers dict row id -> selected answer ids, in insertion order. */
  readonly answers: ReadonlyMap<number, readonly number[]>;
  readonly matrixRowIds: readonly number[];
  readonly comment: string | null;
}

export interface LineMatrixPlan {
  readonly rows: readonly {
    readonly rowId: number;
    readonly answerIds: readonly (number | false)[];
  }[];
  readonly hasComment: boolean;
}

/**
 * _save_line_matrix (:334-353): no answer with rows saves a [False] answer on
 * the first row; every selected answer carries its row id.
 */
export function planLineMatrix(input: LineMatrixInput): LineMatrixPlan {
  const rows: { rowId: number; answerIds: (number | false)[] }[] = [];
  if (input.answers.size === 0 && input.matrixRowIds.length > 0) {
    rows.push({ rowId: input.matrixRowIds[0] as number, answerIds: [false] });
  }
  for (const [rowId, answerIds] of input.answers) {
    rows.push({ rowId: Number(rowId), answerIds: [...answerIds] });
  }
  return { rows, hasComment: Boolean(input.comment) };
}
