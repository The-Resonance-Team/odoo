import { describe, expect, test } from 'bun:test';

import {
  computeEdiContent,
  DEFAULT_BLOCKING_LEVEL,
  filterEdiAttachmentsForMailing,
  planEdiJobs,
  postprocessCancelEdiResults,
  postprocessPostEdiResults,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi/models/account_edi_document.py.

function jobDocument(overrides = {}) {
  return {
    id: 'doc',
    state: 'to_send' as const,
    formatId: 'format',
    companyId: 'company',
    moveId: 'move',
    methodToCall: 'post',
    ...overrides,
  };
}

describe('planEdiJobs (account_edi_document.py:68-101)', () => {
  test('no custom batching groups by move', () => {
    // account_edi/tests/test_edi.py:36-46 test_prepare_jobs_no_batching.
    const jobs = planEdiJobs([
      jobDocument({ id: 'doc1', moveId: 'move1' }),
      jobDocument({ id: 'doc2', moveId: 'move2' }),
    ]);
    expect(jobs).toEqual([
      { documentIds: ['doc1'], methodToCall: 'post' },
      { documentIds: ['doc2'], methodToCall: 'post' },
    ]);
  });

  test('a custom batching key groups documents of several moves', () => {
    // account_edi/tests/test_edi.py:48-62 test_prepare_jobs_batching.
    const jobs = planEdiJobs([
      jobDocument({ id: 'doc1', moveId: 'move1', batchingKey: ['partner1'] }),
      jobDocument({ id: 'doc2', moveId: 'move2', batchingKey: ['partner1'] }),
      jobDocument({ id: 'doc3', moveId: 'move3', batchingKey: ['partner2'] }),
    ]);
    expect(jobs).toEqual([
      { documentIds: ['doc1', 'doc2'], methodToCall: 'post' },
      { documentIds: ['doc3'], methodToCall: 'post' },
    ]);
  });

  test('an empty custom key batches every document together', () => {
    const jobs = planEdiJobs([
      jobDocument({ id: 'doc1', moveId: 'move1', batchingKey: [] }),
      jobDocument({ id: 'doc2', moveId: 'move2', batchingKey: [] }),
    ]);
    expect(jobs).toHaveLength(1);
  });

  test('blocked documents are skipped and the cancelling flow comes second', () => {
    const jobs = planEdiJobs([
      jobDocument({ id: 'blocked', blockingLevel: 'error' }),
      jobDocument({ id: 'cancel', state: 'to_cancel', methodToCall: 'cancel' }),
      jobDocument({ id: 'send' }),
    ]);
    expect(jobs).toEqual([
      { documentIds: ['send'], methodToCall: 'post' },
      { documentIds: ['cancel'], methodToCall: 'cancel' },
    ]);
  });
});

describe('computeEdiContent (account_edi_document.py:46-59)', () => {
  test('a settled document has no content', () => {
    expect(computeEdiContent({ state: 'sent' })).toEqual({ source: 'empty', content: '' });
  });

  test('configuration errors win, joined by newlines', () => {
    expect(
      computeEdiContent({
        state: 'to_send',
        configErrors: ['first', 'second'],
        applicabilityContent: 'xml',
      }),
    ).toEqual({ source: 'config-errors', content: 'first\nsecond' });
  });

  test('otherwise the applicability content is used when truthy', () => {
    expect(computeEdiContent({ state: 'to_cancel', applicabilityContent: '<xml/>' })).toEqual({
      source: 'applicability',
      content: '<xml/>',
    });
    expect(computeEdiContent({ state: 'to_send', applicabilityContent: '' })).toEqual({
      source: 'empty',
      content: '',
    });
  });
});

describe('postprocessPostEdiResults (account_edi_document.py:112-136)', () => {
  test('a success marks the document sent and clears the error', () => {
    const writes = postprocessPostEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', { success: true }]]),
    );
    expect(writes).toEqual([
      {
        documentId: 'doc',
        attachmentId: undefined,
        unlinkOldAttachmentId: undefined,
        values: { state: 'sent', error: false, blockingLevel: false },
      },
    ]);
  });

  test('a failure stores the error and defaults the level to error', () => {
    const writes = postprocessPostEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', { error: 'boom' }]]),
    );
    expect(writes[0]?.values).toEqual({ error: 'boom', blockingLevel: DEFAULT_BLOCKING_LEVEL });
  });

  test('an explicit level is kept, and no error key means no level', () => {
    const withLevel = postprocessPostEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', { error: 'boom', blockingLevel: 'warning' }]]),
    );
    expect(withLevel[0]?.values).toEqual({ error: 'boom', blockingLevel: 'warning' });
    const noErrorKey = postprocessPostEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', {}]]),
    );
    expect(noErrorKey[0]?.values).toEqual({ error: false, blockingLevel: false });
  });

  test('a replaced unlinked attachment is unlinked, a business one is kept', () => {
    const writes = postprocessPostEdiResults(
      [
        { id: 'doc1', moveId: 'move1', attachment: { id: 'old1' } },
        {
          id: 'doc2',
          moveId: 'move2',
          attachment: { id: 'old2', resModel: 'account.move', resId: 7 },
        },
      ],
      new Map([
        ['move1', { attachmentId: 'new1', success: true }],
        ['move2', { attachmentId: 'new2', success: true }],
      ]),
    );
    expect(writes[0]?.attachmentId).toBe('new1');
    expect(writes[0]?.unlinkOldAttachmentId).toBe('old1');
    expect(writes[1]?.attachmentId).toBe('new2');
    expect(writes[1]?.unlinkOldAttachmentId).toBeUndefined();
  });
});

