// Driver action dispatch decisions.
// Source: odoo-old/addons/iot_drivers/driver.py (pinned 67611077d3ee):
// - Driver.action :63-107
// - Driver.disconnect/status :108-116

export interface DriverActionData {
  readonly action?: string;
  readonly action_unique_id?: string;
  readonly session_id?: string;
  readonly [key: string]: unknown;
}

export interface DriverActionResponse {
  readonly status: 'success' | 'error' | 'duplicate' | 'disconnected';
  readonly result?: unknown;
  readonly session_id?: string;
  readonly owner?: string;
}

export interface ActionPlan {
  readonly response: DriverActionResponse;
  /** Whether the action unique id should be recorded before execution. */
  readonly recordActionId?: string;
  /** Whether a recorded action unique id must be removed after an error. */
  readonly rollbackActionId?: string;
  /** Whether device_changed should be emitted (non-printer/payment). */
  readonly emitDeviceChanged: boolean;
  /** The device.data fields to mutate before/around execution. */
  readonly dataPatch: Readonly<Record<string, string>>;
}

/**
 * Decide the response for a duplicate action.
 * Mirrors driver.py:67-75: a known action_unique_id returns duplicate and is
 * not executed.
 */
export function isDuplicateAction(
  actionUniqueId: string | undefined,
  recentActionIds: ReadonlySet<string> | Readonly<Record<string, unknown>>,
): boolean {
  if (!actionUniqueId) return false;
  if (recentActionIds instanceof Set) return recentActionIds.has(actionUniqueId);
  return Object.prototype.hasOwnProperty.call(recentActionIds, actionUniqueId);
}

export interface ActionExecutionInput {
  readonly data: DriverActionData;
  readonly deviceType: string;
  readonly recentActionIds: ReadonlySet<string> | Readonly<Record<string, unknown>>;
  readonly run: (action: string, data: DriverActionData) => unknown;
}

export interface ActionExecutionResult extends ActionPlan {
  readonly action: string;
}

/**
 * Execute a driver action with Odoo's dedupe/session/response rules.
 * Mirrors Driver.action. Side effects (event emission, registry mutation) are
 * reported in the returned plan; the caller performs them.
 */
export function executeDriverAction(input: ActionExecutionInput): ActionExecutionResult {
  const action = input.data.action ?? '';
  const actionUniqueId = input.data.action_unique_id;
  const sessionId = input.data.session_id;
  const dataPatch: Record<string, string> = {};
  if (sessionId) {
    dataPatch.owner = sessionId;
    dataPatch.session_id = sessionId;
  }

  if (isDuplicateAction(actionUniqueId, input.recentActionIds)) {
    return {
      action,
      response: { status: 'duplicate' },
      emitDeviceChanged: false,
      dataPatch,
    };
  }

  try {
    const raw = input.run(action, input.data);
    const isPrinterOrPayment = input.deviceType === 'printer' || input.deviceType === 'payment';
    const result = isPrinterOrPayment ? 'pending' : raw;
    const response: DriverActionResponse = {
      status: 'success',
      result,
      session_id: sessionId,
    };
    const finalResponse = !isPrinterOrPayment ? { ...response, owner: sessionId } : response;
    return {
      action,
      response: finalResponse,
      recordActionId: actionUniqueId,
      emitDeviceChanged: !isPrinterOrPayment,
      dataPatch,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      action,
      response: { status: 'error', result: message, session_id: sessionId },
      recordActionId: actionUniqueId,
      rollbackActionId: actionUniqueId,
      emitDeviceChanged: false,
      dataPatch,
    };
  }
}

export function shouldEmitDeviceChanged(deviceType: string): boolean {
  return deviceType !== 'printer' && deviceType !== 'payment';
}
