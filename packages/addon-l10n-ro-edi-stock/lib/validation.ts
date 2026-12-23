// Validation decisions of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_validate_carrier        :425-434
//   _l10n_ro_edi_stock_validate_carrier_filter :436-446
//   _l10n_ro_edi_stock_validate_data           :448-576
//   _l10n_ro_edi_stock_validate_fetch_data     :578-600
// and stock_picking_batch.py _validate_fetch_data :190-212 and the batch
// consistency checks in action_done :169-188.
//
// Odoo raises UserError on the first carrier problem and returns a list of
// translated messages for the data checks. The port returns the messages.

import {
  hasVat,
  type PartnerRef,
  type RouteMoveRef,
  type WarehousePickingTypeRef,
} from './partners';

export interface CarrierFilterInput {
  readonly userHasBatchGroup: boolean;
  readonly companyFiscalCountryCode?: string | false | null;
  readonly enable: boolean;
  readonly validateCarrierContext: boolean;
}

/**
 * _l10n_ro_edi_stock_validate_carrier_filter (stock_picking.py:436-446):
 * users in the batch group validate every Romanian picking of the batch, or
 * every enabled picking when the batch asks for it; other users validate the
 * enabled pickings only.
 */
export function carrierFilterEnabled(input: CarrierFilterInput): boolean {
  if (input.userHasBatchGroup) {
    return (
      input.companyFiscalCountryCode === 'RO' && (input.enable || input.validateCarrierContext)
    );
  }
  return input.enable;
}

export interface CarrierRef {
  readonly partner?: PartnerRef | false | null;
}

/**
 * _l10n_ro_edi_stock_validate_carrier (stock_picking.py:425-434): the first
 * missing carrier value as Odoo's UserError message, or null.
 */
export function validateCarrier(input: {
  readonly carrier?: CarrierRef | false | null;
  readonly pickingName: string;
}): string | null {
  if (!input.carrier) {
    return `The picking ${input.pickingName} is missing a delivery carrier.`;
  }
  if (!input.carrier.partner) {
    return `The delivery carrier of ${input.pickingName} is missing the partner field value.`;
  }
  return null;
}

export interface MoveLineProductRef {
  readonly productName: string;
  readonly intrastatCode?: string | false | null;
}

export interface EtransportValidationInput {
  readonly company: { readonly accessToken?: string | false | null };
  readonly transportPartner: PartnerRef;
  readonly operationType?: string | false | null;
  readonly operationScope?: string | false | null;
  readonly vehicleNumber?: string | false | null;
  readonly trailer1Number?: string | false | null;
  readonly trailer2Number?: string | false | null;
  /** Whether product.product has the intrastat_code_id field (account_intrastat installed). */
  readonly hasIntrastatCodeField: boolean;
  readonly moveLines: readonly MoveLineProductRef[];
  readonly startLocType?: string | false | null;
  readonly endLocType?: string | false | null;
  readonly startBcp?: string | false | null;
  readonly endBcp?: string | false | null;
  readonly startCustomsOffice?: string | false | null;
  readonly endCustomsOffice?: string | false | null;
  readonly pickingType: WarehousePickingTypeRef;
  readonly partner: PartnerRef;
  readonly moves: readonly RouteMoveRef[];
}

/** Python repr of a list of strings, e.g. ['State', 'City']. */
function pythonListRepr(items: readonly string[]): string {
  const quoted = items.map((item) => `'${item.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`);
  return `[${quoted.join(', ')}]`;
}

/**
 * _l10n_ro_edi_stock_validate_data (stock_picking.py:448-576): every message
 * Odoo collects before sending, in Odoo's order. The early returns after the
 * operation type and the location types are preserved.
 *
 * One difference: Odoo joins an unordered set of product names for the
 * intrastat message; the port keeps first-seen move-line order so the message
 * is deterministic.
 */
