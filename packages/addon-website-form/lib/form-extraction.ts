// Pure port of the website form data extraction.
// Source: odoo-old/addons/website/controllers/form.py:151-248 (extract_data).
// The request, the model sudo recordset, the input-filter hook on the model and
// the ValidationError raise stay in the caller.

import type { FieldDescription, FieldsGet } from './form-fields';
import { FormValueError, INPUT_FILTERS, type UploadedFile } from './form-input-filters';
import { pythonStr } from './python-values';

export type FormFieldValue = string | UploadedFile;

export interface ExtractFormDataInput {
  /** model_sudo.model. */
  modelName: string;
  /** request.params after the csrf and model_name pops. */
  values: Readonly<Record<string, FormFieldValue>>;
  /** model_sudo._get_form_writable_fields(values). */
  authorizedFields: FieldsGet;
  /** Field names of the destination model, for the "<field>_filename" check. */
  modelFieldNames?: Iterable<string>;
  /** ir.config_parameter website_form_enable_metadata. */
  enableMetadata?: boolean;
  /** request.httprequest.headers.environ keys (REMOTE_ADDR, HTTP_USER_AGENT, ...). */
  headers?: Readonly<Record<string, string | undefined>>;
  /** The model's optional website_form_input_filter(values). */
  inputFilter?: (record: Record<string, unknown>) => Record<string, unknown>;
}

export interface ExtractedAttachment {
  fieldName: string;
  filename: string;
  bytes: Uint8Array;
}

export interface ExtractFormDataResult {
  /** Values to create the record with. */
  record: Record<string, unknown>;
  /** File inputs that are not binary fields of the model. */
  attachments: ExtractedAttachment[];
  /** Custom fields as "name : value" lines. */
  custom: string;
  /** Request metadata, empty unless enabled. */
  meta: string;
  /** Fields whose value filter failed. */
  errorFields: string[];
  /** Required authorized fields absent from the record. */
  missingRequiredFields: string[];
  /** error_fields + missing_required_fields, only when error_fields is non-empty. */
  validationError: string[] | null;
}

function isUploadedFile(value: FormFieldValue): value is UploadedFile {
  return typeof value === 'object' && value !== null && 'filename' in value;
}

/**
 * extract_data (form.py:151-248): split submitted values into record values,
 * attachments, custom text and metadata, collecting conversion errors and
 * missing required fields. Odoo raises only when error_fields is non-empty,
 * so missingRequiredFields alone is not an error; that quirk is preserved.
 */
export function extractFormData(input: ExtractFormDataInput): ExtractFormDataResult {
  const record: Record<string, unknown> = {};
  const attachments: ExtractedAttachment[] = [];
  const customFields: Array<[string, FormFieldValue]> = [];
  const errorFields: string[] = [];
  const modelFieldNames = new Set(input.modelFieldNames ?? []);
  let meta = '';

  for (const [rawName, rawValue] of Object.entries(input.values)) {
    // Field names are encoded client side (form.py:163-164).
    let fieldName = rawName.replaceAll('&quot;', '"');

    if (isUploadedFile(rawValue)) {
      // Undo the file upload field name indexing (form.py:167-169).
      fieldName = fieldName.split('[', 1)[0];
      const field = input.authorizedFields[fieldName];
      if (field && field.type === 'binary') {
        record[fieldName] = rawValue.bytes;
        if (modelFieldNames.has(fieldName + '_filename')) {
          record[fieldName + '_filename'] = rawValue.filename;
        }
      } else {
        attachments.push({
          fieldName,
          filename: rawValue.filename,
          bytes: rawValue.bytes,
        });
      }
      continue;
    }

    if (Object.hasOwn(input.authorizedFields, fieldName)) {
      const field: FieldDescription = input.authorizedFields[fieldName];
      try {
        if (field._property) {
          // Collect every value of one properties field into a list
          // (form.py:192-205).
          const propertiesFieldName = field._property.field;
          const properties = (record[propertiesFieldName] ??= []) as unknown[];
          const propertyType = field.type;
          // Properties store many2many as an array of ids like one2many.
          const filterType = propertyType === 'many2many' ? 'one2many' : propertyType;
          const filter = INPUT_FILTERS[filterType];
          const { _property: _ignored, ...fieldData } = field;
          properties.push({
            ...fieldData,
            value: filter(fieldName, rawValue as never),
          });
        } else {
          const filter = INPUT_FILTERS[field.type];
          record[fieldName] = filter(fieldName, rawValue as never);
        }
      } catch (error) {
        if (!(error instanceof FormValueError)) {
          throw error;
        }
        errorFields.push(fieldName);
      }

      if (input.modelName === 'mail.mail' && fieldName === 'email_from') {
        // The sender also goes into the custom message so it survives the
        // outgoing mail server from_filter (form.py:207-214).
        customFields.push(['email', rawValue]);
      }
    } else if (fieldName !== 'context' && fieldName !== 'website_form_signature') {
      customFields.push([fieldName, rawValue]);
    }
  }

  // Metadata is readable on a text field (form.py:218-227).
  if (input.enableMetadata) {
    const headers = input.headers ?? {};
    meta +=
      'IP' +
      ' : ' +
      pythonStr(headers.REMOTE_ADDR) +
      '\n' +
      'USER_AGENT' +
      ' : ' +
      pythonStr(headers.HTTP_USER_AGENT) +
      '\n' +
      'ACCEPT_LANGUAGE' +
      ' : ' +
      pythonStr(headers.HTTP_ACCEPT_LANGUAGE) +
      '\n' +
      'REFERER' +
      ' : ' +
      pythonStr(headers.HTTP_REFERER) +
      '\n';
  }

  // A model may filter its own record values (form.py:229-243).
  const finalRecord = input.inputFilter ? input.inputFilter(record) : record;

  const missingRequiredFields = Object.entries(input.authorizedFields)
    .filter(([label, field]) => field.required && !Object.hasOwn(finalRecord, label))
    .map(([label]) => label);

  const custom = customFields.map(([name, value]) => name + ' : ' + pythonStr(value)).join('\n');
  const validationError =
    errorFields.length > 0 ? [...errorFields, ...missingRequiredFields] : null;

  return {
    record: finalRecord,
    attachments,
    custom,
    meta,
    errorFields,
    missingRequiredFields,
    validationError,
  };
}
