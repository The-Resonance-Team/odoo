import { describe, expect, test } from 'bun:test';

import { filterSmsTemplateOnEventDomain, planSmsTemplateUnlinkCleanup } from '../index';

// Odoo 20 source: odoo-old/addons/event_sms/models/sms_template.py:10-28.
// Odoo case: event_sms/tests/test_sms_schedule.py:108-113 unlinks the
// subscription template and asserts its after_sub scheduler is gone.

describe('filterSmsTemplateOnEventDomain (sms_template.py:10-21)', () => {
  test('the context prefixes model = event.registration', () => {
    // :19-20 Domain('model', '=', 'event.registration') & Domain(domain).
    expect(filterSmsTemplateOnEventDomain([['name', '=', 'x']], true)).toEqual([
      ['model', '=', 'event.registration'],
      ['name', '=', 'x'],
    ]);
  });

  test('without the context the domain is unchanged', () => {
    // :19 context.get('filter_template_on_event') is falsy.
    const domain = [['name', '=', 'x']] as const;
    expect(filterSmsTemplateOnEventDomain(domain, false)).toEqual(domain);
  });
});

describe('planSmsTemplateUnlinkCleanup (sms_template.py:23-28)', () => {
  test('deleted templates clean the schedulers that reference them', () => {
    // :25 ('template_ref', 'in', ['sms.template,<id>', ...]); :26-27 unlink
    // on event.mail and event.type.mail.
    const plan = planSmsTemplateUnlinkCleanup([
      { model: 'sms.template', id: 31 },
      { model: 'sms.template', id: 32 },
    ]);
    expect(plan.templateRefs).toEqual(['sms.template,31', 'sms.template,32']);
    expect(plan.targets).toEqual(['event.mail', 'event.type.mail']);
    expect(plan.domain).toEqual([['template_ref', 'in', ['sms.template,31', 'sms.template,32']]]);
  });

  test('no deleted template cleans nothing', () => {
    const plan = planSmsTemplateUnlinkCleanup([]);
    expect(plan.templateRefs).toEqual([]);
    expect(plan.domain).toEqual([['template_ref', 'in', []]]);
  });
});
