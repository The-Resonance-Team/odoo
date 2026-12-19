// Pure ports of event_booth_sale's event.booth.registration behavior.
// Source: odoo-old/addons/event_booth_sale/models/event_booth_registration.py
// (pinned 67611077d3ee):
//   _compute_contact_name  :29-33
//   _compute_contact_email :35-39
//   _compute_contact_phone :41-45
//   _get_fields_for_booth_confirmation :47-48
//   action_confirm         :50-57
//   _cancel_pending_registrations :59-84
// The ORM creates, writes, unlinks and message_post stay in the caller.

/** An empty contact value takes the partner's; a filled one is kept. */
function filledContactValue(current: string | null, partnerValue: string | null): string | null {
  return current || partnerValue || null;
}

/**
 * `_compute_contact_name` (event_booth_registration.py:29-33): an empty contact
 * name takes the partner's name (partner_id is related to the order partner).
 */
export function computeRegistrationContactName(
  contactName: string | null,
  partnerName: string | null,
): string | null {
  return filledContactValue(contactName, partnerName);
}

/**
 * `_compute_contact_email` (event_booth_registration.py:35-39): an empty
 * contact email takes the partner's email.
 */
export function computeRegistrationContactEmail(
  contactEmail: string | null,
  partnerEmail: string | null,
): string | null {
  return filledContactValue(contactEmail, partnerEmail);
}

/**
 * `_compute_contact_phone` (event_booth_registration.py:41-45): an empty
 * contact phone takes the partner's phone.
 */
export function computeRegistrationContactPhone(
  contactPhone: string | null,
  partnerPhone: string | null,
): string | null {
  return filledContactValue(contactPhone, partnerPhone);
}

/**
 * `_get_fields_for_booth_confirmation` (event_booth_registration.py:47-48):
 * the registration fields copied to the booth on confirmation.
 */
export const BOOTH_CONFIRMATION_FIELDS = [
  'sale_order_line_id',
  'partner_id',
  'contact_name',
  'contact_email',
  'contact_phone',
] as const;

/** One registration, reduced to the confirmation field values. */
export interface BoothRegistrationSource {
  readonly saleOrderLineId: bigint;
  readonly partnerId: bigint | null;
  readonly contactName: string | null;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
}

/** The values written on the booth by `action_confirm`. */
export interface BoothConfirmationValues {
  readonly sale_order_line_id: bigint;
  readonly partner_id: bigint | null;
  readonly contact_name: string | null;
  readonly contact_email: string | null;
  readonly contact_phone: string | null;
}

/**
 * `action_confirm` (event_booth_registration.py:50-57): the confirmation values
 * of one registration. A many2one is its id (False when empty, null here); a
 * char keeps its value.
 */
export function registrationConfirmationValues(
  source: BoothRegistrationSource,
): BoothConfirmationValues {
  return {
    sale_order_line_id: source.saleOrderLineId,
    partner_id: source.partnerId,
    contact_name: source.contactName,
    contact_email: source.contactEmail,
    contact_phone: source.contactPhone,
  };
}

/**
 * `markupsafe` escaping of a plain string interpolated in a Markup template:
 * `&`, `>`, `<`, `'` and `"` (in that replacement order).
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('>', '&gt;')
    .replaceAll('<', '&lt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * The message body of `_cancel_pending_registrations`
 * (event_booth_registration.py:60-65): the confirmation booths, escaped like
 * markupsafe escapes them inside the Markup template.
 */
export function buildBoothReservedMessage(boothDisplayNames: readonly string[]): string {
  const boothNames = boothDisplayNames
    .map((displayName) => `<li>${escapeHtml(displayName)}</li>`)
    .join('');
  return `<p>Your order has been cancelled because the following booths have been reserved: <ul>${boothNames}</ul></p>`;
}

/** One registration competing for a booth, as the cancellation search returns it. */
export interface PendingRegistration {
  readonly id: bigint;
  readonly eventBoothId: bigint;
  /** sale_order_line_id.order_id, null when the line has no order. */
  readonly saleOrderId: bigint | null;
  /** order.user_id.partner_id.ids of that order. */
  readonly orderUserIdPartnerIds: readonly bigint[];
}

/** One sale order to cancel, with the salesperson partner the message goes to. */
export interface OrderCancellation {
  readonly saleOrderId: bigint;
  readonly partnerIds: readonly bigint[];
}

export interface PendingRegistrationCancellationPlan {
  readonly messageBody: string;
  readonly orderCancellations: readonly OrderCancellation[];
  /** The other registrations Odoo unlinks after cancelling their orders. */
  readonly unlinkRegistrationIds: readonly bigint[];
}

export interface PendingRegistrationCancellationInput {
  /** The registrations being confirmed (self). */
  readonly confirmedRegistrationIds: readonly bigint[];
  /** self.event_booth_id.ids. */
  readonly confirmedBoothIds: readonly bigint[];
  /** self.event_booth_id display names, in recordset order. */
  readonly confirmedBoothDisplayNames: readonly string[];
  /** The candidate registrations, in search order. */
  readonly registrations: readonly PendingRegistration[];
}

/**
 * `_cancel_pending_registrations` (event_booth_registration.py:59-84): the
 * other registrations of the confirmed booths are unlinked, and each of their
 * sale orders is cancelled with the same message. The search, the
 * `message_post` and the `_action_cancel` are the caller's.
 */
export function planPendingRegistrationCancellation(
  input: PendingRegistrationCancellationInput,
): PendingRegistrationCancellationPlan {
  const confirmedIds = new Set(input.confirmedRegistrationIds);
  const confirmedBoothIds = new Set(input.confirmedBoothIds);
  const otherRegistrations = input.registrations.filter(
    (registration) =>
      confirmedBoothIds.has(registration.eventBoothId) && !confirmedIds.has(registration.id),
  );

  const orderCancellations: OrderCancellation[] = [];
  const seenOrderIds = new Set<bigint>();
  for (const registration of otherRegistrations) {
    if (registration.saleOrderId !== null && !seenOrderIds.has(registration.saleOrderId)) {
      seenOrderIds.add(registration.saleOrderId);
      orderCancellations.push({
        saleOrderId: registration.saleOrderId,
        partnerIds: registration.orderUserIdPartnerIds,
      });
    }
  }

  return {
    messageBody: buildBoothReservedMessage(input.confirmedBoothDisplayNames),
    orderCancellations,
    unlinkRegistrationIds: otherRegistrations.map((registration) => registration.id),
  };
}
