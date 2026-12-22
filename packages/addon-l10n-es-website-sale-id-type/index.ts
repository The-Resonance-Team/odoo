/**
 * Public Spain eCommerce ID-type entry point.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  L10N_ES_ID_TYPE_KEYS,
  L10N_ES_ID_TYPE_SELECTOR_KEYS,
  esIsIdTypeKey,
  esIsIdTypeSelectorKey,
} from './lib/id-type';
export type { EsIdTypeKey, EsIdTypeMetadata, EsIdTypeSelectorKey } from './lib/id-type';
export {
  ES_TAI_EXCLUDED_STATE_CODES,
  esEcommerceIdentificationRequired,
  esIsEuOssInstalled,
} from './lib/identification';
export type { IdentificationRequiredInput } from './lib/identification';
export {
  VAT_FIELD,
  esHasIdentification,
  esIdTypeCheckBillingAddress,
  esIdTypeMandatoryBillingAddressFields,
} from './lib/partner-address';
export type {
  CheckBillingAddressInput,
  HasIdentificationInput,
  MandatoryBillingAddressFieldsInput,
} from './lib/partner-address';
export { esIdTypeAddressFormValues } from './lib/address-form';
export type { AddressFormValuesInput, AddressFormValuesUpdate } from './lib/address-form';
export {
  IDENTIFICATION_REQUIRED_MESSAGE,
  esIdTypeCreateOrUpdateAddressFormData,
  esIdTypeValidateAddressValues,
} from './lib/address-submit';
export type {
  CreateOrUpdateAddressFormDataInput,
  ValidateAddressValuesInput,
  ValidateAddressValuesResult,
} from './lib/address-submit';
