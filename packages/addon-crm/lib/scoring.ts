// Pure port of the naive Bayes core of crm.lead._pls_get_naive_bayes_probabilities.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _pls_get_naive_bayes_probabilities :2174-2352
//   _pls_get_won_lost_total_count      :2641-2656
// The caller supplies the lead values and frequency rows the ORM would read;
// team/stage/field lookups are inputs. See docs/diff/crm-probability.md.

import { pythonRound2 } from './python-round';

export type ScoringValue = string | number | bigint | boolean | null;

export interface ScoringLead {
  readonly id: bigint;
  /** `team_id`, 0 when unset (Odoo's `team_id or 0`). */
  readonly teamId: bigint;
  /** Ordered (field, value) couples from `_pls_get_lead_pls_values`. */
  readonly values: readonly (readonly [field: string, value: ScoringValue])[];
}

export interface ScoringFrequency {
  readonly variable: string;
  readonly value: string;
  readonly wonCount: number;
  readonly lostCount: number;
  /** `team_id`; null for the teamless rows. */
  readonly teamId: bigint | null;
}

export interface NaiveBayesInput {
  readonly leads: readonly ScoringLead[];
  /** Rows in Odoo's search order: `team_id asc, id`. */
  readonly frequencies: readonly ScoringFrequency[];
  readonly wonStageIds: readonly bigint[];
  /** First stage without teams, the lost/won count reference. */
  readonly firstTeamlessStageId: bigint;
  /** Collects tooltip scores for this lead (Odoo `is_tooltip`). */
  readonly tooltipLeadId?: bigint;
}

export interface TooltipScore {
  readonly score: number;
  readonly field: string;
  readonly value: ScoringValue;
}

export interface NaiveBayesResult {
  readonly probabilities: ReadonlyMap<bigint, number>;
  readonly tooltip?: { readonly probability: number; readonly scores: readonly TooltipScore[] };
}

interface ValueCounts {
  won: number;
  lost: number;
}

interface FieldCounts {
  wonTotal: number;
  lostTotal: number;
  readonly values: Map<string, ValueCounts>;
}

interface TeamCounts {
  readonly fields: Map<string, FieldCounts>;
  teamWon: number;
  teamLost: number;
  teamTotal: number;
}

