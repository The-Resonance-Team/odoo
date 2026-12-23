/**
 * Pure port of the POS data-loader field lists and domains of l10n_in_pos:
 * models/account_tax.py, models/pos_bill.py, models/pos_config.py,
 * models/pos_order_line.py, models/pos_payment_method.py,
 * models/product_template.py and models/res_company.py.
 *
 * `_load_pos_data_fields` returns the list of fields sent to the POS frontend;
 * only the Indian additions are ported (the superclass list is an input).
 */
import { andDomains, type Domain } from './domain';

/** `account.tax._load_pos_data_fields` (models/account_tax.py:8-11): always adds the GST type. */
export function accountTaxPosFields(base: readonly string[]): string[] {
  return [...base, 'l10n_in_gst_tax_type'];
}

/** `product.template._load_pos_data_fields` (models/product_template.py:10-14). */
export function productTemplatePosFields(
  base: readonly string[],
  countryCode: string | null,
): string[] {
  return countryCode === 'IN' ? [...base, 'l10n_in_hsn_code'] : [...base];
}

/** `res.company._load_pos_data_fields` (models/res_company.py:10-14). */
export function resCompanyPosFields(base: readonly string[], countryCode: string | null): string[] {
  return countryCode === 'IN' ? [...base, 'l10n_in_gst_registration_type'] : [...base];
}

/** `pos.order.line._load_pos_data_fields` (models/pos_order_line.py:21-25). */
export function posOrderLinePosFields(
  base: readonly string[],
  countryCode: string | null,
): string[] {
  return countryCode === 'IN' ? [...base, 'l10n_in_hsn_code'] : [...base];
}

/** `pos.payment.method._load_pos_data_fields` (models/pos_payment_method.py:25-29). */
export function posPaymentMethodPosFields(
  base: readonly string[],
  countryCode: string | null,
): string[] {
  return countryCode === 'IN' ? [...base, 'upi_identifier'] : [...base];
}

/**
 * `pos.config._is_quantities_set` (models/pos_config.py:7-8): a GST
 * registration type makes the quantities set regardless of the base answer.
 */
export function posConfigQuantitiesSet(
  gstRegistrationType: string | null,
  baseAnswer: boolean,
): boolean {
  return Boolean(gstRegistrationType) || baseAnswer;
}

/**
 * `pos.bill._load_pos_data_domain` (models/pos_bill.py:9-15): in India only
 * bills between 1 and 2000 are loaded, appended to the base domain.
 */
export function posBillDomain(base: Domain, countryCode: string | null): Domain {
  if (countryCode !== 'IN') {
    return base;
  }
  return andDomains(base, [
    ['value', '>=', 1.0],
    ['value', '<=', 2000.0],
  ]);
}

/** One QR payment icon as read from `ir.attachment`: id and relative local URL. */
export interface QrPaymentIcon {
  readonly id: number;
  readonly localUrl: string;
}

/** A `pos.payment.method` read row, as the loader receives it. */
export interface PosPaymentReadRecord {
  readonly id: number;
  readonly paymentMethodType: string;
}

/** A read row with the icons URL list the Indian loader adds (models/pos_payment_method.py:37). */
export type PosPaymentReadRecordWithIcons<T extends PosPaymentReadRecord> = T & {
  readonly _qr_payment_icon_urls?: readonly (readonly [number, string])[];
};

function splitUrl(url: string): {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
} {
  const match =
    /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(url);
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/** `_is_within_path` (odoo/tools/urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/** `urllib.parse.unquote(path, errors='strict')` (odoo/tools/urls.py:7-9). */
function unquote(path: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < path.length; index += 1) {
    const hex = path.slice(index + 1, index + 3);
    if (path[index] === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...encoder.encode(path[index] as string));
    }
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
}

/** `_contains_dot_segments` (odoo/tools/urls.py:7-10). */
function hasDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/** `e_path.lstrip('/\\\x00-\x20')` of urljoin (odoo/tools/urls.py:65). */
function stripLeadingPathCharacters(path: string): string {
  let index = 0;
  while (index < path.length) {
    const code = path.charCodeAt(index);
    if (path[index] !== '/' && path[index] !== '\\' && code > 0x20) {
      break;
    }
    index += 1;
  }
  return path.slice(index);
}

/**
 * `odoo.tools.urls.urljoin` (odoo/tools/urls.py:20-81), used by
 * `_load_pos_data_read` to build the icon URLs: keep the base scheme and host,
 * normalize duplicate slashes, merge the extra query/fragment and refuse dot
 * segments (after percent-decoding). An absolute extra URL is accepted only
 * when it has the base scheme/host and begins with the base path.
 */
export function joinUrl(base: string, extra: string): string {
  const baseUrl = splitUrl(base);
  const extraUrl = splitUrl(extra);
  let extraPath = extraUrl.path;
  if (extraUrl.scheme || extraUrl.netloc) {
    if (
      extraUrl.scheme !== baseUrl.scheme ||
      extraUrl.netloc !== baseUrl.netloc ||
      !isWithinPath(extraPath, baseUrl.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseUrl.path.length);
  }
  let path = baseUrl.path;
  if (extraPath) {
    path = `${path}/${stripLeadingPathCharacters(extraPath)}`;
  }
  path = path.replace(/\/+/g, '/');
  if (hasDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  const netloc = baseUrl.netloc ? `//${baseUrl.netloc}` : '';
  const scheme = baseUrl.scheme ? `${baseUrl.scheme}:` : '';
  const query = extraUrl.query ? `?${extraUrl.query}` : '';
  const fragment = extraUrl.fragment ? `#${extraUrl.fragment}` : '';
  return `${scheme}${netloc}${path}${query}${fragment}`;
}

/**
 * `pos.payment.method._load_pos_data_read`
 * (l10n_in_pos/models/pos_payment_method.py:32-38): for every bank QR payment
 * method, add `_qr_payment_icon_urls` as `[icon id, absolute icon URL]` pairs.
 * `iconsByPaymentMethod` resolves `qr_payment_icon_ids` of one method.
 */
export function posPaymentMethodRead<T extends PosPaymentReadRecord>(
  records: readonly T[],
  iconsByPaymentMethod: (paymentMethodId: number) => readonly QrPaymentIcon[],
  baseUrl: string,
): readonly PosPaymentReadRecordWithIcons<T>[] {
  return records.map((record) => {
    if (record.paymentMethodType !== 'bank_qr_code') {
      return record;
    }
    const icons = iconsByPaymentMethod(record.id);
    return {
      ...record,
      _qr_payment_icon_urls: icons.map(
        (icon) => [icon.id, joinUrl(baseUrl, icon.localUrl)] as const,
      ),
    };
  });
}
