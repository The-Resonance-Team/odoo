import { describe, expect, test } from 'bun:test';

import {
  checkGovernmentDocumentUnlink,
  getMailAttachmentFromDoc,
  shouldEmbedEdiAttachments,
} from '../index';

describe('checkGovernmentDocumentUnlink (ir_attachment.py:10-16)', () => {
  test('a web-service EDI document protects its attachment', () => {
    expect(checkGovernmentDocumentUnlink([{ needsWebServices: true }])).toEqual({
      allowed: false,
      message: "You can't unlink an attachment being an EDI document sent to the government.",
    });
  });

  test('other attachments can be unlinked', () => {
    expect(checkGovernmentDocumentUnlink([])).toEqual({ allowed: true });
    expect(checkGovernmentDocumentUnlink([{ needsWebServices: false }])).toEqual({
      allowed: true,
    });
  });
});

describe('getMailAttachmentFromDoc (account_move_send.py:7-12)', () => {
  test('only an attachment linked to a record is kept', () => {
    expect(getMailAttachmentFromDoc(null)).toBeNull();
    expect(getMailAttachmentFromDoc({ id: 'a' })).toBeNull();
    expect(
      getMailAttachmentFromDoc({
        id: 'a',
        resModel: 'account.move',
        resId: 4,
      }),
    ).toEqual({ id: 'a', resModel: 'account.move', resId: 4 });
  });
});

describe('shouldEmbedEdiAttachments (ir_actions_report.py:12-47)', () => {
  const base = {
    hasCollectedStreams: true,
    resIdsCount: 1,
    isInvoiceReport: true,
    isSaleDocument: true,
    state: 'posted' as const,
  };

  test('embeds for one sale invoice report that is not a draft', () => {
    expect(shouldEmbedEdiAttachments(base)).toBe(true);
  });

  test('refuses other shapes', () => {
    expect(shouldEmbedEdiAttachments({ ...base, hasCollectedStreams: false })).toBe(false);
    expect(shouldEmbedEdiAttachments({ ...base, resIdsCount: 2 })).toBe(false);
    expect(shouldEmbedEdiAttachments({ ...base, isInvoiceReport: false })).toBe(false);
    expect(shouldEmbedEdiAttachments({ ...base, isSaleDocument: false })).toBe(false);
    expect(shouldEmbedEdiAttachments({ ...base, state: 'draft' })).toBe(false);
  });
});
