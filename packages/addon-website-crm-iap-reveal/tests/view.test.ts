import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_REVEAL_VIEW_WEEKS_VALID,
  computeRevealViewCleanupCutoff,
  planRevealViewCreate,
} from '../index';

describe('crm.reveal.view (crm_reveal_view.py)', () => {
  test('cleanup default is 5 weeks and cutoff subtracts weeks (L10-33)', () => {
    expect(DEFAULT_REVEAL_VIEW_WEEKS_VALID).toBe(5);
    expect(computeRevealViewCleanupCutoff('2026-06-15')).toBe('2026-05-11');
    expect(computeRevealViewCleanupCutoff('2026-06-15', 1)).toBe('2026-06-08');
  });

  test('planRevealViewCreate returns null when no rule matches (L35-51)', () => {
    expect(
      planRevealViewCreate({ ipAddress: '1.1.1.1', matchedRuleIds: [], rulesExcluded: ['9'] }),
    ).toBeNull();
  });

  test('planRevealViewCreate appends matched rule ids to cookie exclusion (L35-51)', () => {
    expect(
      planRevealViewCreate({
        ipAddress: '1.1.1.1',
        matchedRuleIds: [2n, 5n],
        rulesExcluded: ['1'],
      }),
    ).toEqual({
      revealIp: '1.1.1.1',
      ruleIds: [2n, 5n],
      rulesExcluded: ['1', '2', '5'],
    });
  });
});
