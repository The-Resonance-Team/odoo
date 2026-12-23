// Pure port of link.tracker.code._get_random_code_strings
// (addons/link_tracker/models/link_tracker.py:358-371).
// Randomness and the uniqueness search are supplied by the caller.

import { LINK_TRACKER_MIN_CODE_LENGTH } from './fields';

export interface RandomCodeSource {
  /** `n` random strings of `size` characters from ascii letters and digits. */
  generate(size: number, count: number): readonly string[];
  /** `search_count([('code', 'in', codes)], limit=1) > 0`. */
  exists(codes: readonly string[]): boolean;
}

/**
 * Start at three characters; grow the code by one while the propositions
 * contain duplicates or one already exists. The source owns randomness and the
 * database lookup, so the growth rule is deterministic and testable.
 */
export function getRandomCodeStrings(count: number, source: RandomCodeSource): string[] {
  let size = LINK_TRACKER_MIN_CODE_LENGTH;
  for (;;) {
    const propositions = [...source.generate(size, count)];
    if (propositions.length !== count) {
      throw new RangeError(
        `Random code source returned ${propositions.length} codes, expected ${count}`,
      );
    }
    if (new Set(propositions).size !== count || source.exists(propositions)) {
      size += 1;
    } else {
      return propositions;
    }
  }
}
