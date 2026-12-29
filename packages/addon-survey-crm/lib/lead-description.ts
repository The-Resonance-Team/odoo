// `_prepare_lead_values_from_user_input_lines`
// (survey_user_input.py:96-215): the HTML lead description built from the
// answer lines, plus the nickname and public-user mail collected from
// char_box answers. Source: odoo-old/addons/survey_crm/models (pinned
// 67611077d3ee).
//
// The answer value dispatch is addon-survey's `getAnswerValue`
// (survey_user_input.py:892-907 of the survey addon). The ORM reads stay in
// the caller: it passes the lines grouped here as plain values, and Markup is
// modelled as escaped strings.

import { getAnswerValue, type QuestionType } from '@odoo/addon-survey';

import type { UserInputLineValues } from './types';

/** `<br/>&emsp;`: a line break with indentation (survey_user_input.py:115). */
const LINE_BREAK_INDENTED = '<br/>&emsp;';

/** Question types whose answer is printed as a raw string (survey_user_input.py:160). */
const RAW_TEXT_QUESTION_TYPES: readonly QuestionType[] = [
  'numerical_box',
  'scale',
  'date',
  'datetime',
];

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&#34;',
};

/** markupsafe.escape: the five characters Markup would escape anyway. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => HTML_ESCAPES[character] ?? character);
}

export interface LeadDescriptionValues {
  readonly description: string;
  readonly userNickname: string;
  readonly publicUserMail: string;
}

function answerText(line: UserInputLineValues): string {
  const value = getAnswerValue(line);
  return value === null ? '' : String(value);
}

function isChoiceQuestion(questionType: QuestionType): boolean {
  return questionType === 'simple_choice' || questionType === 'multiple_choice';
}

interface QuestionLines {
  readonly question: UserInputLineValues['question'];
  readonly lines: UserInputLineValues[];
}

/** `grouped('question_id')`: first-appearance question order, line order kept. */
function groupLinesByQuestion(lines: readonly UserInputLineValues[]): QuestionLines[] {
  const groups = new Map<number, QuestionLines>();
  for (const line of lines) {
    const group = groups.get(line.question.id);
    if (group) {
      group.lines.push(line);
    } else {
      groups.set(line.question.id, { question: line.question, lines: [line] });
    }
  }
  return [...groups.values()];
}

/**
 * The pure body of `_prepare_lead_values_from_user_input_lines`: for each
 * question, a `<li>` with the question title and its answers, then the
 * `<div>Answers:</div><ul>` wrapper. The five documented formats are ported:
 * suggested answers, matrix rows and comments, long text, other answer types
 * and skipped questions.
 */
export function prepareLeadDescription(
  lines: readonly UserInputLineValues[],
): LeadDescriptionValues {
  const htmlInputLines: string[] = [];
  let userNickname = '';
  let publicUserMail = '';

  for (const group of groupLinesByQuestion(lines)) {
    const { question } = group;
    let answers: string[] = [];
    let lastRow: string | null = null;
    let initialIndent = false;
    let multipleAnswers = false;

    // A question with no response still has a skipped input line; a comment
    // adds a second, non-skipped line, so only the not-skipped lines count.
    const notSkipped = group.lines.filter((line) => !line.skipped);
    if (notSkipped.length === 0) {
      answers = [' — <i>Skipped</i>'];
    }

    for (const [index, line] of notSkipped.entries()) {
      const value = answerText(line);
      const column = line.suggestedAnswerDisplayName;

      if (question.questionType === 'char_box') {
        // A nickname or email answer is remembered for the lead values.
        if (!userNickname && question.saveAsNickname) {
          userNickname = value;
        }
        if (!publicUserMail && question.validationEmail) {
          publicUserMail = value;
        }
        answers.push(` — ${escapeHtml(value)}`);
      } else if (
        question.questionType === 'matrix' &&
        line.matrixRowDisplayName &&
        column &&
        lastRow !== line.matrixRowDisplayName
      ) {
        initialIndent = true;
        lastRow = line.matrixRowDisplayName;
        answers.push(`${escapeHtml(line.matrixRowDisplayName)} — ${escapeHtml(column)}`);
      } else if (question.questionType === 'matrix' && line.matrixRowDisplayName) {
        // Several suggested answers for the same row complete the last line.
        if (answers.length === 0) {
          answers.push('');
        }
        answers[answers.length - 1] += `, ${escapeHtml(column ?? '')}`;
      } else if (question.questionType === 'matrix') {
        // The matrix comment field.
        initialIndent = true;
        answers.push(
          `<i><b>Comment</b></i> — ${escapeHtml(value).split('\n').join(LINE_BREAK_INDENTED)}`,
        );
      } else if (RAW_TEXT_QUESTION_TYPES.includes(question.questionType)) {
        answers.push(` — ${escapeHtml(value)}`);
      } else if (isChoiceQuestion(question.questionType) && line.answerType === 'char_box') {
        // The comment option of a suggested-answer question.
        const prefix = multipleAnswers || notSkipped.length === 1 ? LINE_BREAK_INDENTED : '';
        answers.push(
          `${prefix}<i><b>Comment</b></i> — ${escapeHtml(value).split('\n').join(LINE_BREAK_INDENTED)}`,
        );
      } else if (isChoiceQuestion(question.questionType)) {
        multipleAnswers = index !== 0;
        let answer = value;
        // A picture answer without a label uses its image filename.
        if (line.suggestedAnswerId !== null && !value) {
          answer = line.suggestedAnswerValueImageFilename ?? '';
        }
        answers.push(`${multipleAnswers ? ',' : ' —'} ${escapeHtml(answer)}`);
      } else if (question.questionType === 'text_box') {
        answers = ['', escapeHtml(value).split('\n').join(LINE_BREAK_INDENTED)];
      }
    }

    const userInputs = multipleAnswers ? answers.join('') : answers.join(LINE_BREAK_INDENTED);
    htmlInputLines.push(
      `<li>${escapeHtml(question.title)}${initialIndent ? LINE_BREAK_INDENTED : ''}${userInputs}</li>`,
    );
  }

  return {
    description: `<div>Answers:</div><ul>${htmlInputLines.join('')}</ul>`,
    userNickname,
    publicUserMail,
  };
}
