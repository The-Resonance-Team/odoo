import { decodeCp1251 } from './cp1251';
import { serializeCuMessages, type KeCuMessagesInput } from './cu-messages';
import {
  validateKeMove,
  type KeMoveForValidation,
  type KeMoveValidationError,
} from './validate-move';

/** One move of the "Send to fiscal device" action: both projections of the record. */
export interface KeCuPostMove extends KeCuMessagesInput {
  readonly id: number;
  readonly proxyAddress: string | null;
  readonly companyVat: string | null;
  /** The same move projected for `_l10n_ke_validate_move`. */
  readonly validation: KeMoveForValidation;
}

export interface KeCuPostRequest {
  /** `company_id.l10n_ke_oscu_is_active` of the batch's company. */
  readonly oscuActive: boolean;
  readonly moves: readonly KeCuPostMove[];
}

/** One `params` entry of the client action (account_move.py:282-290). */
export interface KeCuActionParam {
  readonly moveId: number;
  /** `json.dumps` of the decoded device messages. */
  readonly messages: string;
  readonly proxyAddress: string | null;
  readonly companyVat: string | null;
  readonly name: string;
}

export interface KeCuAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'l10n_ke_post_send';
  readonly params: readonly KeCuActionParam[];
}

export type KeCuPostErrorKind = 'oscu-active' | 'invalid-configuration';

/** A `UserError` raised by `l10n_ke_action_cu_post`, as a typed error. */
export class KeCuPostError extends Error {
  constructor(
    readonly kind: KeCuPostErrorKind,
    message: string,
    readonly validationErrors: readonly KeMoveValidationError[] = [],
  ) {
    super(message);
    this.name = 'KeCuPostError';
  }
}

/** The OSCU refusal text (account_move.py:268-270). */
export const KE_OSCU_ACTIVE_MESSAGE =
  'An OSCU has been initialized for this company. Please send the e-invoice via Send and Print -> Send to eTIMS instead.';

/**
 * Python `json.dumps` of a list of strings with its default separators:
 * `", "` between items and `ensure_ascii` escaping of non-ASCII characters.
 * Used for the action's `messages` payload (account_move.py:285).
 */
export function pythonJsonDumpsStrings(values: readonly string[]): string {
  const encode = (value: string): string =>
    JSON.stringify(value).replace(/[\u0080-\uffff]/g, (char) => {
      const code = char.charCodeAt(0).toString(16).padStart(4, '0');
      return `\\u${code}`;
    });
  return `[${values.map(encode).join(', ')}]`;
}

/**
 * `l10n_ke_action_cu_post`
 * (l10n_ke_edi_tremol/models/account_move.py:262-291): refuse on OSCU, refuse
 * with the concatenated validation errors, otherwise build the client action
 * descriptor with one param entry per move.
 */
export function keCuPostAction(request: KeCuPostRequest): KeCuAction {
  if (request.oscuActive) {
    throw new KeCuPostError('oscu-active', KE_OSCU_ACTIVE_MESSAGE);
  }
  const validationErrors = validateKeMove(request.moves.map((move) => move.validation));
  if (validationErrors.length > 0) {
    const message = validationErrors
      .map(
        (entry) =>
          `Invalid invoice configuration on ${entry.moveName}:\n${entry.errors.join('\n')}\n\n`,
      )
      .join('');
    throw new KeCuPostError('invalid-configuration', message, validationErrors);
  }
  return {
    type: 'ir.actions.client',
    tag: 'l10n_ke_post_send',
    params: request.moves.map((move) => ({
      moveId: move.id,
      messages: pythonJsonDumpsStrings(
        serializeCuMessages(move).map((message) => decodeCp1251(message)),
      ),
      proxyAddress: move.proxyAddress,
      companyVat: move.companyVat,
      name: move.name,
    })),
  };
}
