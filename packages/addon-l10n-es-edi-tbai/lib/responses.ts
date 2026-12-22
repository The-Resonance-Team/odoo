// TicketBAI agency response processing (Araba/Gipuzkoa and Bizkaia).
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:199-234,247-260,319-341.
//
// The XML parsing is the transport boundary: the caller supplies the values read
// from the response nodes, and these functions make the same decisions Odoo makes.

/** One `ResultadosValidacion` node of an Araba/Gipuzkoa response. */
export interface TbaiArGiValidation {
  readonly code: string;
  readonly description: string;
  readonly descriptionEu: string;
}

/** The `Salida` values of an Araba/Gipuzkoa response. */
export interface TbaiArGiResponse {
  readonly estado: string;
  readonly validations: readonly TbaiArGiValidation[];
}

/** `int(text)` of a Python string: optional sign and digits, else raises. */
function pyInt(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^\s*[+-]?\d+\s*$/.test(value)) {
    throw new Error(`invalid literal for int(): ${JSON.stringify(value)}`);
  }
  return Number.parseInt(value, 10);
}

/** `findtext` without a default: Odoo concatenates it, so a missing node raises. */
function requiredText(value: string | null | undefined, node: string): string {
  if (value === null || value === undefined) {
    throw new Error(`Missing TicketBAI response node: ${node}`);
  }
  return value;
}

/**
 * `_process_post_response_xml_ar_gi` (l10n_es_edi_tbai_document.py:247-260):
 * `Estado == 0` is a success, each validation becomes `code: description`
 * (Basque description when the environment language is `eu_ES`), and codes
 * `005`/`019` mean the XML was already received with that sequence, so they
 * turn a failure into a success.
 */
export function processPostResponseArGi(input: {
  response: TbaiArGiResponse;
  isBasque?: boolean;
}): { success: boolean; messages: string[] } {
  let success = pyInt(input.response.estado) === 0;
  const messages: string[] = [];
  for (const validation of input.response.validations) {
    const description = requiredText(
      input.isBasque ? validation.descriptionEu : validation.description,
      input.isBasque ? 'Azalpena' : 'Descripcion',
    );
    messages.push(validation.code + ': ' + description);
    if (validation.code === '005' || validation.code === '019') success = true;
  }
  return { success, messages };
}

/** The `SituacionRegistro` values of a Bizkaia response. */
export interface TbaiBiResponse {
  readonly estadoRegistro: string | null;
  readonly errorCode?: string | null;
  readonly errorDescriptionEs?: string | null;
  readonly errorDescriptionEu?: string | null;
}

/**
 * `_process_post_response_xml_bi` (l10n_es_edi_tbai_document.py:319-341):
 * `EstadoRegistro == "Correcto"` is a success; otherwise the message is
 * `code: description` and `B4_2000003` (already received) counts as a success.
 * A `null` response is a failure with no message.
 */
export function processPostResponseBi(input: {
  response: TbaiBiResponse | null;
  isBasque?: boolean;
}): { success: boolean; messages: string[] } {
  if (!input.response) return { success: false, messages: [] };
  let success = input.response.estadoRegistro === 'Correcto';
  if (success) return { success: true, messages: [] };

  const errorCode = requiredText(input.response.errorCode, 'CodigoErrorRegistro');
  // `findtext(..., '')`: a missing description is an empty string, not an error.
  const description =
    (input.isBasque ? input.response.errorDescriptionEu : input.response.errorDescriptionEs) ?? '';
  const message = errorCode + ': ' + description;
  if (errorCode === 'B4_2000003') success = true;
  return { success, messages: [message] };
}

/**
 * The header check of `_post_to_agency` for Bizkaia
 * (l10n_es_edi_tbai_document.py:224-230): a non-`Correcto` response type adds
 * `code: message` to the errors.
 */
export function bizkaiaResponseHeaderErrors(headers: {
  tipoRespuesta: string;
  codigoRespuesta: string;
  mensajeRespuesta: string;
}): string[] {
  if (headers.tipoRespuesta !== 'Correcto') {
    return [headers.codigoRespuesta + ': ' + headers.mensajeRespuesta];
  }
  return [];
}
