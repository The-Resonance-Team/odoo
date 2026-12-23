/**
 * Public entry point: pure ports of Odoo 20 l10n_ar_stock (Argentine delivery
 * guides on stock transfers). Implementation lives in lib/ and is private
 * (packages/README.md). The ORM wiring, data loading, views, reports, mail
 * sending and sequence execution are out of scope.
 */

export type {
  Domain,
  DomainLeaf,
  PickingBatchState,
  PickingRef,
  PickingState,
  PickingTypeRef,
} from './lib/types';

export {
  buildCaiData,
  categorizeDeliveryGuideCreation,
  checkCaiSequenceRange,
  computeDeliveryGuideFlags,
  deliveryGuideCreationErrorMessage,
  deliveryGuideCreationErrors,
} from './lib/delivery-guide';
export type {
  CaiData,
  CaiDataInput,
  CaiRangeInput,
  DeliveryGuideCreationCategories,
  DeliveryGuideFlagInput,
  DeliveryGuideFlags,
} from './lib/delivery-guide';

export {
  ACCOUNT_NOTIFICATION_CHANNEL,
  categorizeDeliveryGuideSend,
  cronFailureChatterPosts,
  DELIVERY_GUIDE_CRON_FAILURE_MESSAGES,
  deliveryGuideSendErrorMessage,
  deliveryGuideSendErrors,
  deliveryGuideSendFailedNotification,
  deliveryGuidesSentNotification,
  processingDeliveryGuidesAction,
} from './lib/delivery-guide-send';
export type {
  AccountNotification,
  AccountNotificationActionButton,
  CronFailureChatterPost,
  DeliveryGuideCronErrorKey,
  DeliveryGuideSendCategories,
  ProcessingDeliveryGuidesAction,
} from './lib/delivery-guide-send';

export {
  DELIVERY_GUIDE_CRON_BATCH_SIZE,
  deliveryGuideCronBatch,
  deliveryGuideCronDomain,
  excludePickings,
  groupPickingsByCronUser,
} from './lib/delivery-guide-cron';

export {
  allowedDeliveryGuideDocumentTypeIds,
  computeDeliverySequenceFields,
  DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS,
  deliverySequenceCreationValues,
  deliverySequencePrefixValue,
  nextDeliveryNumberValue,
  sequenceNumberError,
  sequenceNumbersError,
} from './lib/picking-type';
export type {
  DeliveryGuideDocumentTypeXmlid,
  SequenceCreationInput,
  SequenceCreationValues,
  SequenceFields,
  SequenceFieldsInput,
} from './lib/picking-type';

export {
  computeDeliveryGuideButtons,
  selectBatchPickingsToGenerate,
  selectBatchPickingsToSend,
} from './lib/picking-batch';
export type { BatchDeliveryGuideButtons, BatchDeliveryGuideInput } from './lib/picking-batch';

export {
  DELIVERY_GUIDE_CRON_XMLID,
  DELIVERY_GUIDE_REPORT_XMLID,
  DELIVERY_GUIDE_TEMPLATE_XMLID,
  deliveryGuideAttachmentName,
  deliveryGuideMailSubject,
} from './lib/mail';
export type { DeliveryGuideMailSubjectInput } from './lib/mail';
