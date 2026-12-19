// Public entry point of the website_form port: pure, DB-free behavior of Odoo
// 20's website form (the addon lives in addons/website in Odoo 20). Nothing
// here performs HTTP handling, ORM reads/writes, SQL, rendering or access
// checks; those stay in the caller and in docs/diff/website-form.md.
// Implementation is private under lib/ (packages/README.md).

export { isPythonTruthy, pythonRepr, pythonStr, pythonTupleRepr } from './lib/python-values';

export {
  WEBSITE_FORM_SIGNATURE_FIELDS,
  WEBSITE_FORM_SIGNATURE_SCOPE,
  buildWebsiteFormSignaturePayload,
  consteq,
  getWebsiteFormSignatureFields,
  isWebsiteFormSignatureValid,
  signWebsiteFormPayload,
} from './lib/form-signature';

export type {
  AuthorizedFieldsOptions,
  FieldDescription,
  FieldsGet,
  FormWritableFieldsInput,
  PropertyDefinition,
  PropertyExpansionContext,
} from './lib/form-fields';
export {
  MAGIC_COLUMNS,
  MAIL_MAIL_FORM_FIELDS,
  getAuthorizedFields,
  getFormWritableFields,
} from './lib/form-fields';

export type {
  ExtractFormDataInput,
  ExtractFormDataResult,
  ExtractedAttachment,
  FormFieldValue,
} from './lib/form-extraction';
export { extractFormData } from './lib/form-extraction';

export type {
  FormErrorFieldsResponse,
  FormErrorResponse,
  FormSuccessResponse,
} from './lib/form-responses';
export {
  FORM_INTEGRITY_ERROR_RESPONSE,
  FORM_MODEL_NOT_FOUND_ERROR,
  INVALID_SIGNATURE_ERROR,
  formErrorFieldsResponse,
  formErrorResponse,
  formSuccessResponse,
} from './lib/form-responses';

export type { InputFilter, Many2manyCommand, UploadedFile } from './lib/form-input-filters';
export {
  FormValueError,
  INPUT_FILTERS,
  binaryFilter,
  booleanFilter,
  floatFilter,
  floatValue,
  htmlEscape,
  htmlFilter,
  htmlKeepUrl,
  identityFilter,
  intValue,
  integerFilter,
  many2manyFilter,
  one2manyFilter,
  plaintextToHtml,
  tagsFilter,
} from './lib/form-input-filters';

export type {
  AttachmentFieldWrite,
  AttachmentFile,
  AttachmentPlan,
  AttachmentPlanInput,
  AttachmentValues,
  CompanyInfo,
  CustomContentInput,
  CustomContentPlan,
  CustomContentPlanInput,
  DefaultFieldRef,
  MailMailValuesPlan,
} from './lib/form-insert';
export {
  MAIL_MAIL_EMAIL_FROM_TEMPLATE,
  METADATA_LABEL,
  OTHER_INFORMATION_LABEL,
  WEBSITE_MESSAGE_LABEL,
  buildCustomContent,
  buildMailMailEmailFrom,
  nl2br,
  nl2brEnclose,
  planAttachments,
  planCustomContentWrite,
  planMailMailValues,
} from './lib/form-insert';

export type {
  FormbuilderWhitelistInput,
  FormbuilderWhitelistPlan,
  ModelFieldRef,
  WebsiteFormFieldUsage,
  WebsiteFormView,
} from './lib/form-builder';
export {
  FieldConfigurationError,
  WEBSITE_FORM_BLACKLISTED_DEFAULT,
  checkFieldsExist,
  findWebsiteFormFieldUsage,
  formatFieldInUseError,
  planFormbuilderWhitelist,
} from './lib/form-builder';

export type {
  CompatibleFormModel,
  CustomField,
  CustomFieldRecord,
  FieldRequiredClasses,
  FieldTypeInfo,
  FormCacheKey,
  HiddenInput,
} from './lib/form-model';
export {
  COMPATIBLE_FORM_MODEL_KEYS,
  DEFAULT_FORM_MODEL,
  getCompatibleFormModels,
  getCustomField,
  getDefaultFieldType,
  getFormCacheKey,
  getModelName,
  getQuotesEncodedName,
  isFieldRequired,
} from './lib/form-model';

export type {
  FileInfo,
  FileInputValidation,
  FileInputValidationResult,
} from './lib/form-validation';
export { MIME_TYPE_LABELS, validateFileInput } from './lib/form-validation';
