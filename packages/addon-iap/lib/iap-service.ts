// Pure ports of iap.service and iap.service.pack behavior.
// Source: odoo-old/addons/iap/models/iap_service.py and iap_service_pack.py
// (pinned 67611077d3ee).

import { formatPythonFloat, formatPythonInteger, pythonRound } from './iap-common';

/** `iap.service` technical-name uniqueness message (iap_service.py:18-21). */
export const SERVICE_TECHNICAL_NAME_UNIQUE_MESSAGE =
  'Only one service can exist with a specific technical_name';

/** `iap.service.pack` identifier uniqueness message (iap_service_pack.py:15-18). */
export const SERVICE_PACK_IDENTIFIER_UNIQUE_MESSAGE =
  'Only one service pack can exist with a specific iap_service_pack_identifier';

/**
 * `iap.service` technical-name uniqueness (iap_service.py:18-21) as a pure
 * comparator; the SQL UNIQUE constraint is the caller's.
 */
export function checkTechnicalNameUnique(
  technicalName: string,
  existingTechnicalNames: readonly string[],
): string | null {
  return existingTechnicalNames.includes(technicalName)
    ? SERVICE_TECHNICAL_NAME_UNIQUE_MESSAGE
    : null;
}

/** `iap.service.pack` identifier uniqueness (iap_service_pack.py:15-18). */
export function checkServicePackIdentifierUnique(
  identifier: number,
  existingIdentifiers: readonly number[],
): string | null {
  return existingIdentifiers.includes(identifier) ? SERVICE_PACK_IDENTIFIER_UNIQUE_MESSAGE : null;
}

export interface IapServicePackDisplayInput {
  readonly name: string;
  readonly credit: number;
  readonly price: number;
  readonly integerBalance: boolean;
  readonly unitName: string;
}

/**
 * `iap.service.pack._compute_display_name` (iap_service_pack.py:20-23):
 * `name - credit unit (price EUR)`, with the credit rounded like the account
 * balance and the price formatted like a Python float.
 */
export function computeServicePackDisplayName({
  name,
  credit,
  price,
  integerBalance,
  unitName,
}: IapServicePackDisplayInput): string {
  const rounded = pythonRound(credit, integerBalance ? 0 : 4);
  const creditText = integerBalance ? formatPythonInteger(rounded) : formatPythonFloat(rounded);
  return `${name} - ${creditText} ${unitName} (${formatPythonFloat(price)} EUR)`;
}

export interface IapServicePackInformation {
  readonly id: number;
  readonly name: string;
  readonly credit: number;
  readonly price: number;
}

export interface IapServiceInformation {
  readonly description?: string | null;
  readonly price_description?: string | null;
  readonly packs?: readonly IapServicePackInformation[];
}

export interface IapServicePackValues {
  readonly name: string;
  readonly credit: number;
  readonly price: number;
  readonly serviceId: number;
  readonly iapServicePackIdentifier: number;
}

/** `_get_account_information_from_iap` pack create values (iap_account.py:200-206). */
export function computeServicePackValues(
  serviceId: number,
  pack: IapServicePackInformation,
): IapServicePackValues {
  return {
    name: pack.name,
    credit: pack.credit,
    price: pack.price,
    serviceId,
    iapServicePackIdentifier: pack.id,
  };
}

export interface IapServiceInformationValues {
  readonly description: string;
  readonly priceDescription: string;
  readonly packIds: readonly IapServicePackValues[];
}

/**
 * `_get_account_information_from_iap` service write values
 * (iap_account.py:195-207): missing descriptions become the empty string and
 * each received pack becomes a pack row.
 */
export function computeServiceInformationValues(
  serviceId: number,
  information: IapServiceInformation,
): IapServiceInformationValues {
  return {
    description: information.description ?? '',
    priceDescription: information.price_description ?? '',
    packIds: (information.packs ?? []).map((pack) => computeServicePackValues(serviceId, pack)),
  };
}
