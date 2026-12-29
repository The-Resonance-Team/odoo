import { describe, expect, test } from 'bun:test';

import {
  computeLeadAttachmentValues,
  computeLeadCreateResponse,
  computeLeadCreateValues,
  planLeadCreatePartner,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   crm_lead_create :88-118

describe('planLeadCreatePartner (:93-99)', () => {
  test('an explicit existing partner is used as is', () => {
    expect(planLeadCreatePartner({ partnerId: 5n, partnerExists: true })).toEqual({
      kind: 'existing-partner',
      partnerId: 5n,
    });
  });

  test('an explicit missing partner returns partner_not_found', () => {
    expect(planLeadCreatePartner({ partnerId: 5n, partnerExists: false })).toEqual({
      kind: 'partner-not-found',
      error: 'partner_not_found',
    });
  });

  test('without partner_id the partner is searched then created', () => {
    expect(planLeadCreatePartner({ partnerId: null, partnerExists: false })).toEqual({
      kind: 'search-or-create',
    });
  });
});

describe('computeLeadCreateValues (:101-105)', () => {
  test('the plain subject is the name and the body is the description', () => {
    expect(
      computeLeadCreateValues({
        emailSubjectPlaintext: 'Hello',
        partnerId: 5n,
        emailBody: '<p>Body</p>',
      }),
    ).toEqual({ name: 'Hello', partner_id: 5n, description: '<p>Body</p>' });
  });
});

describe('computeLeadAttachmentValues (:107-113)', () => {
  test('no attachments create nothing', () => {
    expect(computeLeadAttachmentValues(null, 9n)).toEqual([]);
    expect(computeLeadAttachmentValues(undefined, 9n)).toEqual([]);
    expect(computeLeadAttachmentValues([], 9n)).toEqual([]);
  });

  test('a missing filename becomes attachment and the content stays raw', () => {
    expect(
      computeLeadAttachmentValues(
        [
          ['', 'YQ=='],
          [null, 'Yg=='],
        ],
        9n,
      ),
    ).toEqual([
      { name: 'attachment', raw: 'YQ==', res_model: 'crm.lead', res_id: 9n },
      { name: 'attachment', raw: 'Yg==', res_model: 'crm.lead', res_id: 9n },
    ]);
  });

  test('a filename is kept', () => {
    expect(computeLeadAttachmentValues([['invoice.pdf', 'YQ==']], 9n)).toEqual([
      { name: 'invoice.pdf', raw: 'YQ==', res_model: 'crm.lead', res_id: 9n },
    ]);
  });
});

describe('computeLeadCreateResponse (:115-118)', () => {
  test('adds the partner id and image to the formatted lead', () => {
    expect(
      computeLeadCreateResponse({
        formattedLead: { id: 9n, name: 'Lead', revenues_description: '$ 0.00 at 0.0%' },
        partnerId: 5n,
        partnerImage: 'data:image/png;base64,YQ==',
      }),
    ).toEqual({
      id: 9n,
      name: 'Lead',
      revenues_description: '$ 0.00 at 0.0%',
      partner_id: 5n,
      partner_image: 'data:image/png;base64,YQ==',
    });
  });
});
