// Pure port of the KSeF Latarnia reconciliation of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_event_overlaps_submission_period (:98-102)
//   _l10n_pl_edi_apply_deadline_event (:104-129)
//   _l10n_pl_edi_reconcile_latarnia (:131-156)
//   the queue pause after reconciliation (:420-427)
import { LATARNIA_BLOCKING_STATUSES, LATARNIA_RECHECK_MS } from './constants';
import { addWorkingDays, parseLatarniaDatetime, warsawDate } from './dates';

/** One KSeF Latarnia availability announcement, as read from the API. */
export interface LatarniaMessage {
  readonly id?: string | number | null;
  readonly category?: string | null;
  readonly type?: string | null;
  readonly eventId?: string | number | null;
  readonly version?: number | null;
  readonly start?: string | null;
  readonly end?: string | null;
}

/** The /status answer: Odoo only checks that it is a dict, not its value types. */
export interface LatarniaStatusData {
  readonly status?: string | null;
  readonly messages?: readonly LatarniaMessage[] | null;
  readonly [key: string]: unknown;
}

/** The move values the deadline reconciliation reads. */
export interface OfflineMoveDeadline {
  readonly id: string;
  /** l10n_pl_edi_offline_prepared_at, a UTC datetime. */
  readonly preparedAt: Date;
  /** l10n_pl_edi_offline_deadline, ISO YYYY-MM-DD. */
  readonly deadline: string;
}

/** One applied deadline extension, mirroring the write plus message_post of Odoo. */
export interface DeadlineUpdate {
  readonly moveId: string;
  readonly deadline: string;
  readonly eventId: string | number | null;
  readonly body: string;
}

/** The Odoo message posted when a deadline is extended (account_move.py:125-129). */
export function deadlineAdjustedMessage(deadline: string, eventId: string | number | null): string {
  const event = eventId === null ? 'None' : String(eventId);
  return `The KSeF submission deadline was adjusted to ${deadline} based on availability announcement ${event}.`;
}

function messageKey(message: LatarniaMessage): string {
  return JSON.stringify([message.eventId ?? null, message.type ?? null]);
}

function compareEnd(left: LatarniaMessage, right: LatarniaMessage): number {
  const leftEnd = left.end ?? '';
  const rightEnd = right.end ?? '';
  return leftEnd < rightEnd ? -1 : leftEnd > rightEnd ? 1 : 0;
}

/**
 * reconcile_latarnia's first loop (account_move.py:132-137): keep the highest
 * version per (eventId, type); an equal version keeps the later entry, like the
 * >= test and dict assignment in Odoo. Sorted by the raw 'end' string.
 */
export function latestLatarniaMessages(messages: readonly LatarniaMessage[]): LatarniaMessage[] {
  const latest = new Map<string, LatarniaMessage>();
  for (const message of messages) {
    const key = messageKey(message);
    const version = message.version ?? 0;
    const latestVersion = latest.get(key)?.version ?? -1;
    if (version >= latestVersion) {
      latest.set(key, message);
    }
  }
  return [...latest.values()].sort(compareEnd);
}

/**
 * _l10n_pl_edi_event_overlaps_submission_period (account_move.py:98-102): the
 * event starts before the deadline and the invoice was prepared before the
 * event ended.
 */
export function eventOverlapsSubmissionPeriod(
  move: OfflineMoveDeadline,
  eventStart: Date,
  eventEnd: Date,
): boolean {
  return move.preparedAt <= eventEnd && warsawDate(eventStart) <= move.deadline;
}

/**
 * _l10n_pl_edi_apply_deadline_event (account_move.py:104-129): extend each
 * matching move's deadline to N working days after the Warsaw date of the
 * event end, never shortening it. A maintenance event matches when the invoice
 * was prepared during it; a failure event when it overlaps the submission
 * period. Odoo also posts the returned message.
 */
export function applyDeadlineEvent(input: {
  readonly moves: readonly OfflineMoveDeadline[];
  readonly message: LatarniaMessage;
  readonly workingDays: number;
  readonly maintenance?: boolean;
}): DeadlineUpdate[] {
  const eventStart = parseLatarniaDatetime(input.message.start);
  const eventEnd = parseLatarniaDatetime(input.message.end);
  if (!eventStart || !eventEnd) {
    return [];
  }
  const deadline = addWorkingDays(warsawDate(eventEnd), input.workingDays);
  const eventId = input.message.eventId ?? null;
  const updates: DeadlineUpdate[] = [];
  for (const move of input.moves) {
    const applies = input.maintenance
      ? eventStart <= move.preparedAt && move.preparedAt <= eventEnd
      : eventOverlapsSubmissionPeriod(move, eventStart, eventEnd);
    if (!applies || move.deadline >= deadline) {
      continue;
    }
    updates.push({
      moveId: move.id,
      deadline,
      eventId,
      body: deadlineAdjustedMessage(deadline, eventId),
    });
  }
  return updates;
}

