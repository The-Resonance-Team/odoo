// Pure port of the l10n_es_stock DeCA wizard.
// Source: odoo-old/addons/l10n_es_stock/wizard/l10n_es_deca_wizard.py (pinned
// 67611077d3ee), lines cited per function.
// Creating and linking the attachment, generating its access token, rendering
// the QWeb PDF and writing its content stay in the caller.

/** The wizard values `action_generate_deca` copies into the report data. */
export interface DecaWizardValues {
  readonly tractorLicensePlate: string | null;
  readonly trailerLicensePlate: string | null;
  readonly authorizationObservation: string | null;
  /** `sender_id`; the partner record is represented by its id. */
  readonly senderId: bigint | null;
  /** `carrier_id`; the partner record is represented by its id. */
  readonly carrierId: bigint | null;
}

/** The `ir.attachment` create values of :30-34. */
export interface DecaAttachmentValues {
  readonly name: string;
  readonly res_model: 'stock.picking';
  readonly res_id: bigint;
}

/** The `data` dictionary handed to the DeCA report (:41-48). */
export interface DecaReportData {
  readonly deca_url: string;
  readonly tractor_license_plate: string | null;
  readonly trailer_license_plate: string | null;
  readonly authorization_observation: string | null;
  readonly sender_contact_id: bigint | null;
  readonly carrier_contact_id: bigint | null;
}

/** The `ir.actions.act_url` returned to download the generated DeCA. */
export interface DecaDownloadAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly close: true;
}

/**
 * The attachment name of :28: one picking is 'DeCA - <name>', several are
 * 'DeCA - <first> -- <last>' (recordset order, not sorted). An empty
 * `picking_ids` raises in Odoo (IndexError); it throws here too.
 */
export function buildDecaAttachmentName(pickingNames: readonly string[]): string {
  if (pickingNames.length === 0) {
    throw new Error('picking_ids is required: the DeCA needs at least one delivery');
  }
  const first = pickingNames[0];
  if (pickingNames.length === 1) return `DeCA - ${first}`;
  return `DeCA - ${first} -- ${pickingNames[pickingNames.length - 1]}`;
}

/**
 * The access-token URL of :39: the report is embedded from the attachment
 * content, with the token `generate_access_token()` returned (its first
 * element) and `download=true`.
 */
export function buildDecaContentUrl(input: {
  readonly baseUrl: string;
  readonly attachmentId: bigint;
  readonly accessToken: string;
}): string {
  return `${input.baseUrl}/web/content/${input.attachmentId}?access_token=${input.accessToken}&download=true`;
}

/** The report data mapping of :41-48, in the same key order. */
export function buildDecaReportData(values: DecaWizardValues, decaUrl: string): DecaReportData {
  return {
    deca_url: decaUrl,
    tractor_license_plate: values.tractorLicensePlate,
    trailer_license_plate: values.trailerLicensePlate,
    authorization_observation: values.authorizationObservation,
    sender_contact_id: values.senderId,
    carrier_contact_id: values.carrierId,
  };
}

/** The download action of :54-58. */
export function buildDecaDownloadAction(attachmentId: bigint): DecaDownloadAction {
  return {
    type: 'ir.actions.act_url',
    url: `/web/content/${attachmentId}?download=true`,
    close: true,
  };
}

export interface DecaGenerationInput extends DecaWizardValues {
  /** `self.picking_ids` in recordset order. */
  readonly pickings: readonly { readonly id: bigint; readonly name: string }[];
  /** The id of the attachment created at :30. */
  readonly attachmentId: bigint;
  /** The first access token of that attachment (:38). */
  readonly accessToken: string;
  /** `self.get_base_url()`. */
  readonly baseUrl: string;
}

/** Everything `action_generate_deca` decides before the PDF is rendered. */
export interface DecaGenerationPlan {
  readonly attachment: DecaAttachmentValues;
  readonly decaUrl: string;
  readonly reportData: DecaReportData;
  readonly action: DecaDownloadAction;
}

/**
 * `action_generate_deca` (:25-58) without the ORM and report side effects:
 * the attachment values (name, model and first picking), the content URL, the
 * report data and the download action. The attachment id and access token are
 * inputs because Odoo only knows them after the create and token generation.
 */
export function planDecaGeneration(input: DecaGenerationInput): DecaGenerationPlan {
  const attachmentName = buildDecaAttachmentName(input.pickings.map((picking) => picking.name));
  const decaUrl = buildDecaContentUrl({
    baseUrl: input.baseUrl,
    attachmentId: input.attachmentId,
    accessToken: input.accessToken,
  });
  return {
    attachment: {
      name: attachmentName,
      res_model: 'stock.picking',
      res_id: input.pickings[0].id,
    },
    decaUrl,
    reportData: buildDecaReportData(input, decaUrl),
    action: buildDecaDownloadAction(input.attachmentId),
  };
}