export function validateEtransportData(input: EtransportValidationInput): string[] {
  const errors: string[] = [];

  if (!input.company.accessToken) {
    errors.push('Romanian access token not found. Please generate or fill it in the settings.');
  }

  const carrierPartner = input.transportPartner;
  const missingCarrierFields: string[] = [];
  if (!hasVat(carrierPartner)) missingCarrierFields.push('VAT');
  if (!carrierPartner.city) missingCarrierFields.push('City');
  if (!carrierPartner.street) missingCarrierFields.push('Street');
  if (missingCarrierFields.length === 1) {
    errors.push(`The delivery carrier partner is missing the ${missingCarrierFields[0]} field.`);
  } else if (missingCarrierFields.length > 1) {
    errors.push(
      `The delivery carrier partner is missing following fields: ${missingCarrierFields.join(', ')}`,
    );
  }

  if (!input.operationType) {
    errors.push('Operation type is missing.');
    return errors;
  }

  if (!input.operationScope) errors.push('Operation scope is missing.');
  if (!input.vehicleNumber) errors.push('Vehicle number is missing.');

  const licensePlates = [input.vehicleNumber, input.trailer1Number, input.trailer2Number].filter(
    (plate): plate is string => Boolean(plate),
  );
  if (licensePlates.length !== new Set(licensePlates).size) {
    errors.push('Vehicle number and trailer number fields must be unique.');
  }

  if (input.hasIntrastatCodeField && input.operationType !== '60' && input.operationType !== '70') {
    const productNames: string[] = [];
    for (const line of input.moveLines) {
      if (!line.intrastatCode && !productNames.includes(line.productName)) {
        productNames.push(line.productName);
      }
    }
    if (productNames.length === 1) {
      errors.push(`Product ${productNames[0]} is missing the intrastat code value.`);
    } else if (productNames.length > 1) {
      errors.push(`Products ${productNames.join(', ')} are missing the intrastat code value.`);
    }
  }

  if (!input.startLocType) {
    errors.push(
      input.endLocType
        ? "'Start Location Type' is missing"
        : "Both 'End' and 'Start Location Type' are missing",
    );
    return errors;
  }

  if (!input.endLocType) {
    errors.push("'End Location Type' is missing");
    return errors;
  }

  for (const location of ['start', 'end'] as const) {
    const locValue = location === 'start' ? input.startLocType : input.endLocType;
    const locGroup = location === 'start' ? "'Start Location'" : "'End Location'";

    if (locValue === 'bcp' && !(location === 'start' ? input.startBcp : input.endBcp)) {
      errors.push(`The border crossing point is missing under ${locGroup}`);
      continue;
    }
    if (
      locValue === 'customs' &&
      !(location === 'start' ? input.startCustomsOffice : input.endCustomsOffice)
    ) {
      errors.push(`The customs office is missing under ${locGroup}`);
      continue;
    }
    if (locValue !== 'location') continue;

    let routePartner: PartnerRef;
    switch (input.pickingType.code) {
      case 'outgoing':
        routePartner = location === 'start' ? input.pickingType.warehousePartner : input.partner;
        break;
      case 'incoming':
        routePartner = location === 'end' ? input.pickingType.warehousePartner : input.partner;
        break;
      case 'dropship': {
        const firstMove = input.moves[0];
        if (!firstMove) {
          throw new Error('A dropship picking needs at least one stock move.');
        }
        const vendor = firstMove.vendor;
        routePartner = location === 'start' ? vendor : firstMove.partner;
        if (location !== 'start' && routePartner.isCompany) {
          if (vendor.countryCode !== 'RO') {
            errors.push(
              `Declaration in the name of other registered Romanian B2B Customers is not supported. ${routePartner.name} must declare the eTransport itself.`,
            );
          } else {
            errors.push(
              `Declaration on behalf of the supplier is not required for domestic dropshipping. ${vendor.name}, as the supplier, must handle the eTransport declaration.`,
            );
          }
        }
        break;
      }
      default:
        errors.push(`Invalid picking type ${input.pickingType.code}`);
        continue;
    }

    if (routePartner.countryCode !== 'RO') {
      errors.push(`Warehouse of ${locGroup} should be in Romania`);
    }

    const missingFieldNames: string[] = [];
    if (!routePartner.stateCode) missingFieldNames.push('State');
    if (!routePartner.city) missingFieldNames.push('City');
    if (!routePartner.street) missingFieldNames.push('Street');
    if (!routePartner.zip) missingFieldNames.push('Postal Code');

    if (missingFieldNames.length === 1) {
      errors.push(`${locGroup} is missing the ${missingFieldNames[0]} field.`);
    } else if (missingFieldNames.length > 1) {
      errors.push(`${locGroup} is missing following fields: ${pythonListRepr(missingFieldNames)}`);
    }
  }

  return errors;
}

export interface FetchValidationInput {
  readonly hasAccessToken: boolean;
  readonly stockState?: string | false | null;
  readonly hasValidatedDocument: boolean;
}

/**
 * _l10n_ro_edi_stock_validate_fetch_data (stock_picking.py:578-600,
 * batch.py:190-212): fetching is refused without a token, and explained when
 * the document failed or is already validated.
 */
export function validateFetchData(input: FetchValidationInput): string[] {
  if (!input.hasAccessToken) {
    return ['Romanian access token not found. Please generate or fill it in the settings.'];
  }
  if (input.stockState === 'stock_sending_failed') {
    return [
      input.hasValidatedDocument
        ? 'This document has not been corrected yet because it contains errors.'
        : 'This document has not been successfully sent yet because it contains errors.',
    ];
  }
  if (input.stockState === 'stock_validated') {
    return ['This document has already been successfully sent to anaf.'];
  }
  return [];
}

export interface BatchConsistencyInput {
  readonly carrierIds: readonly (number | false | null)[];
  readonly commercialPartnerIds: readonly (number | false | null)[];
}

/**
 * action_done consistency checks (batch.py:169-188): all pickings of a batch
 * share one carrier and one commercial partner. Odoo compares records and
 * raises the carrier error first; the port compares ids. An empty batch is
 * treated as consistent where Odoo's picking_ids[0] raises IndexError.
 */
export function checkBatchConsistency(input: BatchConsistencyInput): string | null {
  const firstCarrier = input.carrierIds[0];
  if (input.carrierIds.some((carrierId) => carrierId !== firstCarrier)) {
    return 'All Pickings in a Batch Transfer should have the same Carrier';
  }
  const firstPartner = input.commercialPartnerIds[0];
  if (input.commercialPartnerIds.some((partnerId) => partnerId !== firstPartner)) {
    return 'All Pickings in a Batch Transfer should have the same Commercial Partner';
  }
  return null;
}
