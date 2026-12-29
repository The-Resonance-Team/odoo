import { describe, expect, it } from 'bun:test';

import {
  ensureSmsTraceCode,
  randomSmsTraceCode,
  SMS_FAILURE_TYPE_SELECTION,
  SMS_TRACE_CODE_SIZE,
  SMS_TRACE_TYPE,
} from '../index';

describe('sms trace constants', () => {
  it('exposes code size and trace type from Odoo source', () => {
    expect(SMS_TRACE_CODE_SIZE).toBe(3);
    expect(SMS_TRACE_TYPE).toBe('sms');
  });

  it('exposes sms failure type selection additions', () => {
    const codes = SMS_FAILURE_TYPE_SELECTION.map(([code]) => code);
    expect(codes).toContain('sms_credit');
    expect(codes).toContain('sms_acc');
    expect(codes).toContain('sms_blacklist');
    expect(codes).toContain('sms_duplicate');
    expect(codes).toContain('sms_optout');
    expect(codes).toContain('twilio_authentication');
    expect(codes).toHaveLength(20);
  });
});

describe('randomSmsTraceCode', () => {
  it('uses injected picker and default alphabet/size', () => {
    const picks = [0, 1, 61];
    const code = randomSmsTraceCode(() => picks.shift() ?? 0);
    // alphabet is a-zA-Z0-9, so 0='a',1='b',61='9'
    expect(code).toBe('ab9');
    expect(code).toHaveLength(3);
  });
});

describe('ensureSmsTraceCode', () => {
  it('sets code for sms traces without code', () => {
    const out = ensureSmsTraceCode({ traceType: 'sms', smsCode: null }, () => 0);
    expect(out.smsCode).toBe('aaa');
  });

  it('keeps existing code and non-sms traces', () => {
    expect(ensureSmsTraceCode({ traceType: 'sms', smsCode: 'xyz' }, () => 0).smsCode).toBe('xyz');
    expect(ensureSmsTraceCode({ traceType: 'mail', smsCode: null }, () => 0).smsCode).toBeNull();
  });
});
