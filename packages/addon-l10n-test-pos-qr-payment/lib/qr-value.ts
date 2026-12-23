// Pure port of the QR-value assembly behind a POS payment method.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - account/models/res_partner_bank.py:185-224 (_build_qr_code_vals) and
//   :238-241 (build_qr_code_value);
// - the country hooks already ported by @odoo/addon-account-qr-code-emv,
//   @odoo/addon-account-qr-code-sepa, @odoo/addon-l10n-ch,
//   @odoo/addon-l10n-hk and @odoo/addon-l10n-br.
// Recordsets, RPC and report rendering stay in the caller: these functions
// decide the payload string or the message Odoo would raise.

import {
  checkForQrCodeErrors,
  getErrorMessagesForQr,
  getQrVals,
} from '@odoo/addon-account-qr-code-emv';
import {
  checkSepaQrCodeErrors,
  getAvailableSepaQrMethods,
  getSepaErrorMessages,
  getSepaQrVals,
} from '@odoo/addon-account-qr-code-sepa';
import {
  brEmvQrCodeName,
  brMerchantAccountInfo,
  brQrCodeErrors,
  brQrErrorMessage,
  brQrVals,
} from '@odoo/addon-l10n-br';
import {
  appendSwissQrMethod,
  buildSwissQrValues,
  checkSwissQrCode,
  swissQrErrorMessages,
} from '@odoo/addon-l10n-ch';
import {
  buildHkEmvQrPayload,
  checkHkQrCode,
  emvQrCodeName,
  hkQrErrorMessage,
} from '@odoo/addon-l10n-hk';

import { brBank, emvBank, hkBank, sepaBank, swissCreditor, swissDebtor } from './bank-adapters';
import { PosQrError } from './errors';
import { SEPA_COUNTRY_CODES } from './sepa-zone';
import type { PosQrBank, PosQrCurrency, PosQrPartner } from './types';

/** Everything _build_qr_code_vals reads for one QR generation. */
export interface PosQrValueInput {
  readonly bank: PosQrBank;
  readonly amount: number;
  readonly currency: PosQrCurrency;
  readonly debtorPartner?: PosQrPartner | null;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
  /** base.sepa_zone codes; defaults to the ported reference list. */
  readonly sepaCountryCodes?: readonly string[];
  /** res.company.country_code, for the EMV method label in error messages. */
  readonly companyCountryCode?: string | null;
}

/** A QR generation request with the method already selected. */
export interface PosQrBuildInput extends PosQrValueInput {
  readonly qrMethod: string;
}

/**
 * The build_qr_code_value answer: the payload, or the first error and the
 * UserError text Odoo raises for it (silent_errors=False in the POS).
 */
export type PosQrValueResult =
  | { readonly ok: true; readonly qrMethod: string; readonly value: string }
  | {
      readonly ok: false;
      readonly qrMethod: string;
      readonly error: string;
      readonly userMessage: string;
    };

/**
 * The first _get_error_messages_for_qr message for a method, or null. Odoo
 * dispatches through the localization overrides; this switch keeps the same
 * country branches in one place. A method no addon provides has no message
 * (the super chain returns None).
 */
export function posQrEligibilityError(input: PosQrBuildInput): string | null {
  const { bank, currency, qrMethod } = input;
  switch (qrMethod) {
    case 'sct_qr':
      return getSepaErrorMessages({
        qrMethod,
        bank: sepaBank(bank),
        currency,
        sepaZoneCountryCodes: input.sepaCountryCodes ?? SEPA_COUNTRY_CODES,
      });
    case 'ch_qr':
      return swissQrErrorMessages({
        accountType: bank.accountType,
        debtor: input.debtorPartner ?? null,
        currencyName: currency.name,
      });
    case 'emv_qr':
      if (bank.countryCode === 'HK') {
        return hkQrErrorMessage({ bank: hkBank(bank), currency, qrMethod });
      }
      if (bank.countryCode === 'BR') {
        return brQrErrorMessage(qrMethod, brBank(bank), currency.name);
      }
      return getErrorMessagesForQr(qrMethod, emvBank(bank));
    default:
      return null;
  }
}

/**
 * The first _check_for_qr_code_errors message for a method, or null. The
 * country branches run before the base checks exactly as the Odoo overrides do.
 */
export function posQrCheckError(input: PosQrBuildInput): string | null {
  const { bank, currency, qrMethod } = input;
  switch (qrMethod) {
    case 'sct_qr':
      return checkSepaQrCodeErrors({ qrMethod, bank: sepaBank(bank) });
    case 'ch_qr':
      return checkSwissQrCode({
        creditor: bank.partner ?? {},
        debtor: input.debtorPartner ?? null,
        accountNumber: bank.accountNumber,
        qrIban: bank.qrIban ?? null,
        structuredCommunication: input.structuredCommunication ?? null,
      });
    case 'emv_qr': {
      if (bank.countryCode === 'HK') {
        return checkHkQrCode({ bank: hkBank(bank), currency, qrMethod });
      }
      if (bank.countryCode === 'BR') {
        const br = brBank(bank);
        return brQrCodeErrors({
          qrMethod,
          bank: br,
          merchantAccountInfo: brMerchantAccountInfo(br),
        });
      }
      return checkForQrCodeErrors({ qrMethod, bank: emvBank(bank) });
    }
    default:
      return null;
  }
}

