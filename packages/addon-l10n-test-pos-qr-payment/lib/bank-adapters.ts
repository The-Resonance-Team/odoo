// Adapters from the POS bank values to the country QR packages' inputs.
//
// The Odoo methods behind them are res.partner.bank fields read by
// account_qr_code_emv, account_qr_code_sepa, l10n_ch, l10n_hk and l10n_br
// (Odoo 20 @ 67611077d3ee); lib/qr-value.ts documents the call sites.
// Plain values only: no recordsets.

import type { EmvBank } from '@odoo/addon-account-qr-code-emv';
import type { SepaBank } from '@odoo/addon-account-qr-code-sepa';
import type { BrBank } from '@odoo/addon-l10n-br';
import type { SwissQrCreditor, SwissQrDebtor } from '@odoo/addon-l10n-ch';
import type { HkPartnerBank } from '@odoo/addon-l10n-hk';

import type { PosQrBank, PosQrPartner } from './types';

export function emvBank(bank: PosQrBank): EmvBank {
  return {
    countryCode: bank.countryCode,
    accountNumber: bank.accountNumber,
    partner: bank.partner ? { name: bank.partner.name, city: bank.partner.city ?? null } : null,
    includeReference: bank.includeReference,
    proxyType: bank.proxyType,
    proxyValue: bank.proxyValue,
  };
}

export function hkBank(bank: PosQrBank): HkPartnerBank {
  return {
    ...emvBank(bank),
    proxyType: bank.proxyType ?? null,
    proxyValue: bank.proxyValue ?? null,
    includeReference: bank.includeReference ?? false,
  };
}

export function brBank(bank: PosQrBank): BrBank {
  return { ...emvBank(bank), displayName: bank.displayName };
}

export function sepaBank(bank: PosQrBank): SepaBank {
  return {
    bankBic: bank.bankBic ?? null,
    holderName: bank.holderName ?? null,
    partnerName: bank.partner?.name ?? null,
    sanitizedAccountNumber: bank.sanitizedAccountNumber ?? null,
    accountType: bank.accountType ?? null,
  };
}

export function swissCreditor(bank: PosQrBank): SwissQrCreditor {
  return {
    iban: bank.sanitizedAccountNumber ?? bank.accountNumber,
    qrIban: bank.qrIban,
    holderName: bank.holderName,
    name: bank.partner?.name,
    street: bank.partner?.street,
    street2: bank.partner?.street2,
    zip: bank.partner?.zip,
    city: bank.partner?.city,
    countryCode: bank.partner?.countryCode,
  };
}

export function swissDebtor(partner: PosQrPartner | null | undefined): SwissQrDebtor {
  return {
    name: partner?.name ?? '',
    street: partner?.street,
    street2: partner?.street2,
    zip: partner?.zip,
    city: partner?.city,
    countryCode: partner?.countryCode,
  };
}
