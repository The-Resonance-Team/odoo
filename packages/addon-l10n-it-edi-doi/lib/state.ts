// Declaration of Intent state machine.
//
// Source: odoo-old/addons/l10n_it_edi_doi/models/declaration_of_intent.py
// :258-285. Each Odoo action loops over the recordset and writes `state`;
// the port returns the state to write for one declaration.

import type { DoiState } from './types';

/** The five state-changing buttons of the form view (:38-46). */
export type DoiStateAction = 'validate' | 'resetToDraft' | 'reactivate' | 'revoke' | 'terminate';

/**
 * The state after one action: validate draft -> active (:258-262), reset
 * active -> draft (:264-268), reactivate anything but active -> active
 * (:270-274), revoke -> revoked (:276-279), terminate anything but revoked ->
 * terminated (:281-285).
 */
export function nextDeclarationState(action: DoiStateAction, state: DoiState): DoiState {
  switch (action) {
    case 'validate':
      return state === 'draft' ? 'active' : state;
    case 'resetToDraft':
      return state === 'active' ? 'draft' : state;
    case 'reactivate':
      return state !== 'active' ? 'active' : state;
    case 'revoke':
      return 'revoked';
    case 'terminate':
      return state !== 'revoked' ? 'terminated' : state;
  }
}
