import { describe, expect, test } from 'bun:test';

import {
  decidePeppolImportJournal,
  getImportErrorMessage,
  getImportedMoveValues,
  getTypeCode,
  isSelfBilledTypeCode,
} from '../index';

describe('incoming Peppol documents', () => {
  test('the type code falls back from invoice to credit note', () => {
    // account_edi_proxy_user.py:331-337
    expect(getTypeCode('380', '381')).toBe('380');
    expect(getTypeCode(null, '381')).toBe('381');
    expect(getTypeCode(null, null)).toBeNull();
  });

  test('self-billed type codes', () => {
    // account_edi_proxy_user.py:350-356
    for (const code of ['389', '527', '261']) {
      expect(isSelfBilledTypeCode(code)).toBe(true);
    }
    expect(isSelfBilledTypeCode('380')).toBe(false);
  });

  test('a regular document goes to the purchase journal as a vendor bill', () => {
    // account_edi_proxy_user.py:357-370
    expect(decidePeppolImportJournal({ typeCode: '380', purchaseJournalId: 5 })).toEqual({
      moveType: 'in_invoice',
      journalId: 5,
      selfBilled: false,
    });
    expect(
      decidePeppolImportJournal({ typeCode: '380', explicitJournalId: 6, purchaseJournalId: 5 }),
    ).toEqual({ moveType: 'in_invoice', journalId: 6, selfBilled: false });
    expect(decidePeppolImportJournal({ typeCode: '380' })).toBeNull();
  });

  test('a self-billed document prefers the self-billing sale journal', () => {
    // account_edi_proxy_user.py:371-382
    expect(
      decidePeppolImportJournal({
        typeCode: '389',
        selfBillingSaleJournalId: 8,
        firstSaleJournalId: 9,
      }),
    ).toEqual({ moveType: 'out_invoice', journalId: 8, selfBilled: true });
    expect(decidePeppolImportJournal({ typeCode: '389', firstSaleJournalId: 9 })).toEqual({
      moveType: 'out_invoice',
      journalId: 9,
      selfBilled: true,
    });
    expect(
      decidePeppolImportJournal({
        typeCode: '389',
        explicitJournalId: 7,
        selfBillingSaleJournalId: 8,
      }),
    ).toEqual({ moveType: 'out_invoice', journalId: 7, selfBilled: true });
    expect(decidePeppolImportJournal({ typeCode: '389' })).toBeNull();
  });

  test('the imported move values and error message', () => {
    // account_edi_proxy_user.py:384-416
    expect(
      getImportedMoveValues({
        journalId: 5,
        moveType: 'in_invoice',
        peppolState: 'done',
        uuid: 'u',
      }),
    ).toEqual({
      journal_id: 5,
      move_type: 'in_invoice',
      peppol_move_state: 'done',
      peppol_message_uuid: 'u',
    });
    expect(getImportErrorMessage({ proxyTypeLabel: 'Peppol', uuid: 'u', error: 'boom' })).toBe(
      'Error importing Peppol document (UUID: u):<br/>boom',
    );
  });
});
