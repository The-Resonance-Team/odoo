// Pure port of the values the website form controller returns.
// Source: odoo-old/addons/website/controllers/form.py:31-94
// (website_form, _handle_website_form). The HTTP response, the JSON encoding,
// the transaction and the ORM calls stay in the caller.

/** Shown when the model is not allowed to be used in forms (form.py:57-60). */
export const FORM_MODEL_NOT_FOUND_ERROR =
  'This form cannot be submitted. Please contact the website administrator.';

/** AccessDenied message for a bad signature (form.py:63). */
export const INVALID_SIGNATURE_ERROR = 'invalid website_form_signature';

export interface FormErrorResponse {
  error: string;
}

export interface FormErrorFieldsResponse {
  error_fields: string[];
}

export interface FormSuccessResponse {
  id: number | bigint;
}

/** json.dumps({'error': ...}) (form.py:46-50, :58-60). */
export function formErrorResponse(message: string): FormErrorResponse {
  return { error: message };
}

/** json.dumps({'error_fields': ...}) for a ValidationError (form.py:69-71). */
export function formErrorFieldsResponse(errorFields: readonly string[]): FormErrorFieldsResponse {
  return { error_fields: [...errorFields] };
}

/** json.dumps({'id': id_record}) (form.py:92). */
export function formSuccessResponse(id: number | bigint): FormSuccessResponse {
  return { id };
}

/** json.dumps(False) on an IntegrityError (form.py:84-87). */
export const FORM_INTEGRITY_ERROR_RESPONSE = false;
