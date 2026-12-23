/**
 * Placeholder sequencing of `account.withholding.line`
 * (models/account_withholding_line.py:128-143 and :270-287): the stored
 * current/previous placeholder type detects changes, and sequence-given lines
 * preview their next numbers without reserving them.
 */

import type { PlaceholderType } from './types';

const isTruthyId = (id: number | null | undefined): id is number =>
  id !== null && id !== undefined && id !== 0;

/** The line values `_compute_placeholder_type` reads. */
export interface PlaceholderLineValues {
  readonly id: number;
  /** `line.name`, the sequence number; Odoo's False is null. */
  readonly name: string | null;
  /** `line.withholding_sequence_id`. */
  readonly withholdingSequenceId: number | null;
  readonly placeholderType: PlaceholderType;
  readonly previousPlaceholderType: PlaceholderType | null;
}

/**
 * `_compute_placeholder_type` (models/account_withholding_line.py:128-143):
 * the stored previous value keeps the last state so a later change can be
 * detected; a line without a name follows its sequence, a named line is given
 * by name, and a line with neither is not defined.
 */
export function computePlaceholderType(
  line: Pick<PlaceholderLineValues, 'name' | 'withholdingSequenceId' | 'placeholderType'>,
): {
  readonly placeholderType: PlaceholderType;
  readonly previousPlaceholderType: PlaceholderType;
} {
  const previousPlaceholderType = line.placeholderType;
  if (!line.name && line.withholdingSequenceId)
    return { placeholderType: 'given_by_sequence', previousPlaceholderType };
  if (line.name) return { placeholderType: 'given_by_name', previousPlaceholderType };
  return { placeholderType: 'not_defined', previousPlaceholderType };
}

/**
 * `_need_update_withholding_lines_placeholder`
 * (models/account_withholding_line.py:436-438): true when at least one line's
 * placeholder type changed since the last computation.
 */
export function needUpdatePlaceholders(
  lines: readonly Pick<PlaceholderLineValues, 'placeholderType' | 'previousPlaceholderType'>[],
): boolean {
  return (
    lines.length > 0 && lines.some((line) => line.previousPlaceholderType !== line.placeholderType)
  );
}

/** An `ir.sequence` as the placeholder computation reads it. */
export interface WithholdingSequence {
  /** `sequence.number_next_actual`. */
  readonly numberNextActual: number;
  /** `sequence.get_next_char(number)`. */
  getNextChar(number: number): string;
}

/** Resolves a sequence id to its record; the caller owns the database lookup. */
export type SequenceLookup = (sequenceId: number) => WithholdingSequence;

/** One line write done by `_update_placeholders`. */
export interface PlaceholderUpdate {
  readonly id: number;
  readonly placeholderValue: string | null;
  readonly previousPlaceholderType: PlaceholderType;
}

/**
 * `_update_placeholders` (models/account_withholding_line.py:270-287): lines
 * are taken in `id` order (the model's default order) and grouped by their
 * sequence when they are sequence-given; each group numbers its placeholders
 * from the sequence's next number in order. Every other line (named, without
 * sequence, not defined) gets no placeholder. The writes are returned in
 * Odoo's order instead of mutating records.
 */
export function updatePlaceholders(
  lines: readonly PlaceholderLineValues[],
  sequenceFor: SequenceLookup,
): readonly PlaceholderUpdate[] {
  const sorted = [...lines].sort((left, right) => left.id - right.id);
  const groups = new Map<number | null, PlaceholderLineValues[]>();
  for (const line of sorted) {
    const groupId =
      line.placeholderType === 'given_by_sequence' && isTruthyId(line.withholdingSequenceId)
        ? line.withholdingSequenceId
        : null;
    const group = groups.get(groupId);
    if (group) group.push(line);
    else groups.set(groupId, [line]);
  }

  const updates: PlaceholderUpdate[] = [];
  for (const [sequenceId, group] of groups) {
    if (sequenceId === null) {
      for (const line of group) {
        updates.push({
          id: line.id,
          placeholderValue: null,
          previousPlaceholderType: line.placeholderType,
        });
      }
      continue;
    }
    const sequence = sequenceFor(sequenceId);
    group.forEach((line, index) => {
      updates.push({
        id: line.id,
        placeholderValue: sequence.getNextChar(sequence.numberNextActual + index),
        previousPlaceholderType: line.placeholderType,
      });
    });
  }
  return updates;
}
