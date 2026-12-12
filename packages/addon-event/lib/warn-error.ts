// Pure port of event.mail._warn_error.
// Source: odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _warn_error :397-455
// The message post, the partner notification and the error datetime write
// stay in the caller. Markupsafe semantics are kept: plain pieces are
// escaped, the template link and the <br/> markers are markup.

import { formatNaiveDatetime, truncateMicroseconds } from './dates';
import type { IntervalType } from './event-mail-schedule';

export interface PartnerRef {
  readonly id: number;
  readonly active: boolean;
}

/** The exception's cause, classified like Odoo's hasattr/isinstance checks (:419-434). */
export type WarnErrorCause =
  | { readonly kind: 'qweb-attribute-error'; readonly error: string }
  | { readonly kind: 'qweb-error'; readonly qweb: string }
  | { readonly kind: 'other'; readonly message: string };

export interface WarnErrorInput {
  readonly lastErrorDatetime: Date | null;
  /** `cr.now().replace(microsecond=0)`. */
  readonly now: Date;
  readonly intervalType: IntervalType;
  readonly scheduledDate: Date | null;
  readonly eventName: string;
  readonly template: {
    readonly model: string;
    readonly id: number;
    readonly displayName: string;
    /** `template.write_uid.partner_id`. */
    readonly writeUidPartner: PartnerRef | null;
  };
  readonly organizer: PartnerRef | null;
  /** `event.user_id.partner_id`. */
  readonly userPartner: PartnerRef | null;
  readonly baseUrl: string;
  readonly cause: WarnErrorCause;
}

export interface WarnErrorPlan {
  /** The chatter body, as Markup. */
  readonly body: string;
  /** Active recipients, organizer then user then template owner, deduplicated. */
  readonly partnerIds: number[];
  readonly errorDatetime: Date;
}

/** markupsafe.escape for a plain string. */
function escapeMarkup(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&#34;')
    .replaceAll("'", '&#39;');
}

function unionPartners(
  ...groups: readonly (readonly PartnerRef[] | PartnerRef | null)[]
): PartnerRef[] {
  const seen = new Set<number>();
  const partners: PartnerRef[] = [];
  for (const group of groups) {
    if (!group) {
      continue;
    }
    for (const partner of Array.isArray(group) ? group : [group]) {
      if (!seen.has(partner.id)) {
        seen.add(partner.id);
        partners.push(partner);
      }
    }
  }
  return partners;
}

/**
 * `_warn_error` (:397-455): null while the last error is less than an hour old,
 * otherwise the body, the recipients and the new error datetime.
 */
export function planWarnError(input: WarnErrorInput): WarnErrorPlan | null {
  const now = truncateMicroseconds(input.now);
  if (input.lastErrorDatetime && input.lastErrorDatetime.getTime() >= now.getTime() - 3_600_000) {
    return null;
  }
  const scheduledDate = input.intervalType === 'after_sub' ? now : input.scheduledDate;
  const scheduledLabel = scheduledDate ? formatNaiveDatetime(scheduledDate) : 'False';
  const bodyContent = `Communication for ${input.eventName} scheduled on ${scheduledLabel} failed.`;

  const templateLink =
    `<a href="${escapeMarkup(`${input.baseUrl}/odoo/${input.template.model}/${input.template.id}`)}">` +
    `${escapeMarkup(input.template.displayName)} (${input.template.id})</a>`;

  let sourceContent: string;
  let errorMessage: string;
  if (input.cause.kind === 'qweb-attribute-error') {
    sourceContent = `This is due to an error in template ${templateLink}.`;
    errorMessage = `There is an issue with dynamic placeholder. Actual error received is: <br/>${escapeMarkup(input.cause.error)}.`;
  } else if (input.cause.kind === 'qweb-error') {
    sourceContent = `This is due to an error in template ${templateLink}.`;
    errorMessage = `Rendering of template failed with error: <br/>${escapeMarkup(input.cause.qweb)}.`;
  } else {
    sourceContent = `This may be linked to template ${templateLink}.`;
    errorMessage = escapeMarkup(`It failed with error ${input.cause.message}.`);
  }

  const body = `<p>${escapeMarkup(bodyContent)} ${sourceContent}<br /><br />${errorMessage}</p>`;
  const partnerIds = unionPartners(
    input.organizer,
    input.userPartner,
    input.template.writeUidPartner,
  )
    .filter((partner) => partner.active)
    .map((partner) => partner.id);

  return { body, partnerIds, errorDatetime: now };
}
