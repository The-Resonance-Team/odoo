// Odoo 20 source: odoo-old/addons/website_event_crm/models/event_registration.py
// (pinned 67611077d3ee). Odoo cases:
// addons/website_event_crm/tests/test_event_registration.py
// test_event_registration_lead_description and test_visitor_language_propagation.
import { describe, expect, test } from 'bun:test';

import {
  extendLeadDescriptionFields,
  extendLeadDescriptionRegistration,
  extendLeadValues,
  REGISTRATION_ANSWER_FIELDS,
  type LeadVisitor,
  type RegistrationAnswer,
} from '../index';

const baseDescription = '<li>Bob (bob@example.com)</li>';

function textBox(valueTextBox: string, questionTitle = 'Text Input Question'): RegistrationAnswer {
  return {
    questionType: 'text_box',
    questionTitle,
    valueAnswerName: null,
    valueTextBox,
  };
}

function simpleChoice(
  valueAnswerName: string | null,
  questionTitle = 'Which ticket?',
): RegistrationAnswer {
  return {
    questionType: 'simple_choice',
    questionTitle,
    valueAnswerName,
    valueTextBox: 'ignored',
  };
}

describe('extendLeadDescriptionRegistration (event_registration.py:11-22)', () => {
  test('without answers the event_crm line is unchanged', () => {
    expect(extendLeadDescriptionRegistration(baseDescription, [])).toBe(baseDescription);
  });

  test('a text box answer is added after the base line, escaped', () => {
    expect(
      extendLeadDescriptionRegistration(baseDescription, [textBox('<div>answer from Bob</div>')]),
    ).toBe(
      '<li>Bob (bob@example.com)</li>Questions<br/>' +
        '  - Text Input Question<br/>' +
        '    &lt;div&gt;answer from Bob&lt;/div&gt;',
    );
  });

  test('a simple choice uses the answer name, not the text box', () => {
    expect(extendLeadDescriptionRegistration(baseDescription, [simpleChoice('VIP')])).toBe(
      '<li>Bob (bob@example.com)</li>Questions<br/>  - Which ticket?<br/>    VIP',
    );
  });

  test('a missing simple choice answer name renders like Odoo False', () => {
    expect(extendLeadDescriptionRegistration(baseDescription, [simpleChoice(null)])).toBe(
      '<li>Bob (bob@example.com)</li>Questions<br/>  - Which ticket?<br/>    False',
    );
  });

  test('every text box line is indented and joined with a break', () => {
    expect(extendLeadDescriptionRegistration(baseDescription, [textBox('first\nsecond')])).toBe(
      '<li>Bob (bob@example.com)</li>Questions<br/>  - Text Input Question<br/>    first<br/>    second',
    );
  });

  test('several answers are joined with a break', () => {
    expect(
      extendLeadDescriptionRegistration(baseDescription, [
        textBox('x', 'A'),
        simpleChoice('y', 'B'),
      ]),
    ).toBe('<li>Bob (bob@example.com)</li>Questions<br/>  - A<br/>    x<br/>  - B<br/>    y');
  });

  test('titles and values escape &, quotes and tags, the base line stays raw', () => {
    const description = extendLeadDescriptionRegistration('<li>A & B</li>', [
      textBox('"quoted" & <tag>', 'A & B'),
    ]);
    expect(description).toBe(
      '<li>A & B</li>Questions<br/>  - A &amp; B<br/>    &#34;quoted&#34; &amp; &lt;tag&gt;',
    );
    expect(description).toContain('<li>A & B</li>');
  });
});

describe('extendLeadDescriptionFields (event_registration.py:24-27)', () => {
  test('registration answers are appended after the event_crm fields', () => {
    expect(extendLeadDescriptionFields(['name', 'email', 'phone'])).toEqual([
      'name',
      'email',
      'phone',
      'registration_answer_ids',
    ]);
    expect(REGISTRATION_ANSWER_FIELDS).toEqual(['registration_answer_ids']);
  });

  test('the base field list is not mutated', () => {
    const base = ['name'];
    extendLeadDescriptionFields(base);
    expect(base).toEqual(['name']);
  });
});

describe('extendLeadValues (event_registration.py:29-36)', () => {
  const visitor: LeadVisitor = { id: 7n, langId: 3n };

  test('the visitor and its language are added to the lead values', () => {
    const baseValues: { name: string; langId: bigint | null } = {
      name: 'Lead',
      langId: null,
    };
    expect(extendLeadValues(baseValues, visitor)).toEqual({
      name: 'Lead',
      visitorIds: [7n],
      langId: 3n,
    });
  });

  test('a visitor without language adds only the visitor ids', () => {
    const values = extendLeadValues({}, { id: 7n, langId: null });
    expect(values).toEqual({ visitorIds: [7n] });
    expect('langId' in values).toBe(false);
  });

  test('without a visitor the values are unchanged', () => {
    expect(extendLeadValues({ name: 'Lead' }, null)).toEqual({ name: 'Lead' });
  });

  test('the base values are copied, not mutated', () => {
    const base: Record<string, unknown> = { name: 'Lead' };
    const values = extendLeadValues(base, visitor);
    expect(base).toEqual({ name: 'Lead' });
    expect(values).not.toBe(base);
  });
});
