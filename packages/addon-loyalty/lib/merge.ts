// Pure port of the partner-merge loyalty card plan of Odoo 20.
// Source: odoo-old/addons/loyalty/wizard/base_partner_merge.py (pinned
// 67611077d3ee):12-41. The read group, searches and writes stay in the
// caller; this returns what to merge.

import { computeIsNominative } from './program';
import type { ProgramType } from './program-types';

export interface MergeCard {
  readonly id: bigint;
  readonly programId: bigint;
  readonly programType: ProgramType;
  readonly appliesOn: 'current' | 'future' | 'both';
}

export interface MergeLoyaltyPlan {
  readonly programId: bigint;
  readonly finalCardId: bigint;
  readonly archivedCardIds: readonly bigint[];
  /** History lines of the archived cards, moved to the final card. */
  readonly movedHistoryCardIds: readonly bigint[];
}

/**
 * _merge_loyalty_cards (base_partner_merge.py:12-41): for the nominative
 * programs of the source partners, one card survives per program (the
 * destination partner's card when it exists, else the first), the others'
 * history moves to it, it takes the destination partner and they are
 * archived. Cards are grouped per program in first-seen order.
 */
export function planMergeLoyaltyCards(input: {
  readonly cards: readonly MergeCard[];
  readonly destinationCardIdByProgram: ReadonlyMap<bigint, bigint>;
}): MergeLoyaltyPlan[] {
  const grouped = new Map<bigint, bigint[]>();
  for (const card of input.cards) {
    if (
      !computeIsNominative({
        programType: card.programType,
        appliesOn: card.appliesOn,
      })
    ) {
      continue;
    }
    const ids = grouped.get(card.programId) ?? [];
    ids.push(card.id);
    grouped.set(card.programId, ids);
  }
  return [...grouped].map(([programId, cardIds]) => {
    const finalCardId = input.destinationCardIdByProgram.get(programId) ?? cardIds[0];
    const archivedCardIds = cardIds.filter((id) => id !== finalCardId);
    return {
      programId,
      finalCardId,
      archivedCardIds,
      movedHistoryCardIds: archivedCardIds,
    };
  });
}
