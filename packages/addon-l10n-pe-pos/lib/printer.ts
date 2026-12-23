/**
 * Receipt printer decisions from
 * l10n_pe_pos/static/src/app/utils/printer/generate_printer_data.js:4-28.
 */

/** Identifier metadata the POS sends with the partner. */
export interface AdditionalIdentifierMetadata {
  readonly label?: string | null;
  readonly sequence?: number | null;
}

/** The partner values the printer patch reads (Odoo's Char is false when unset). */
export interface PrinterPartner {
  readonly vat?: string | false | null;
  readonly additional_identifiers?: Readonly<Record<string, string>> | null;
  readonly available_additional_identifiers_metadata?: Readonly<
    Record<string, AdditionalIdentifierMetadata>
  > | null;
}

/** Receipt data as the printer patch sees it. */
export interface PrinterReceiptData {
  readonly partner?: Readonly<Record<string, unknown>>;
  readonly extra_data: Readonly<Record<string, unknown>>;
  readonly [key: string]: unknown;
}

/** The identifier the printer picks: its key and value. */
export interface SelectedIdentifier {
  readonly key: string;
  readonly value: string;
}

/**
 * The selection of generate_printer_data.js:11-20: the partner VAT is treated
 * as PE_RUC and every identifier is ordered by its metadata sequence (missing
 * sequence sorts as 100). Ties keep insertion order, matching JavaScript's
 * stable sort. Returns null when the winning value is empty or there is none.
 */
export function selectReceiptIdentifier(partner: PrinterPartner): SelectedIdentifier | null {
  const metadata = partner.available_additional_identifiers_metadata ?? {};
  const identifiers: [string, string][] = Object.entries(partner.additional_identifiers ?? {});
  if (partner.vat) {
    identifiers.unshift(['PE_RUC', partner.vat]);
  }
  const [selected] = identifiers
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        (metadata[a.entry[0]]?.sequence ?? 100) - (metadata[b.entry[0]]?.sequence ?? 100) ||
        a.index - b.index,
    );
  if (!selected) {
    return null;
  }
  const [key, value] = selected.entry;
  return value ? { key, value } : null;
}

/**
 * `generateReceiptData` (generate_printer_data.js:5-28): for a Peruvian
 * fiscal company with a partner, the selected identifier replaces the receipt
 * VAT and its metadata label is added to the extra data. Returns the input
 * unchanged when the guard fails or no identifier has a value.
 */
export function applyReceiptIdentifierFromMetadata(
  data: PrinterReceiptData,
  partner: PrinterPartner | null | undefined,
  fiscalCountryCode: string | null | undefined,
): PrinterReceiptData {
  if (fiscalCountryCode !== 'PE' || !partner) {
    return data;
  }
  const selected = selectReceiptIdentifier(partner);
  if (!selected) {
    return data;
  }
  const next: PrinterReceiptData = {
    ...data,
    partner: { ...data.partner, vat: selected.value },
  };
  const label = (partner.available_additional_identifiers_metadata ?? {})[selected.key]?.label;
  if (label) {
    return { ...next, extra_data: { ...data.extra_data, partner_vat_label: label } };
  }
  return next;
}
