import { describe, expect, test } from 'bun:test';
import { nextDeclarationState } from '@odoo/addon-l10n-it-edi-doi';
import type { DoiState, DoiStateAction } from '@odoo/addon-l10n-it-edi-doi';

// declaration_of_intent.py:258-285: each action's guard and write.
const EXPECTED: Record<DoiState, Record<DoiStateAction, DoiState>> = {
  draft: {
    validate: 'active',
    resetToDraft: 'draft',
    reactivate: 'active',
    revoke: 'revoked',
    terminate: 'terminated',
  },
  active: {
    validate: 'active',
    resetToDraft: 'draft',
    reactivate: 'active',
    revoke: 'revoked',
    terminate: 'terminated',
  },
  terminated: {
    validate: 'terminated',
    resetToDraft: 'terminated',
    reactivate: 'active',
    revoke: 'revoked',
    terminate: 'terminated',
  },
  revoked: {
    validate: 'revoked',
    resetToDraft: 'revoked',
    reactivate: 'active',
    revoke: 'revoked',
    terminate: 'revoked',
  },
};

describe('declaration state machine', () => {
  for (const state of Object.keys(EXPECTED) as DoiState[]) {
    for (const action of Object.keys(EXPECTED[state]) as DoiStateAction[]) {
      test(`${action} from ${state} gives ${EXPECTED[state][action]}`, () => {
        expect(nextDeclarationState(action, state)).toBe(EXPECTED[state][action]);
      });
    }
  }
});
