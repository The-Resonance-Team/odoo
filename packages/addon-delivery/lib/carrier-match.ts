// Pure ports of delivery.carrier matching and tag validation.
// Source: odoo-old/addons/delivery/models/delivery_carrier.py (pinned
// 67611077d3ee):
//   _check_tags             :194-204
//   _is_available_for_order :258-267
//   available_carriers      :269-271
//   _match                  :272-281
//   _match_address          :282-295
//   _match_must_have_tags   :296-307
//   _match_excluded_tags    :308-317
//   _match_weight           :318-333
//   _match_volume           :334-349
// Recordsets, searches and the UserError machinery stay in the caller: these
// functions take plain ids and values and return the decision.

/** The carrier fields the matching methods read. */
export interface DeliveryCarrierRestrictions {
  readonly deliveryType?: string | false | null;
  readonly countryIds?: readonly bigint[];
  readonly stateIds?: readonly bigint[];
  /** delivery.zip.prefix names, stored upper-case (delivery_zip_prefix.py:15-26). */
  readonly zipPrefixes?: readonly string[];
  readonly mustHaveTagIds?: readonly bigint[];
  readonly excludedTagIds?: readonly bigint[];
  readonly maxWeight?: number;
  readonly maxVolume?: number;
}

/** The partner fields _match_address reads. */
export interface CarrierPartner {
  readonly countryId?: bigint | null;
  readonly stateId?: bigint | null;
  readonly zip?: string | null;
}

/** One sale order line or stock move, with the product values the matches read. */
export interface CarrierSourceLine {
  /** product.weight; Odoo False counts as 0. */
  readonly productWeight?: number | null;
  /** product.volume; Odoo False counts as 0. */
  readonly productVolume?: number | null;
  /** line.product_qty or move.product_qty, already converted to the product UoM. */
  readonly productQty: number;
  /** product.all_product_tag_ids. */
  readonly productTagIds?: readonly bigint[];
}

export interface CarrierSource {
  /** "sale.order" or "stock.picking"; anything else raises like Odoo. */
  readonly kind: string;
  readonly lines: readonly CarrierSourceLine[];
}

function includesId(ids: readonly bigint[] | undefined, id: bigint | null | undefined): boolean {
  return id != null && (ids ?? []).includes(id);
}

/** Python `not value` for the float restriction fields: 0 is unset, NaN is set. */
function isUnset(value: number | undefined): boolean {
  return value === undefined || value === 0;
}

/**
 * _check_tags (:194-204): a carrier cannot list the same tag as both must-have
 * and excluded. Odoo raises UserError; this throws the same English message.
 */
export function checkCarrierTags(input: {
  readonly name: string;
  readonly mustHaveTagIds?: readonly bigint[];
  readonly excludedTagIds?: readonly bigint[];
}): void {
  const excluded = input.excludedTagIds ?? [];
  const overlap = (input.mustHaveTagIds ?? []).filter((id) => excluded.includes(id));
  if (overlap.length > 0) {
    throw new Error(
      `Delivery method ${input.name} cannot have the same tag in both Must Have Tags and Excluded Tags.`,
    );
  }
}

/**
 * The regex of _match_address (:291): each prefix is anchored with ^ and the
 * alternatives are joined with |, then matched (at the start) against the
 * upper-cased partner zip. A prefix may use regular-expression syntax, e.g.
 * "100$" matches only "100" and not "1000".
 */
export function matchZipPrefixes(prefixes: readonly string[], zip: string): boolean {
  const pattern = prefixes.map((prefix) => `^${prefix}`).join('|');
  return new RegExp(pattern).test(zip.toUpperCase());
}

/** _match_address (:282-295): country, then state, then zip prefixes. */
export function matchCarrierAddress(
  carrier: DeliveryCarrierRestrictions,
  partner: CarrierPartner,
): boolean {
  if ((carrier.countryIds?.length ?? 0) > 0 && !includesId(carrier.countryIds, partner.countryId)) {
    return false;
  }
  if ((carrier.stateIds?.length ?? 0) > 0 && !includesId(carrier.stateIds, partner.stateId)) {
    return false;
  }
  const zipPrefixes = carrier.zipPrefixes ?? [];
  if (zipPrefixes.length > 0) {
    if (!partner.zip) return false;
    if (!matchZipPrefixes(zipPrefixes, partner.zip)) return false;
  }
  return true;
}

