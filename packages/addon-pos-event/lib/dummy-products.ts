// Pure port of pos_event event_util.createDummyProductForEvents.
// Source: odoo-old/addons/pos_event/static/src/app/utils/event_util.js (pinned
// 67611077d3ee) :26-59. Model creates and record mutations stay in the
// caller; record references in link commands become their ids.

export interface DummyTicketProduct {
  readonly id: number;
  readonly posCategIds: readonly number[];
  readonly taxIds: readonly number[];
  readonly productTmplId: number | null;
}

export interface DummyEventTicket {
  readonly product: DummyTicketProduct | null;
}

export interface DummyEventSource {
  readonly id: number;
  readonly name: string;
  readonly eventTicketIds?: readonly DummyEventTicket[];
}

export interface DummyProductTemplate {
  readonly id: string;
  readonly availableInPos: true;
  readonly displayName: string;
  readonly name: string;
  readonly posCategIds: readonly (readonly ['link', number])[];
  readonly taxIds: readonly (readonly ['link', number])[];
  readonly eventId: number;
}

export interface DummyProductPlan {
  readonly products: DummyProductTemplate[];
  readonly disabledTemplateIds: number[];
}

/**
 * `createDummyProductForEvents` (:26-59): one `dummy_<event id>` product
 * template per event that has at least one ticket product, carrying the
 * linked category and tax ids, then disables the original ticket product
 * templates of those events.
 */
export function planDummyEventProducts(events: readonly DummyEventSource[]): DummyProductPlan {
  const products: DummyProductTemplate[] = [];
  const disabledTemplateIds: number[] = [];
  const disabled = new Set<number>();
  for (const event of events) {
    const tickets = event.eventTicketIds ?? [];
    const ticketsWithProduct = tickets.filter((ticket) => Boolean(ticket.product));
    if (ticketsWithProduct.length === 0) {
      continue;
    }
    const categIds = ticketsWithProduct.flatMap((ticket) => ticket.product?.posCategIds ?? []);
    const taxIds = ticketsWithProduct.flatMap((ticket) => ticket.product?.taxIds ?? []);
    products.push({
      id: `dummy_${event.id}`,
      availableInPos: true,
      displayName: event.name,
      name: event.name,
      posCategIds: categIds.map((categ) => ['link', categ] as const),
      taxIds: taxIds.map((tax) => ['link', tax] as const),
      eventId: event.id,
    });
    for (const ticket of tickets) {
      const tmplId = ticket.product?.productTmplId;
      if (tmplId != null && !disabled.has(tmplId)) {
        disabled.add(tmplId);
        disabledTemplateIds.push(tmplId);
      }
    }
  }
  return { products, disabledTemplateIds };
}
