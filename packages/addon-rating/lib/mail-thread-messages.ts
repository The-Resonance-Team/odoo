// Port of the message create/update rating plans of
// addons/rating/models/mail_thread.py (pinned 67611077d3ee): stripping the
// rating keys from the message values, creating or linking a rating from a
// posted message, and the rating update/unlink decision of
// _message_update_content. The ORM create/write/unlink and the
// html2plaintext conversion stay with the caller.

export interface MessageCreateInput {
  readonly ratingValue?: number | null;
  readonly ratingId?: number | null;
  readonly [key: string]: unknown;
}

export interface MessageCreateSplit {
  readonly innerValues: Record<string, unknown>;
  readonly ratingValue: number | null | undefined;
  readonly ratingId: number | null | undefined;
}

/**
 * `_message_create` first half (mail_thread.py:168-176): strip the rating keys
 * from the message values, keeping them for the rating side.
 */
export function splitMessageCreateValues(
  valuesList: readonly MessageCreateInput[],
): MessageCreateSplit[] {
  return valuesList.map((values) => {
    const innerValues: Record<string, unknown> = { ...values };
    delete innerValues.ratingId;
    delete innerValues.ratingValue;
    return { innerValues, ratingValue: values.ratingValue, ratingId: values.ratingId };
  });
}

export interface RatingMessageValues {
  readonly rating: number;
  readonly feedback: string;
  readonly resModel: string;
  readonly resId: number;
  readonly consumed: true;
  readonly partnerId: number;
  readonly messageId?: number;
}

export interface RatedMessagePlan {
  readonly createValues: RatingMessageValues | null;
  readonly linkRatingId: number | null;
}

/**
 * `_message_create` second half (mail_thread.py:178-206): a rating_value creates
 * a consumed rating (linked to the message when the author is the current
 * partner); a rating_id is linked back when its partner, model and res_id match.
 * The html2plaintext of the body stays with the caller (`bodyPlaintext`).
 */
export function planRatedMessageValues(input: {
  readonly message: {
    readonly id: number;
    readonly resId: number;
    readonly model: string;
    readonly authorId: number | null;
    readonly bodyPlaintext: string;
  };
  readonly originalValues: {
    readonly ratingValue?: number | null;
    readonly ratingId?: number | null;
  };
  readonly userPartnerId: number;
  readonly ratingById?: {
    readonly id: number;
    readonly partnerId: number | null;
    readonly resModel: string | null;
    readonly resId: number | null;
  } | null;
}): RatedMessagePlan {
  const { message, originalValues } = input;
  if (originalValues.ratingValue) {
    return {
      createValues: {
        rating: Number(originalValues.ratingValue),
        feedback: message.bodyPlaintext,
        resModel: message.model,
        resId: message.resId,
        consumed: true,
        partnerId: input.userPartnerId,
        ...(message.authorId === input.userPartnerId ? { messageId: message.id } : {}),
      },
      linkRatingId: null,
    };
  }
  if (originalValues.ratingId) {
    const rating = input.ratingById;
    if (
      rating &&
      rating.partnerId &&
      message.authorId === rating.partnerId &&
      rating.resModel === message.model &&
      rating.resId === message.resId
    ) {
      return { createValues: null, linkRatingId: rating.id };
    }
  }
  return { createValues: null, linkRatingId: null };
}

export interface MessageUpdateContentPlan {
  readonly setRating: {
    readonly ratingId: number;
    readonly rating: number;
    readonly feedback: string;
  } | null;
  readonly unlinkRatingIds: readonly number[];
}

/**
 * `_message_update_content` (mail_thread.py:211-219): a truthy rating_value
 * updates the message rating and its plaintext feedback; exactly False detaches
 * and unlinks the ratings; then the normal content update runs in the caller.
 */
export function planMessageUpdateContent(input: {
  readonly ratingValue?: number | boolean | null;
  readonly ratingId: number | null;
  readonly ratingIds: readonly number[];
  readonly bodyPlaintext: string;
}): MessageUpdateContentPlan {
  if (input.ratingValue) {
    if (input.ratingId === null) return { setRating: null, unlinkRatingIds: [] };
    return {
      setRating: {
        ratingId: input.ratingId,
        rating: Number(input.ratingValue),
        feedback: input.bodyPlaintext,
      },
      unlinkRatingIds: [],
    };
  }
  if (input.ratingValue === false) {
    return { setRating: null, unlinkRatingIds: [...input.ratingIds] };
  }
  return { setRating: null, unlinkRatingIds: [] };
}
