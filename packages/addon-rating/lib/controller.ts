// Port of the pure decisions of addons/rating/controllers/main.py (pinned
// 67611077d3ee): the happy/neutral/unhappy rate mapping and labels, the rate
// check and the partner access check. The routes, the token search, the
// record existence check and the rendering stay with the caller.

import { RatingError } from './errors';
import { RATING_HAPPY_VALUE, RATING_NEUTRAL_VALUE, RATING_UNHAPPY_VALUE } from './rating-data';

/** `MAPPED_RATES` (main.py:19-23): the 1/5/10 frontend scale to the 1/3/5 values. */
export const MAPPED_RATES: Readonly<Record<number, number>> = {
  1: RATING_UNHAPPY_VALUE,
  5: RATING_NEUTRAL_VALUE,
  10: RATING_HAPPY_VALUE,
};

/** The `rate_names` template values (main.py:55-59). */
export const RATING_RATE_NAMES: Readonly<Record<number, string>> = {
  [RATING_HAPPY_VALUE]: 'Happy',
  [RATING_NEUTRAL_VALUE]: 'Neutral',
  [RATING_UNHAPPY_VALUE]: 'Unhappy',
};

/**
 * The rate check of `action_open_rating`/`action_submit_rating`
 * (main.py:29-36, 69-76): only 1, 3 or 5 are accepted. Odoo raises ValueError
 * with a translated message; the port raises RatingError with the English one.
 */
export function checkRatingRate(rate: number): void {
  if (
    rate !== RATING_HAPPY_VALUE &&
    rate !== RATING_NEUTRAL_VALUE &&
    rate !== RATING_UNHAPPY_VALUE
  ) {
    throw new RatingError(
      'incorrect-rate',
      `Incorrect rating: should be ${RATING_UNHAPPY_VALUE}, ${RATING_NEUTRAL_VALUE} or ${RATING_HAPPY_VALUE} (received ${rate})`,
    );
  }
}

export interface PartnerRatingAccess {
  readonly isPublic: boolean;
  readonly userCommercialPartnerId: number | null;
  readonly ratingPartnerCommercialPartnerId: number | null;
}

/**
 * The invalid-partner decision (main.py:43-49): a signed-in user may rate only
 * when their commercial partner is the rating's commercial partner; public
 * users always pass.
 */
export function canPartnerRate(access: PartnerRatingAccess): boolean {
  return (
    access.isPublic || access.userCommercialPartnerId === access.ratingPartnerCommercialPartnerId
  );
}

/** `lang = rating.partner_id.lang or get_lang(...).code` (main.py:51, 84). */
export function ratingRequestLang(
  ratingPartnerLang: string | null | undefined,
  envLangCode: string,
): string {
  return ratingPartnerLang || envLangCode;
}
