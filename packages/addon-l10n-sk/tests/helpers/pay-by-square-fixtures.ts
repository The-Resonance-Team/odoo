import type { SkPayBySquareInput, SkQrPartnerBank } from '@odoo/addon-l10n-sk';

/** Shared fixtures of the PAY by square tests. */
export const EUR = { name: 'EUR', decimalPlaces: 2, rounding: 0.01 };

export const bank = (overrides: Partial<SkQrPartnerBank> = {}): SkQrPartnerBank => ({
  holderName: null,
  partnerName: 'SK Company',
  bankBic: 'FIOZSKBAXXX',
  accountNumber: 'SK72 8330 0000 0091 1111 1118',
  accountType: 'iban',
  countryCode: 'SK',
  ...overrides,
});

export const invoice = (overrides: Partial<SkPayBySquareInput> = {}): SkPayBySquareInput => ({
  bank: bank(),
  amount: 123.45,
  currency: EUR,
  dueDate: '2026-02-14',
  freeCommunication: 'INV/2026/00042',
  structuredCommunication: 'INV/2026/00042',
  ...overrides,
});

export const fields = (data: string): string[] => data.split('\t');

// Data models and reference codes from Odoo's
// tests/test_l10n_sk_qr_code.py:115-166 (the pay-by-square package vectors).
export const ODOO_QR_VECTORS: readonly [string, string][] = [
  [
    '\t1\t1\t1.00\tEUR\t20200705\t\t\t\t\t\t1\tSK7700000000000000000000\t\t0\t0\t\t\t',
    '000440007S3VT0DFSETNDU5J8KF4EI1MT7B3BBH3P91D830QDBA6IRPF97451V4U11PHMI423IDK7VVU5P800',
  ],
  [
    '\t1\t1\t1.00\tEUR\t20200705\t\t\t\t\t\t1\tSK7700000000000000000000\tFIOZSKBAXXX\t0\t0\t\t\t',
    '0004Q000DS03UHKLF59M2IK7FUCM3SBUK5FM62CCKLR4QOKAJSBPPL4ND4R66LSI1K92GURM0FH5E3DASNBTNAKASV94PB5VVU1BRO00',
  ],
  [
    '\t1\t1\t1.00\tEUR\t20200705\t11\t22\t33\t\t\t1\tSK7700000000000000000000\t\t0\t0\t\t\t',
    '0004G000EIUCQ7TO82O7GRAEMT06773UPLKOEC76BV3NBBNP7HPVSSJHUNVFBD7G6DAAMTDL4B8ND4D06QCNS7PHMPBVVVROGU000',
  ],
  [
    '\t1\t1\t1.00\tEUR\t20200705\t11\t22\t33\t\t\t1\tSK7700000000000000000000\t\t0\t0\tFoo\t\t',
    '0004M0006MISSBD0SBV1135OEDE05KA7IM2GBI0U0M5LHD5LIEP7D9CJO6T8GQDFUKCL7TOEGN8TDOVAJ2GL85IOEA8OV3O1AQOFVU3JKS00',
  ],
  [
    '\t1\t1\t1.00\tEUR\t20200705\t11\t22\t33\t\tmoney\t1\tSK7700000000000000000000\tFIOZSKBAXXX\t0\t0\tFoo\taddress 1\taddress 2',
    '0006Q0006GO7VIPNP2PPLDV1MO04PTB6C4OSM4KU3JKSDNJLJ0GBAT9GTI9DD7MFQKGMLI4RD7996S1K78MKT8S0F46HK5TF6A6GP881BBMM66JVFMBBSM9KQRM2TN2VRABUV7KFD22BFFIVVTFKO000',
  ],
];
