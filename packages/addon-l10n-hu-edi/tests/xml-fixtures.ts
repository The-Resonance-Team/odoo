import { readFileSync } from 'node:fs';

import type { HuXmlCompany, HuXmlInvoice, HuXmlParty, HuXmlTax } from '@odoo/addon-l10n-hu-edi';

// Shared data for the NAV invoice XML tests. Values mirror
// odoo-old/addons/l10n_hu_edi/tests/common.py (Odoo 20) and the expected XML
// files under tests/fixtures/ are copied from
// odoo-old/addons/l10n_hu_edi/tests/invoice_xmls/.

export const HUF = { name: 'HUF', decimalPlaces: 2 } as const;

export const companyParty: HuXmlParty = {
  name: 'company_1_data',
  countryCode: 'HU',
  vat: '27725414-2-13',
  zip: '1073',
  city: 'Budapest',
  street: 'Akácfa utca 74.',
  bankAccounts: [{ accountType: 'iban', accountNumber: 'HU0123456789' }],
};

export const company: HuXmlCompany = {
  partner: companyParty,
  currencyName: 'HUF',
  currencyIsHuf: true,
  taxRegime: null,
};

export const customer: HuXmlParty = {
  name: 'Magyar Vevő Kft.',
  isCompany: true,
  countryCode: 'HU',
  vat: '14933477-2-13',
  zip: '4000',
  city: 'Debrecen',
  street: 'Alkotmány utca 11.',
  bankAccounts: [{ accountType: 'iban', accountNumber: 'HU6666666666' }],
};

export const tax27: HuXmlTax = { id: 1, amount: 27, taxType: 'VAT', reason: '' };
export const tax18: HuXmlTax = { id: 2, amount: 18, taxType: 'VAT', reason: '' };
export const taxAam: HuXmlTax = { id: 3, amount: 0, taxType: 'AAM', reason: 'AAM Tax exempt' };
export const taxAtk: HuXmlTax = {
  id: 4,
  amount: 0,
  taxType: 'ATK',
  reason: 'ATK Outside the scope of VAT - VAT tv.2-3.§',
};

export function baseInvoice(overrides: Partial<HuXmlInvoice> = {}): HuXmlInvoice {
  return {
    name: 'INV/2024/00001',
    moveType: 'out_invoice',
    invoiceDate: '2024-02-01',
    deliveryDate: '2024-02-01',
    invoiceDateDue: '2024-02-01',
    chainIndex: -1,
    paymentMode: null,
    currency: HUF,
    company,
    partner: customer,
    partnerBank: null,
    lines: [],
    taxLines: [],
    amountTotalInCurrencySigned: 0,
    amountTotalSigned: 0,
    exchangeRate: 1,
    hufCurrency: HUF,
    ...overrides,
  };
}

export function expectedXml(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

/**
 * Canonical XML token list: attributes sorted, self-closing tags expanded,
 * whitespace-only text dropped and character references decoded. Two documents
 * with the same tokens are the same XML tree.
 */
export function canonicalXml(xml: string): string[] {
  const tokens: string[] = [];
  const source = xml.replace(/<\?xml[^?]*\?>/, '');
  for (const chunk of source.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (!chunk.startsWith('<')) {
      const text = decodeEntities(chunk).trim();
      if (text) tokens.push(text);
      continue;
    }
    const isClose = chunk.startsWith('</');
    const isSelfClose = chunk.endsWith('/>');
    const inner = chunk.slice(isClose ? 2 : 1, chunk.length - (isSelfClose ? 2 : 1)).trim();
    const name = inner.split(/\s+/)[0] ?? '';
    if (isClose) {
      tokens.push(`</${name}>`);
      continue;
    }
    const attrs = [...inner.matchAll(/([^\s=]+)="([^"]*)"/g)]
      .map(([, key, value]) => `${key}=${decodeEntities(value ?? '')}`)
      .sort();
    tokens.push(`<${name}${attrs.length ? ` ${attrs.join(' ')}` : ''}>`);
    if (isSelfClose) tokens.push(`</${name}>`);
  }
  return tokens;
}
