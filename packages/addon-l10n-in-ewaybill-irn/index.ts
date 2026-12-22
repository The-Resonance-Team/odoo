// Public entry point: pure ports of Odoo 20 l10n_in_ewaybill_irn (the IRN
// payload builders, the process-through-IRN decision, the partner details they
// embed, and the IRN response and error decisions). Implementation lives in
// lib/ and is private (packages/README.md). docs/diff/l10n-in-ewaybill-irn.md
// maps every method to ported, gap or out of scope.

export {
  buildIrnEwaybillPayload,
  ewaybillRequestJson,
  isProcessThroughIrn,
  prepareIrnTransportationPayload,
} from './lib/irn';
export type {
  EwaybillRequestJson,
  IrnEwaybillPayload,
  IrnEwaybillPayloadInput,
  IrnMoveState,
  IrnTransportation,
  IrnTransportationPayload,
} from './lib/irn';

export { extractDigits, getPartnerDetails } from './lib/partner';
export type { IrnPartner, IrnPartnerDetails, PartnerDetailsOptions } from './lib/partner';

export {
  EWayBillError,
  IRN_MISSING_TOKEN_MESSAGE,
  IRN_WAITING_MESSAGE,
  UNKNOWN_ERROR_MESSAGE,
  classifyEwaybillByIrnResponse,
  defaultHelpMessage,
  getEdiIrnNumber,
  iapBuyCreditsMessage,
  missingIrnTokenError,
} from './lib/errors';
export type {
  ClassifyEwaybillOptions,
  EwaybillByIrnClassification,
  EwaybillErrorEntry,
  EwaybillErrorJson,
  EwaybillResponseJson,
  EwaybillWarning,
} from './lib/errors';

export {
  convertStrDatetimeToDate,
  irnEwaybillResponseValues,
  splitOdooWarnings,
  zeroDistanceAlert,
} from './lib/response';
export type {
  IrnEwaybillResponseData,
  IrnEwaybillSuccessValues,
  OdooWarningSplit,
} from './lib/response';
