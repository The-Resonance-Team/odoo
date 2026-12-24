// Pure ports of the pos_event ticket configurator popup.
// Source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_configurator_popup/event_configurator_popup.js (pinned
// 67611077d3ee) :31-149. Translation, state proxy and dialog calls stay in
// the caller; messages are the English msgids.

export type Unlimited = 'unlimited';
export type TicketQuantityLimit = number | Unlimited;
export type TicketAvailabilityEntry = number | Readonly<Record<string, TicketQuantityLimit>>;
export type AvailabilityPerTicket = Readonly<Record<string, TicketAvailabilityEntry>>;

export interface SlotOrEventAvailabilityInput {
  readonly slotId: number | null | false | undefined;
  readonly slotAvailability: number | undefined;
  readonly eventSeatsAvailable: number;
  readonly unsyncedEventRegistrationCount: number;
}

/** The `slotOrEventAvailability` field of setup (:39-41). */
export function computeSlotOrEventAvailability(
  input: SlotOrEventAvailabilityInput,
): number | undefined {
  if (input.slotId) {
    return input.slotAvailability;
  }
  return Math.max(input.eventSeatsAvailable - input.unsyncedEventRegistrationCount, 0);
}

export interface TicketMaxQtyInput {
  readonly ticketId: number;
  readonly eventSeatsLimited: boolean;
  readonly slotId: number | null | false | undefined;
  readonly slotOrEventAvailability: number | undefined;
  readonly availabilityPerTicket: AvailabilityPerTicket;
}

/** `getTicketMaxQty` (:60-69). */
export function getTicketMaxQty(input: TicketMaxQtyInput): TicketQuantityLimit {
  const entry = input.availabilityPerTicket[String(input.ticketId)];
  if (typeof entry !== 'object' || entry === null) {
    return entry as number;
  }
  const ticketAvailability = entry[String(input.slotId)];
  if (ticketAvailability === 'unlimited') {
    return input.eventSeatsLimited ? (input.slotOrEventAvailability as number) : 'unlimited';
  }
  return Math.max(ticketAvailability, 0);
}

/** `getTicketRemainingQty` (:70-76). */
export function getTicketRemainingQty(
  maxTicketQty: TicketQuantityLimit,
  selectedQty: number,
): TicketQuantityLimit {
  if (maxTicketQty === 'unlimited') {
    return maxTicketQty;
  }
  return Math.max(maxTicketQty - selectedQty, 0);
}

export interface ConfiguratorTicketDates {
  readonly startSaleDatetime: Date | null;
  readonly endSaleDatetime: Date | null;
}

export interface TicketAvailabilityCheckInput {
  readonly ticket: ConfiguratorTicketDates;
  readonly ticketMaxQty: TicketQuantityLimit;
  readonly selectedQty: number;
  readonly now: Date;
}

/** `ticketIsAvailable` (:133-149): sale window then ticket quantity limit. */
export function ticketIsAvailable(input: TicketAvailabilityCheckInput): boolean {
  const { ticket, now } = input;
  const saleEnd = !ticket.endSaleDatetime || ticket.endSaleDatetime.getTime() > now.getTime();
  const saleStart = !ticket.startSaleDatetime || ticket.startSaleDatetime.getTime() < now.getTime();
  if (!saleStart || !saleEnd) {
    return false;
  }
  return (
    input.ticketMaxQty === 'unlimited' ||
    (input.ticketMaxQty > 0 && input.ticketMaxQty >= input.selectedQty)
  );
}

export interface ConfiguratorEvent {
  readonly name: string;
  readonly seatsLimited: boolean;
}

/** `dialogTitle` (:49-59): English msgid with the optional slot suffix. */
export function computeConfiguratorDialogTitle(input: {
  readonly event: ConfiguratorEvent;
  readonly slotId: number | null | false | undefined;
  readonly slotOrEventAvailability: number | undefined;
}): string {
  if (!input.event.seatsLimited) {
    return `Select tickets for ${input.event.name}`;
  }
  const suffix = input.slotId ? ' for this slot' : '';
  return (
    `Select tickets for ${input.event.name} (${input.slotOrEventAvailability} seats available` +
    `${suffix})`
  );
}

export interface ConfiguratorTicket extends ConfiguratorTicketDates {
  readonly id: number;
  readonly name: string;
  readonly productId: number;
}

export interface ConfiguratorConfirmInput {
  readonly event: ConfiguratorEvent;
  readonly slotId: number | null | false | undefined;
  readonly slotOrEventAvailability: number | undefined;
  readonly selected: Readonly<Record<string, { readonly qty: number }>>;
  readonly tickets: readonly ConfiguratorTicket[];
  readonly availabilityPerTicket: AvailabilityPerTicket;
  readonly now: Date;
}

export interface ConfiguratorAlert {
  readonly kind: 'alert';
  readonly title: string;
  readonly body: string;
}

export interface ConfiguratorPayloadItem {
  readonly productId: number;
  readonly ticketId: number;
  readonly qty: number;
}

export interface ConfiguratorPayload {
  readonly kind: 'payload';
  readonly payload: readonly ConfiguratorPayloadItem[];
}

export type ConfiguratorConfirmPlan = ConfiguratorAlert | ConfiguratorPayload;

/** `confirm` (:77-129): seat-limit alert, then ticket availability alerts, else payload. */
export function planConfiguratorConfirm(input: ConfiguratorConfirmInput): ConfiguratorConfirmPlan {
  const selection = Object.entries(input.selected);
  const totalTicketQuantity = selection.reduce((sum, [, state]) => sum + state.qty, 0);
  if (
    input.event.seatsLimited &&
    input.slotOrEventAvailability !== undefined &&
    totalTicketQuantity > input.slotOrEventAvailability
  ) {
    return {
      kind: 'alert',
      title: `${input.slotId ? 'Slot' : 'Event'} limit exceeded`,
      body:
        'You selected more tickets than available seats (max ' +
        `${input.slotOrEventAvailability}). Please select a smaller amount.`,
    };
  }

  const payload: ConfiguratorPayloadItem[] = [];
  for (const [ticketId, state] of selection) {
    if (state.qty <= 0) {
      continue;
    }
    const ticket = input.tickets.find((item) => String(item.id) === ticketId);
    if (!ticket) {
      continue;
    }
    const ticketMaxQty = getTicketMaxQty({
      ticketId: ticket.id,
      eventSeatsLimited: input.event.seatsLimited,
      slotId: input.slotId,
      slotOrEventAvailability: input.slotOrEventAvailability,
      availabilityPerTicket: input.availabilityPerTicket,
    });
    const available = ticketIsAvailable({
      ticket,
      ticketMaxQty,
      selectedQty: state.qty,
      now: input.now,
    });
    if (!available) {
      return {
        kind: 'alert',
        title: 'Ticket limit exceeded',
        body:
          `The selected ticket (${ticket.name}) is not available. ` +
          'Please select a different ticket.',
      };
    }
    payload.push({ productId: ticket.productId, ticketId: ticket.id, qty: state.qty });
  }
  return { kind: 'payload', payload };
}