function sourceTagIds(source: CarrierSource): bigint[] {
  if (source.kind !== 'sale.order' && source.kind !== 'stock.picking') {
    throw new Error('Invalid source document type');
  }
  const tags: bigint[] = [];
  for (const line of source.lines) tags.push(...(line.productTagIds ?? []));
  return tags;
}

/** _match_must_have_tags (:296-307): no requirement, or one tag is present. */
export function matchCarrierMustHaveTags(
  carrier: DeliveryCarrierRestrictions,
  source: CarrierSource,
): boolean {
  // Odoo resolves the products (and raises on a bad source) before testing the tags.
  const tags = sourceTagIds(source);
  const required = carrier.mustHaveTagIds ?? [];
  if (required.length === 0) return true;
  return required.some((id) => tags.includes(id));
}

/** _match_excluded_tags (:308-317): no excluded tag is present. */
export function matchCarrierExcludedTags(
  carrier: DeliveryCarrierRestrictions,
  source: CarrierSource,
): boolean {
  const excluded = carrier.excludedTagIds ?? [];
  const tags = sourceTagIds(source);
  return !excluded.some((id) => tags.includes(id));
}

function totalWeight(source: CarrierSource): number {
  if (source.kind !== 'sale.order' && source.kind !== 'stock.picking') {
    throw new Error('Invalid source document type');
  }
  return source.lines.reduce(
    (total, line) => total + (line.productWeight ?? 0) * line.productQty,
    0,
  );
}

function totalVolume(source: CarrierSource): number {
  if (source.kind !== 'sale.order' && source.kind !== 'stock.picking') {
    throw new Error('Invalid source document type');
  }
  return source.lines.reduce(
    (total, line) => total + (line.productVolume ?? 0) * line.productQty,
    0,
  );
}

/** _match_weight (:318-333): an unset maximum matches, otherwise the total weight must fit. */
export function matchCarrierWeight(
  carrier: DeliveryCarrierRestrictions,
  source: CarrierSource,
): boolean {
  if (isUnset(carrier.maxWeight)) return true;
  return totalWeight(source) <= (carrier.maxWeight as number);
}

/** _match_volume (:334-349): an unset maximum matches, otherwise the total volume must fit. */
export function matchCarrierVolume(
  carrier: DeliveryCarrierRestrictions,
  source: CarrierSource,
): boolean {
  if (isUnset(carrier.maxVolume)) return true;
  return totalVolume(source) <= (carrier.maxVolume as number);
}

/** _match (:272-281): address, must-have tags, excluded tags, weight, volume. */
export function matchCarrier(
  carrier: DeliveryCarrierRestrictions,
  partner: CarrierPartner,
  source: CarrierSource,
): boolean {
  return (
    matchCarrierAddress(carrier, partner) &&
    matchCarrierMustHaveTags(carrier, source) &&
    matchCarrierExcludedTags(carrier, source) &&
    matchCarrierWeight(carrier, source) &&
    matchCarrierVolume(carrier, source)
  );
}

/** available_carriers (:269-271): the carriers whose _match holds. */
export function filterAvailableCarriers<T extends DeliveryCarrierRestrictions>(
  carriers: readonly T[],
  partner: CarrierPartner,
  source: CarrierSource,
): T[] {
  return carriers.filter((carrier) => matchCarrier(carrier, partner, source));
}

/**
 * _is_available_for_order (:258-267): the match must hold; a rule-based
 * carrier additionally needs a successful rate. `rateShipment` is Odoo's
 * rate_shipment(order) and returns its result dict.
 */
export function isCarrierAvailableForOrder(input: {
  readonly carrier: DeliveryCarrierRestrictions;
  readonly partner: CarrierPartner;
  readonly source: CarrierSource;
  readonly rateShipment: () => { readonly success: boolean };
}): boolean {
  if (!matchCarrier(input.carrier, input.partner, input.source)) return false;
  if (input.carrier.deliveryType === 'base_on_rule') return input.rateShipment().success;
  return true;
}
