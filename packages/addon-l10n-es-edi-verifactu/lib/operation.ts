// IDFactura and the operation block of a Veri*Factu record.
import { formatDateType, roundFormatNumber2 } from './format';
import type { PartnerIdValues, RecordIdentifier, VerifactuMoveType } from './types';

/** The subset of `vals` `_render_vals_operation` reads (verifactu_document.py:610-714). */
export interface OperationVals {
  cancellation: boolean;
  name: string;
  invoiceDate: Date | string | null;
  deliveryDate?: Date | string | null;
  description?: string | null;
  /** `commercial_partner_id` of the move, already resolved to its Veri*Factu ID values. */
  partner: PartnerIdValues | null;
  /** `move.partner_id` ID values, used as emisor for self-billing. */
  recordPartner: PartnerIdValues;
  /** The company's own partner ID values. */
  company: PartnerIdValues;
  isSimplified: boolean;
  isSelfBilling: boolean;
  /** `l10n_es_invoice_type` (F1, F2, R1...R5). */
  invoiceType: string | null;
  moveType: VerifactuMoveType;
  refundedDocument?: RecordIdentifier | null;
  substitutedDocument?: RecordIdentifier | null;
}

function rectifiedIdentifier(
  document: RecordIdentifier | null | undefined,
  moveType: VerifactuMoveType,
): RecordIdentifier {
  if (!document) {
    throw new Error(`A ${moveType} record needs the rectified document identifier`);
  }
  return document;
}

/**
 * `_render_vals_operation` (verifactu_document.py:610-714): IDFactura (or the `*Anulada`
 * variant for a cancellation), NombreRazonEmisor, the Destinatarios block, TipoFactura,
 * TipoRectificativa, FechaOperacion, DescripcionOperacion, FacturasRectificadas and, for a
 * substitution, ImporteRectificacion. Nulls stay in the result; `renderVals` removes them.
 */
export function renderOperation(vals: OperationVals): Record<string, unknown> {
  const companyValues = vals.company;
  const invoiceDate = formatDateType(vals.invoiceDate);

  if (vals.cancellation) {
    return {
      IDFactura: {
        IDEmisorFacturaAnulada: vals.isSelfBilling ? vals.recordPartner.NIF : companyValues.NIF,
        NumSerieFacturaAnulada: vals.name,
        FechaExpedicionFacturaAnulada: invoiceDate,
      },
    };
  }

  const emisor = vals.isSelfBilling ? vals.recordPartner : companyValues;
  const renderVals: Record<string, unknown> = {
    NombreRazonEmisor: emisor.NombreRazon,
    IDFactura: {
      IDEmisorFactura: emisor.NIF,
      NumSerieFactura: vals.name,
      FechaExpedicionFactura: invoiceDate,
    },
  };

  const rectifiedDocument = vals.refundedDocument || vals.substitutedDocument;
  let tipoRectificativa: string | null;
  let tipoFactura: string | null;
  let fechaOperacion: string | null;

  if (vals.moveType === 'invoice') {
    tipoRectificativa = null;
    tipoFactura = vals.invoiceType;
    const deliveryDate = formatDateType(vals.deliveryDate);
    fechaOperacion = deliveryDate && deliveryDate !== invoiceDate ? deliveryDate : null;
  } else if (vals.moveType === 'reversal_for_substitution') {
    // The AEAT requires this intermediate cancellation step to always be reported as a
    // regular invoice (F1/F2), regardless of the refund-reason invoice_type.
    tipoRectificativa = null;
    tipoFactura = vals.isSimplified ? 'F2' : 'F1';
    fechaOperacion = null;
  } else {
    tipoRectificativa = vals.moveType === 'correction_substitution' ? 'S' : 'I';
    tipoFactura = vals.invoiceType;
    const rectified = rectifiedIdentifier(rectifiedDocument, vals.moveType);
    fechaOperacion = rectified.FechaOperacion || rectified.FechaExpedicionFactura || null;
  }

  if (!vals.isSimplified) {
    if (!vals.isSelfBilling) {
      if (!vals.partner)
        throw new Error('A non-simplified, non-self-billing record needs a partner');
      renderVals.Destinatarios = { IDDestinatario: [vals.partner] };
    } else {
      renderVals.EmitidaPorTerceroODestinatario = 'D';
      renderVals.Destinatarios = {
        IDDestinatario: { NIF: companyValues.NIF, NombreRazon: companyValues.NombreRazon },
      };
    }
  }

  renderVals.TipoFactura = tipoFactura;
  renderVals.TipoRectificativa = tipoRectificativa; // may be null
  renderVals.FechaOperacion = fechaOperacion;
  renderVals.DescripcionOperacion = vals.description || 'manual';

  if (vals.moveType === 'correction_incremental' || vals.moveType === 'correction_substitution') {
    const rectified = rectifiedIdentifier(rectifiedDocument, vals.moveType);
    renderVals.FacturasRectificadas = [
      {
        IDFacturaRectificada: {
          IDEmisorFactura: rectified.IDEmisorFactura,
          NumSerieFactura: rectified.NumSerieFactura,
          FechaExpedicionFactura: rectified.FechaExpedicionFactura,
        },
      },
    ];
  }
  // [1118] Si la factura es de tipo rectificativa por sustitución el bloque ImporteRectificacion
  // es obligatorio.
  if (vals.moveType === 'correction_substitution') {
    // Only 'Opción 2' is supported: the invoice that cancels the original amounts is sent too.
    renderVals.ImporteRectificacion = {
      BaseRectificada: roundFormatNumber2(0),
      CuotaRectificada: roundFormatNumber2(0),
    };
  }

  return renderVals;
}
