// Pure port of event_booth_sale's sale.order.line _update_event_booths.
// Source: odoo-old/addons/event_booth_sale/models/sale_order_line.py (pinned
// 67611077d3ee):78-89. It is called on confirmation (sale_order.py:24-34) and
// on invoice payment (account_move.py:10-15). The writes, the registration
// confirmation and its cancellations stay in the caller.

/** One pending event.booth of a sale order line. */
export interface PendingBooth {
  readonly id: bigint;
  readonly displayName: string;
  /** event.booth.is_available, i.e. state is available. */
  readonly isAvailable: boolean;
}

/** One sale order line, reduced to what the update reads. */
export interface EventBoothUpdateLine {
  readonly serviceTracking: string | null;
  readonly pendingBooths: readonly PendingBooth[];
  /** event_booth_ids.ids before the update. */
  readonly confirmedBoothIds: readonly bigint[];
  /** event_booth_registration_ids.ids. */
  readonly registrationIds: readonly bigint[];
}

export interface EventBoothUpdatePlan {
  /** The ValidationError message, or null. When set, nothing is applied. */
  readonly error: string | null;
  /** Registrations whose action_confirm the caller runs. */
  readonly confirmRegistrationIds: readonly bigint[];
  /** Booths whose action_set_paid the caller runs when set_paid is true. */
  readonly paidBoothIds: readonly bigint[];
}

/**
 * `_update_event_booths` (sale_order_line.py:78-89): for each event-booth line
 * with pending booths and no confirmed booth, an unavailable pending booth is
 * an error listing every unavailable one, otherwise its registrations are
 * confirmed; then, when set_paid, the booths now linked to the line are marked
 * paid. Odoo raises at the first error, so the plan stops there.
 */
export function planEventBoothUpdate(
  lines: readonly EventBoothUpdateLine[],
  setPaid = false,
): EventBoothUpdatePlan {
  const confirmRegistrationIds: bigint[] = [];
  const paidBoothIds: bigint[] = [];

  for (const line of lines) {
    if (line.serviceTracking !== 'event_booth') continue;

    let effectiveConfirmedIds = line.confirmedBoothIds;
    if (line.pendingBooths.length > 0 && line.confirmedBoothIds.length === 0) {
      const unavailable = line.pendingBooths.filter((booth) => !booth.isAvailable);
      if (unavailable.length > 0) {
        const names = unavailable.map((booth) => `\n\t- ${booth.displayName}`).join('');
        return {
          error: `The following booths are unavailable, please remove them to continue : ${names}`,
          confirmRegistrationIds,
          paidBoothIds,
        };
      }
      confirmRegistrationIds.push(...line.registrationIds);
      effectiveConfirmedIds = line.pendingBooths.map((booth) => booth.id);
    }

    if (effectiveConfirmedIds.length > 0 && setPaid) {
      paidBoothIds.push(...effectiveConfirmedIds);
    }
  }

  return { error: null, confirmRegistrationIds, paidBoothIds };
}
