import { describe, expect, test } from 'bun:test';

import {
  availableStateIds,
  computeLeadCounts,
  computeLeadCreditsMessage,
  computeMiningTeamId,
  defaultCountryIds,
  defaultLeadType,
  getEmptyListHelp,
  MAX_LEAD,
  onchangeAvailableStateIds,
  onchangeCompanySizeMax,
  onchangeCompanySizeMin,
  onchangeCountryIds,
  onchangeLeadNumber,
  teamDomainForLeadType,
} from '../index';

describe('defaults (crm_iap_lead_mining_request.py:25-32, 34-59)', () => {
  test('lead type follows the use-lead group', () => {
    expect(defaultLeadType(true)).toBe('lead');
    expect(defaultLeadType(false)).toBe('opportunity');
  });

  test('country default is the company country', () => {
    expect(defaultCountryIds(42n)).toEqual([42n]);
    expect(defaultCountryIds(null)).toEqual([]);
  });
});

describe('_compute_tooltip (:68-76)', () => {
  test('one credit per company', () => {
    expect(computeLeadCreditsMessage(3)).toBe('3 credits will be consumed to find 3 companies.');
    expect(computeLeadCreditsMessage(200)).toBe(
      '200 credits will be consumed to find 200 companies.',
    );
  });
});

describe('_compute_lead_count (:78-87)', () => {
  test('counts leads per request and zero otherwise', () => {
    const leads = [
      { leadMiningRequestId: 1n },
      { leadMiningRequestId: 1n },
      { leadMiningRequestId: 2n },
      { leadMiningRequestId: null },
      { leadMiningRequestId: 9n },
    ];
    expect(computeLeadCounts([1n, 2n, 3n], leads)).toEqual([
      { requestId: 1n, count: 2 },
      { requestId: 2n, count: 1 },
      { requestId: 3n, count: 0 },
    ]);
  });
});

describe('_compute_team_id (:89-102)', () => {
  const base = {
    userId: 7n,
    teamId: 3n,
    teamMemberIds: [7n],
    teamLeaderId: 8n,
    defaultTeamId: 5n,
  };

  test('keeps a team the user belongs to', () => {
    expect(computeMiningTeamId(base)).toBe(3n);
    expect(computeMiningTeamId({ ...base, teamMemberIds: [], teamLeaderId: 7n })).toBe(3n);
  });

  test('replaces a foreign team with the default and handles no user or team', () => {
    expect(computeMiningTeamId({ ...base, teamMemberIds: [], teamLeaderId: 8n })).toBe(5n);
    expect(computeMiningTeamId({ ...base, teamId: null })).toBe(5n);
    expect(computeMiningTeamId({ ...base, userId: null })).toBe(3n);
    expect(computeMiningTeamId({ ...base, defaultTeamId: null, teamMemberIds: [] })).toBeNull();
  });

  test('team domain depends on lead type', () => {
    expect(teamDomainForLeadType('lead')).toEqual([['use_leads', '=', true]]);
    expect(teamDomainForLeadType('opportunity')).toEqual([['use_opportunities', '=', true]]);
  });
});

describe('_compute_available_state_ids (:104-126)', () => {
  const countries = [
    { id: 1n, code: 'DE' },
    { id: 2n, code: 'US' },
    { id: 3n, code: 'BE' },
  ];
  const states = [
    { id: 10n, countryId: 1n },
    { id: 11n, countryId: 2n },
    { id: 12n, countryId: 3n },
    { id: 13n, countryId: 2n },
  ];

  test('only whitelisted countries offer states', () => {
    expect(availableStateIds([1n, 2n, 3n], countries, states)).toEqual([11n, 13n]);
  });

  test('unselected, unknown or non-whitelisted countries offer nothing', () => {
    expect(availableStateIds([], countries, states)).toEqual([]);
    expect(availableStateIds([99n], countries, states)).toEqual([]);
    expect(availableStateIds([3n], countries, states)).toEqual([]);
  });
});

describe('_onchange_available_state_ids (:128-132)', () => {
  const selected = [
    { id: 10n, originId: 10n },
    { id: 11n, originId: 11n },
    { id: 12n, originId: null },
  ];

  test('drops selected states that are no longer available', () => {
    expect(onchangeAvailableStateIds(selected, [10n, 12n])).toEqual([10n, 12n]);
    expect(onchangeAvailableStateIds(selected, [])).toEqual([]);
  });

  test('falls back to the id when there is no origin', () => {
    expect(onchangeAvailableStateIds([{ id: 12n }], [12n])).toEqual([12n]);
  });
});

describe('onchanges (:134-155)', () => {
  test('lead number is clamped to 1..MAX_LEAD', () => {
    expect(onchangeLeadNumber(-5)).toBe(1);
    expect(onchangeLeadNumber(0)).toBe(1);
    expect(onchangeLeadNumber(3)).toBe(3);
    expect(onchangeLeadNumber(MAX_LEAD)).toBe(MAX_LEAD);
    expect(onchangeLeadNumber(MAX_LEAD + 1)).toBe(MAX_LEAD);
  });

  test('country change clears states', () => {
    expect(onchangeCountryIds()).toEqual([]);
  });

  test('company size min is positive and at most the max', () => {
    expect(onchangeCompanySizeMin(0, 100)).toBe(1);
    expect(onchangeCompanySizeMin(50, 10)).toBe(10);
    expect(onchangeCompanySizeMin(5, 10)).toBe(5);
  });

  test('company size max is at least the min', () => {
    expect(onchangeCompanySizeMax(5, 10)).toBe(10);
    expect(onchangeCompanySizeMax(20, 10)).toBe(20);
  });
});

describe('get_empty_list_help (:157-165)', () => {
  test('keeps a help message with content', () => {
    expect(getEmptyListHelp('<p>Custom help</p>')).toBe('<p>Custom help</p>');
  });

  test('falls back for an empty or missing help', () => {
    expect(getEmptyListHelp(null)).toContain('Create a Lead Mining Request');
    expect(getEmptyListHelp('<p><br></p>')).toContain('Create a Lead Mining Request');
  });
});
