import { describe, expect, test } from 'bun:test';

import { filterTemplateOnEventDomain, planTemplateUnlinkCleanup } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/mail_template.py (pinned
// 67611077d3ee)
//   _search :10-21
//   unlink  :23-28
// Odoo cases: odoo-old/addons/event/tests/test_event_internals.py
//   test_event_mail_filter_template_on_event :499-512
// and odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule_fail_registration_template_removed :606-612

const searchDomain = [
  ['name', '=', 'test template'],
  ['model', '=', 'res.partner'],
] as const;

describe('filterTemplateOnEventDomain (_search, :10-21)', () => {
  test('without the context the domain is unchanged', () => {
    expect(filterTemplateOnEventDomain([...searchDomain], false)).toEqual([...searchDomain]);
  });

  test('with the context only registration templates match', () => {
    // test_event_mail_filter_template_on_event: the search returns only the
    // template whose model is event.registration.
    expect(filterTemplateOnEventDomain([...searchDomain], true)).toEqual([
      ['model', '=', 'event.registration'],
      ['name', '=', 'test template'],
      ['model', '=', 'res.partner'],
    ]);
  });

  test('the condition is prefixed to an OR domain, keeping its meaning', () => {
    // A list of domains is implicitly ANDed left to right, so the condition
    // before an OR expression is the same AND as Domain(condition) & Domain(domain).
    expect(filterTemplateOnEventDomain(['|', ['a', '=', 1], ['b', '=', 2]], true)).toEqual([
      ['model', '=', 'event.registration'],
      '|',
      ['a', '=', 1],
      ['b', '=', 2],
    ]);
  });
});

describe('planTemplateUnlinkCleanup (unlink, :23-28)', () => {
  test('the schedulers referencing deleted templates are unlinked', () => {
    // test_event_mail_schedule_fail_registration_template_removed: removing
    // the template removes its schedulers.
    expect(
      planTemplateUnlinkCleanup([
        { model: 'mail.template', id: 5 },
        { model: 'mail.template', id: 7 },
      ]),
    ).toEqual({
      templateRefs: ['mail.template,5', 'mail.template,7'],
      targets: ['event.mail', 'event.type.mail'],
      domain: [['template_ref', 'in', ['mail.template,5', 'mail.template,7']]],
    });
  });
});