// Python str() of an Odoo value: booleans capitalize, None is 'None'.
function pythonStr(value: ScoringValue): string {
  if (value === null) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

function addFrequency(
  fields: Map<string, FieldCounts>,
  field: string,
  value: string,
  won: number,
  lost: number,
): void {
  let counts = fields.get(field);
  if (!counts) {
    counts = { wonTotal: 0, lostTotal: 0, values: new Map() };
    fields.set(field, counts);
  }
  const current = counts.values.get(value) ?? { won: 0, lost: 0 };
  counts.values.set(value, { won: current.won + won, lost: current.lost + lost });
  counts.wonTotal += won;
  counts.lostTotal += lost;
}

function newTeam(): TeamCounts {
  return { fields: new Map(), teamWon: 0, teamLost: 0, teamTotal: 0 };
}

// `_pls_get_won_lost_total_count` (crm_lead.py:2641-2656): the first teamless
// stage carries the lost count and the won count is equal for all stages.
function wonLostTotal(team: TeamCounts, firstTeamlessStageId: bigint): [number, number, number] {
  const stage = team.fields.get('stage_id')?.values.get(String(firstTeamlessStageId));
  if (!stage) return [0, 0, 0];
  return [stage.won, stage.lost, stage.won + stage.lost];
}

export function computeNaiveBayesProbabilities(input: NaiveBayesInput): NaiveBayesResult {
  const probabilities = new Map<bigint, number>();
  if (input.leads.length === 0) return { probabilities };

  const tooltipLead =
    input.tooltipLeadId === undefined
      ? undefined
      : input.leads.find((lead) => lead.id === input.tooltipLeadId);
  const tooltip = tooltipLead ? { probability: 0, scores: [] as TooltipScore[] } : undefined;

  const leadsFields = new Set<string>();
  for (const lead of input.leads) {
    for (const [field] of lead.values) leadsFields.add(field);
  }

  const wonStageIds = new Set(input.wonStageIds);
  const wonLeads = new Set<bigint>();
  for (const lead of input.leads) {
    for (const [field, value] of lead.values) {
      if (field === 'stage_id' && typeof value === 'bigint' && wonStageIds.has(value)) {
        wonLeads.add(lead.id);
      }
    }
  }

  const teamIds: bigint[] = [];
  for (const frequency of input.frequencies) {
    if (frequency.teamId !== null && !teamIds.includes(frequency.teamId)) {
      teamIds.push(frequency.teamId);
    }
  }

  let frequencies = input.frequencies;
  // Tooltip: restrict to the lead's own team when it has frequencies.
  if (tooltipLead && tooltipLead.teamId !== 0n && teamIds.includes(tooltipLead.teamId)) {
    frequencies = frequencies.filter((frequency) => frequency.teamId === tooltipLead.teamId);
    teamIds.length = 0;
    teamIds.push(tooltipLead.teamId);
  }

  const result = new Map<bigint, TeamCounts>();
  for (const teamId of teamIds) result.set(teamId, newTeam());
  const teamless = newTeam();
  result.set(-1n, teamless);

  for (const frequency of frequencies) {
    const { variable: field, value, wonCount: won, lostCount: lost } = frequency;
    // Too few won/lost records for a tag would give it too much weight.
    if (field === 'tag_id' && won + lost < 50) continue;
    if (frequency.teamId !== null) {
      const team = result.get(frequency.teamId);
      if (team) addFrequency(team.fields, field, value, won, lost);
    }
    addFrequency(teamless.fields, field, value, won, lost);
  }

  for (const team of result.values()) {
    [team.teamWon, team.teamLost, team.teamTotal] = wonLostTotal(team, input.firstTeamlessStageId);
  }

  let saveTeamId: bigint | null = null;
  let pWon = 1;
  let pLost = 1;
  for (const lead of input.leads) {
    const leadFields = lead.values.map(([field]) => field);
    if (!leadFields.includes('stage_id')) {
      probabilities.set(lead.id, 0);
      continue;
    }
    if (wonLeads.has(lead.id)) {
      probabilities.set(lead.id, 100);
      continue;
    }
    const leadTeamId = result.has(lead.teamId) ? lead.teamId : -1n;
    if (leadTeamId !== saveTeamId) {
      saveTeamId = leadTeamId;
      const team = result.get(saveTeamId) as TeamCounts;
      if (!team.teamWon || !team.teamLost) continue;
      pWon = team.teamWon / team.teamTotal;
      pLost = team.teamLost / team.teamTotal;
    }

    const team = result.get(saveTeamId) as TeamCounts;
    let sLeadWon = pWon;
    let sLeadLost = pLost;
    for (const [field, rawValue] of lead.values) {
      const fieldResult = team.fields.get(field);
      const valueResult = fieldResult?.values.get(pythonStr(rawValue));
      if (!fieldResult || !valueResult) continue;
      const totalWon = field === 'stage_id' ? team.teamWon : fieldResult.wonTotal;
      const totalLost = field === 'stage_id' ? team.teamLost : fieldResult.lostTotal;
      if (!totalWon || !totalLost) continue;
      const pFieldWon = valueResult.won / totalWon;
      const pFieldLost = valueResult.lost / totalLost;
      sLeadWon *= pFieldWon;
      sLeadLost *= pFieldLost;
      if (tooltip && lead.id === input.tooltipLeadId) {
        const score = field === 'stage_id' ? 1 - pFieldLost : pFieldWon / (pFieldWon + pFieldLost);
        tooltip.scores.push({ score, field, value: rawValue });
      }
    }

    const total = sLeadWon + sLeadLost;
    if (total === 0) throw new Error('division by zero');
    const probability = sLeadWon / total;
    probabilities.set(lead.id, Math.min(Math.max(pythonRound2(100 * probability), 0.01), 99.99));
  }

  if (tooltip) {
    const probability = probabilities.get(input.tooltipLeadId as bigint);
    if (probability !== undefined) tooltip.probability = probability;
  }
  return tooltip ? { probabilities, tooltip } : { probabilities };
}