describe('postprocessCancelEdiResults (account_edi_document.py:138-178)', () => {
  test('a success cancels the document and can cancel the move', () => {
    const plan = postprocessCancelEdiResults(
      [{ id: 'doc1', moveId: 'move', attachment: { id: 'old' } }],
      new Map([['move', { success: true }]]),
      new Map([
        [
          'move',
          {
            state: 'posted',
            documents: [
              { id: 'doc1', state: 'sent', needsWebServices: true },
              { id: 'doc2', state: 'cancelled', needsWebServices: true },
            ],
          },
        ],
      ]),
    );
    expect(plan.writes[0]?.values).toEqual({
      state: 'cancelled',
      error: false,
      blockingLevel: false,
      attachmentId: false,
    });
    expect(plan.writes[0]?.unlinkOldAttachmentId).toBe('old');
    expect(plan.moveIdsToCancel).toEqual(['move']);
  });

  test('a move with a pending web-service document is not cancelled', () => {
    const plan = postprocessCancelEdiResults(
      [{ id: 'doc1', moveId: 'move', attachment: null }],
      new Map([['move', { success: true }]]),
      new Map([
        [
          'move',
          {
            state: 'posted',
            documents: [
              { id: 'doc1', state: 'sent', needsWebServices: true },
              { id: 'doc2', state: 'sent', needsWebServices: true },
            ],
          },
        ],
      ]),
    );
    expect(plan.moveIdsToCancel).toEqual([]);
  });

  test('a failure stores the error; the level defaults only with a truthy error', () => {
    const failed = postprocessCancelEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', { error: 'boom' }]]),
      new Map(),
    );
    expect(failed.writes[0]?.values).toEqual({ error: 'boom', blockingLevel: 'error' });
    const noError = postprocessCancelEdiResults(
      [{ id: 'doc', moveId: 'move', attachment: null }],
      new Map([['move', {}]]),
      new Map(),
    );
    expect(noError.writes[0]?.values).toEqual({ error: false, blockingLevel: false });
  });
});

describe('filterEdiAttachmentsForMailing (account_edi_document.py:254-282)', () => {
  test('no attachment or no business link adds nothing', () => {
    expect(filterEdiAttachmentsForMailing({ attachment: null, activeIdsCount: 1 })).toEqual({
      kind: 'none',
    });
    expect(
      filterEdiAttachmentsForMailing({
        attachment: { id: 'a', name: 'x.xml', raw: 'x' },
        activeIdsCount: 1,
      }),
    ).toEqual({ kind: 'none' });
  });

  test('mass mail returns name and content, single mail the attachment id', () => {
    const attachment = {
      id: 'a',
      name: 'x.xml',
      raw: 'content',
      resModel: 'account.move',
      resId: 3,
    };
    expect(filterEdiAttachmentsForMailing({ attachment, activeIdsCount: 2 })).toEqual({
      kind: 'attachments',
      attachments: [{ name: 'x.xml', raw: 'content' }],
    });
    expect(filterEdiAttachmentsForMailing({ attachment, activeIdsCount: 1 })).toEqual({
      kind: 'attachment-ids',
      attachmentIds: ['a'],
    });
  });
});
