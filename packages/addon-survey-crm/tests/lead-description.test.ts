// Odoo 20 source: odoo-old/addons/survey_crm/models/survey_user_input.py:96-215
// (pinned 67611077d3ee). Odoo case: addons/survey_crm/tests/test_survey_crm.py
// :107-116 asserts the description of four answered questions, the last one
// skipped.
import { describe, expect, test } from 'bun:test';

import { escapeHtml, prepareLeadDescription } from '../index';

import { line, question, suggestionLine } from './fixtures';

const q1 = question({ id: 1, title: 'How old are you?', questionType: 'simple_choice' });
const q2 = question({
  id: 2,
  title: 'What programming languages do you use on a daily basis?',
  questionType: 'multiple_choice',
});
const q3 = question({
  id: 3,
  title: 'Please add or verify your email address:',
  questionType: 'char_box',
  validationEmail: true,
});
const q4 = question({
  id: 4,
  title: 'Please specify your name:',
  questionType: 'char_box',
  saveAsNickname: true,
});

describe('prepareLeadDescription (survey_user_input.py:96-215)', () => {
  test('the Odoo test answers give the expected HTML description', () => {
    // test_survey_crm.py:107-116: one <li> per question, "Question — answer",
    // and a skipped question rendered as <i>Skipped</i>.
    const result = prepareLeadDescription([
      suggestionLine('50+', { question: q1 }),
      suggestionLine('Assembly', { question: q2 }),
      line({ question: q3, answerType: 'char_box', valueCharBox: 'beautiful_address@example.com' }),
      line({ question: q4, skipped: true }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>How old are you? — 50+</li>' +
        '<li>What programming languages do you use on a daily basis? — Assembly</li>' +
        '<li>Please add or verify your email address: — beautiful_address@example.com</li>' +
        '<li>Please specify your name: — <i>Skipped</i></li>' +
        '</ul>',
    );
  });

  test('it collects the nickname and the public user mail from char box answers', () => {
    // test_survey_crm.py:104, 123-124: the name answer titles the lead and the
    // email answer is the email_from fallback.
    const result = prepareLeadDescription([
      line({ question: q3, answerType: 'char_box', valueCharBox: 'martin@example.com' }),
      line({ question: q4, answerType: 'char_box', valueCharBox: 'Martin Test' }),
    ]);

    expect(result.userNickname).toBe('Martin Test');
    expect(result.publicUserMail).toBe('martin@example.com');
  });

  test('a nickname answer wins only when the flag is set', () => {
    const plain = question({ id: 5, title: 'Plain', questionType: 'char_box' });
    const result = prepareLeadDescription([
      line({ question: plain, answerType: 'char_box', valueCharBox: 'Not a nickname' }),
    ]);

    expect(result.userNickname).toBe('');
    expect(result.publicUserMail).toBe('');
  });

  test('several suggested answers of a multiple choice join with commas', () => {
    const result = prepareLeadDescription([
      suggestionLine('Java', { question: q2 }),
      suggestionLine('Python', { question: q2 }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>What programming languages do you use on a daily basis? — Java, Python</li>' +
        '</ul>',
    );
  });

  test('matrix rows are indented, one line per row, columns comma separated', () => {
    const matrix = question({ id: 6, title: 'Rate these', questionType: 'matrix' });
    const result = prepareLeadDescription([
      suggestionLine('Good', {
        question: matrix,
        matrixRowDisplayName: 'Quality',
      }),
      suggestionLine('Average', {
        question: matrix,
        matrixRowDisplayName: 'Quality',
      }),
      suggestionLine('Fast', {
        question: matrix,
        matrixRowDisplayName: 'Speed',
      }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>Rate these<br/>&emsp;Quality — Good, Average<br/>&emsp;Speed — Fast</li>' +
        '</ul>',
    );
  });

  test('a matrix comment line is labelled Comment and keeps its line breaks', () => {
    const matrix = question({ id: 7, title: 'Rate these', questionType: 'matrix' });
    const result = prepareLeadDescription([
      line({
        question: matrix,
        answerType: 'char_box',
        valueCharBox: 'first\nsecond',
      }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>Rate these<br/>&emsp;<i><b>Comment</b></i> — first<br/>&emsp;second</li>' +
        '</ul>',
    );
  });

  test('a long text answer is indented under its question', () => {
    const text = question({ id: 8, title: 'Your story', questionType: 'text_box' });
    const result = prepareLeadDescription([
      line({ question: text, answerType: 'text_box', valueTextBox: 'line 1\nline 2' }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' + '<li>Your story<br/>&emsp;line 1<br/>&emsp;line 2</li>' + '</ul>',
    );
  });

  test('the comment option of a suggested-answer question is indented', () => {
    const result = prepareLeadDescription([
      suggestionLine('Java', { question: q2 }),
      line({ question: q2, answerType: 'char_box', valueCharBox: 'because' }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>What programming languages do you use on a daily basis? — Java<br/>&emsp;<i><b>Comment</b></i> — because</li>' +
        '</ul>',
    );
  });

  test('question titles and answers are HTML escaped', () => {
    const unsafe = question({ id: 9, title: '<b>Title</b>', questionType: 'char_box' });
    const result = prepareLeadDescription([
      line({ question: unsafe, answerType: 'char_box', valueCharBox: '<script>"x"</script>' }),
    ]);

    expect(result.description).toBe(
      '<div>Answers:</div><ul>' +
        '<li>&lt;b&gt;Title&lt;/b&gt; — &lt;script&gt;&#34;x&#34;&lt;/script&gt;</li>' +
        '</ul>',
    );
  });

  test('escapeHtml escapes the five Markup characters', () => {
    expect(escapeHtml(`&<>'"`)).toBe('&amp;&lt;&gt;&#39;&#34;');
  });
});