function posQrPayload(input: PosQrBuildInput): string {
  const { bank, amount, currency, qrMethod } = input;
  const freeCommunication = input.freeCommunication ?? '';
  const structuredCommunication = input.structuredCommunication ?? '';
  switch (qrMethod) {
    case 'sct_qr': {
      const vals = getSepaQrVals({
        qrMethod,
        bank: sepaBank(bank),
        amount,
        currency,
        freeCommunication,
        structuredCommunication,
      });
      // _get_qr_code_generation_params joins the SEPA lines with a newline.
      return (vals ?? []).join('\n');
    }
    case 'ch_qr':
      // _get_qr_code_generation_params joins the Swiss QR lines with a newline.
      return buildSwissQrValues({
        creditor: swissCreditor(bank),
        debtor: swissDebtor(input.debtorPartner),
        amount,
        currencyName: currency.name,
        freeCommunication,
        structuredCommunication,
      }).join('\n');
    case 'emv_qr': {
      if (bank.countryCode === 'HK') {
        return buildHkEmvQrPayload({
          bank: hkBank(bank),
          amount,
          currency,
          freeCommunication,
          structuredCommunication,
        });
      }
      if (bank.countryCode === 'BR') {
        const payload = brQrVals({
          qrMethod,
          bank: brBank(bank),
          amount,
          currency,
          freeCommunication,
          structuredCommunication,
        });
        if (payload === null) {
          throw new Error("qrMethod 'emv_qr' always yields a Pix payload");
        }
        return payload;
      }
      const payload = getQrVals({
        qrMethod,
        bank: emvBank(bank),
        amount,
        currency,
        freeCommunication,
        structuredCommunication,
      });
      if (payload === null) {
        throw new Error("qrMethod 'emv_qr' always yields an EMV payload");
      }
      return payload;
    }
    default:
      throw new PosQrError('unknown_qr_method', `unknown_qr_method: ${qrMethod}`);
  }
}

/**
 * The label of a QR method in the error message prefix, as
 * get_available_qr_methods_in_sequence returns it: the SEPA and Swiss labels,
 * or the country-specific EMV name for the company's country
 * (account_qr_code_emv/models/res_bank.py:146-151).
 */
export function qrMethodName(qrMethod: string, companyCountryCode: string | null): string {
  switch (qrMethod) {
    case 'sct_qr':
      return getAvailableSepaQrMethods([])[0]?.[1] ?? 'SEPA Credit Transfer QR';
    case 'ch_qr':
      return appendSwissQrMethod([]).at(-1)?.name ?? 'Swiss QR bill';
    case 'emv_qr':
      return (
        emvQrCodeName(companyCountryCode) ??
        brEmvQrCodeName(companyCountryCode) ??
        'EMV Merchant-Presented QR-code'
      );
    default:
      return qrMethod;
  }
}

/**
 * The UserError text of _build_qr_code_vals when silent_errors is false
 * (account/models/res_partner_bank.py:222-223), English source string.
 */
export function qrGenerationErrorMessage(input: {
  readonly qrMethod: string;
  readonly companyCountryCode?: string | null;
  readonly error: string;
}): string {
  const name = qrMethodName(input.qrMethod, input.companyCountryCode ?? null);
  return `The following error prevented '${name}' QR-code to be generated though it was detected as eligible: ${input.error}`;
}

function qrFailure(input: PosQrBuildInput, error: string): PosQrValueResult {
  return {
    ok: false,
    qrMethod: input.qrMethod,
    error,
    userMessage: qrGenerationErrorMessage({
      qrMethod: input.qrMethod,
      companyCountryCode: input.companyCountryCode ?? input.bank.countryCode,
      error,
    }),
  };
}

/**
 * _build_qr_code_vals (account/models/res_partner_bank.py:185-224) followed by
 * the value extraction of build_qr_code_value (:238-241): check the method's
 * eligibility, then its required fields, then build the payload. Returns the
 * first error instead of raising; an unknown method throws PosQrError like the
 * KeyError of the method-name lookup.
 */
export function buildPosQrCodeValue(input: PosQrBuildInput): PosQrValueResult {
  const eligibility = posQrEligibilityError(input);
  if (eligibility !== null) {
    return qrFailure(input, eligibility);
  }
  const check = posQrCheckError(input);
  if (check !== null) {
    return qrFailure(input, check);
  }
  return { ok: true, qrMethod: input.qrMethod, value: posQrPayload(input) };
}
