import { describe, expect, test } from 'bun:test';

import {
  ETA_ATTACHMENT_GUARD,
  ETA_DETACHED_FIELDS,
  etaAttachmentDeletionError,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/ir_attachment.py:6-29
// and models/account_move.py:228-231 (Odoo 20 @ 67611077d3ee).
const acceptedMove = { countryCode: 'EG', submissionState: 'accepted' };
const jsonAttachment = {
  description: ETA_ATTACHMENT_GUARD.jsonDescription,
  resModel: 'account.move',
  resField: null,
};
const pdfAttachment = {
  description: null,
  resModel: 'account.move',
  resField: 'invoice_pdf_report_file',
};

describe('etaAttachmentDeletionError (ir_attachment.py:7-29)', () => {
  test('an accepted EG invoice keeps its ETA JSON and its PDF', () => {
    expect(etaAttachmentDeletionError(jsonAttachment, acceptedMove)).toBe(
      ETA_ATTACHMENT_GUARD.jsonError,
    );
    expect(etaAttachmentDeletionError(pdfAttachment, acceptedMove)).toBe(
      ETA_ATTACHMENT_GUARD.pdfError,
    );
  });

  test('nothing is protected before acceptance or outside Egypt', () => {
    expect(
      etaAttachmentDeletionError(jsonAttachment, { ...acceptedMove, submissionState: 'test' }),
    ).toBeNull();
    expect(
      etaAttachmentDeletionError(pdfAttachment, { ...acceptedMove, countryCode: 'US' }),
    ).toBeNull();
    expect(
      etaAttachmentDeletionError({ description: 'other', resModel: 'account.move' }, acceptedMove),
    ).toBeNull();
    expect(
      etaAttachmentDeletionError({ ...jsonAttachment, resModel: 'res.partner' }, acceptedMove),
    ).toBeNull();
  });

  test('the ETA JSON is detached with the move', () => {
    expect(ETA_DETACHED_FIELDS).toEqual(['l10n_eg_eta_json_doc_file']);
  });
});
