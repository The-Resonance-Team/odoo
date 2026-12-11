// Pure port of Odoo 20 hr.recruitment.degree field behavior.
// Source: odoo-old/addons/hr_recruitment/models/hr_recruitment_degree.py
// (pinned 67611077d3ee). The SQL checks and unique index stay in the caller.

/** `score` default (:11). */
export const DEGREE_DEFAULT_SCORE = 0;

/** `sequence` default (:12). */
export const DEGREE_DEFAULT_SEQUENCE = 1;

export const DEGREE_NAME_UNIQUE_MESSAGE = 'The name of the Degree of Recruitment must be unique!';

export const DEGREE_SCORE_RANGE_MESSAGE = 'Score should be between 0 and 100%';

/**
 * `_name_uniq` (:14-17): `unique (name)`. `existingNames` are the other rows;
 * the caller excludes the record itself.
 */
export function checkDegreeNameUnique(
  name: string,
  existingNames: Iterable<string>,
): string | null {
  for (const existing of existingNames) {
    if (existing === name) {
      return DEGREE_NAME_UNIQUE_MESSAGE;
    }
  }
  return null;
}

/**
 * `_score_range` (:18-21): `check(score >= 0 and score <= 1)`, a 0..1 ratio
 * shown as 0-100%. A NaN fails the check as it does in PostgreSQL.
 */
export function checkDegreeScore(score: number): string | null {
  if (!(score >= 0 && score <= 1)) {
    return DEGREE_SCORE_RANGE_MESSAGE;
  }
  return null;
}