export interface ReconcileLatarniaInput {
  readonly moves: readonly OfflineMoveDeadline[];
  readonly statusData: LatarniaStatusData | null;
  readonly messages: readonly LatarniaMessage[] | null;
  readonly now: Date;
}

export interface ReconcileLatarniaResult {
  readonly status: string | null;
  readonly activeMessage: LatarniaMessage | null;
  readonly deadlineUpdates: readonly DeadlineUpdate[];
}

/**
 * _l10n_pl_edi_reconcile_latarnia (account_move.py:131-156): apply the ended
 * maintenance and failure announcements to the deadlines, then return the
 * current Latarnia status with the first announcement of that category. An
 * active maintenance also extends the deadline from its (possibly future) end.
 * Updates are threaded move by move, like Odoo's in-place recordset writes.
 */
export function reconcileLatarnia(input: ReconcileLatarniaInput): ReconcileLatarniaResult {
  const deadlines = new Map(input.moves.map((move) => [move.id, move.deadline]));
  const currentMoves = (): OfflineMoveDeadline[] =>
    input.moves.map((move) => ({ ...move, deadline: deadlines.get(move.id) ?? move.deadline }));
  const deadlineUpdates: DeadlineUpdate[] = [];
  const record = (updates: readonly DeadlineUpdate[]): void => {
    for (const update of updates) {
      deadlines.set(update.moveId, update.deadline);
    }
    deadlineUpdates.push(...updates);
  };

  for (const message of latestLatarniaMessages(input.messages ?? [])) {
    const eventEnd = parseLatarniaDatetime(message.end);
    if (!eventEnd || eventEnd > input.now) {
      continue;
    }
    if (message.category === 'MAINTENANCE') {
      record(
        applyDeadlineEvent({ moves: currentMoves(), message, workingDays: 1, maintenance: true }),
      );
    } else if (
      (message.category === 'FAILURE' || message.category === 'TOTAL_FAILURE') &&
      message.type === 'FAILURE_END'
    ) {
      record(applyDeadlineEvent({ moves: currentMoves(), message, workingDays: 7 }));
    }
  }

  const status = input.statusData?.status ?? null;
  const activeMessage =
    (input.statusData?.messages ?? []).find((message) => message.category === status) ?? null;
  if (status === 'MAINTENANCE' && activeMessage) {
    record(
      applyDeadlineEvent({
        moves: currentMoves(),
        message: activeMessage,
        workingDays: 1,
        maintenance: true,
      }),
    );
  }
  return { status, activeMessage, deadlineUpdates };
}

/** The Latarnia statuses that pause submission (account_move.py:420). */
export function latarniaBlocksSubmission(status: string | null): boolean {
  return (LATARNIA_BLOCKING_STATUSES as readonly string[]).includes(status ?? '');
}

export interface LatarniaPausePlan {
  /** Whether the queue stops for this Latarnia status. */
  readonly blocked: boolean;
  /** When the cron runs again; null when nothing is queued. */
  readonly retryAt: Date | null;
  /** The moves whose next attempt is deferred to retryAt. */
  readonly moveIds: readonly string[];
}

/**
 * The pause branch of _cron_l10n_pl_edi_send_offline (account_move.py:420-427):
 * a maintenance or failure announcement stops the queue until the announced
 * end, or 20 minutes when there is no end. The moves are the queue refiltered
 * after the deadline reconciliation.
 */
export function latarniaPausePlan(input: {
  readonly status: string | null;
  readonly activeMessage: LatarniaMessage | null;
  readonly queuedMoveIds: readonly string[];
  readonly now: Date;
}): LatarniaPausePlan {
  if (!latarniaBlocksSubmission(input.status)) {
    return { blocked: false, retryAt: null, moveIds: [] };
  }
  if (input.queuedMoveIds.length === 0) {
    return { blocked: true, retryAt: null, moveIds: [] };
  }
  const eventEnd = parseLatarniaDatetime(input.activeMessage?.end);
  const retryAt = eventEnd ?? new Date(input.now.getTime() + LATARNIA_RECHECK_MS);
  return { blocked: true, retryAt, moveIds: input.queuedMoveIds };
}
