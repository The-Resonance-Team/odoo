// HTTP/WebSocket message routing decisions.
// Source: odoo-old/addons/iot_drivers/tools/communication.py (pinned 67611077d3ee):
// - handle_message :15-115

export type CommunicationType = 'lp' | 'ws' | string;

export interface MessageInput {
  readonly messageType: string;
  readonly communicationType: CommunicationType;
  readonly sessionId?: string;
  readonly deviceIdentifier: string;
  readonly iotIdentifier: string;
  readonly serverUrl?: string;
  readonly actionData?: Readonly<Record<string, unknown>>;
  readonly token?: string;
  readonly status?: unknown;
  readonly useCustomHandlers?: boolean;
}

export interface BaseResponse {
  readonly owner: string;
  readonly session_id: string;
  readonly iot_box_identifier: string;
  readonly device_identifier: string;
}

export type MessagePlan =
  | {
      readonly kind: 'iot_action';
      readonly deviceIdentifier: string;
      readonly response: BaseResponse & { readonly status: 'disconnected' };
    }
  | {
      readonly kind: 'iot_action';
      readonly deviceIdentifier: string;
      readonly base: BaseResponse;
      readonly actionData: Readonly<Record<string, unknown>>;
    }
  | { readonly kind: 'server_clear'; readonly response: Record<string, never> }
  | {
      readonly kind: 'server_update';
      readonly serverUrl?: string;
      readonly response: Record<string, never>;
    }
  | {
      readonly kind: 'restart_odoo';
      readonly delaySeconds: number;
      readonly response: BaseResponse & { readonly status: 'success' };
    }
  | {
      readonly kind: 'remote_debug';
      readonly response:
        | Record<string, never>
        | (Omit<BaseResponse, 'device_identifier'> & {
            readonly device_identifier: null;
            readonly status: 'success';
            readonly result: { readonly enabled: boolean };
          });
      readonly toggle?: string;
      readonly shouldToggle: boolean;
      readonly isWindows: boolean;
    }
  | {
      readonly kind: 'reset_password';
      readonly forbidden: boolean;
      readonly response?: BaseResponse & {
        readonly status: 'success';
        readonly result: { readonly password: string };
      };
    }
  | {
      readonly kind: 'test_protocol';
      readonly response: BaseResponse & { readonly status: 'success' };
    }
  | {
      readonly kind: 'test_connection';
      readonly response: BaseResponse & {
        readonly status: 'success';
        readonly result: { readonly lan_quality: unknown; readonly wan_quality: unknown };
      };
      readonly flashLeds: true;
    }
  | {
      readonly kind: 'toggle_custom_handlers';
      readonly useCustomHandlers?: boolean;
      readonly response: Record<string, never>;
    }
  | { readonly kind: 'unknown'; readonly response: Record<string, never> };

export function buildBaseResponse(input: {
  readonly sessionId?: string;
  readonly iotIdentifier: string;
  readonly deviceIdentifier: string;
}): BaseResponse {
  const session = input.sessionId ?? '0';
  return {
    owner: session,
    session_id: session,
    iot_box_identifier: input.iotIdentifier,
    device_identifier: input.deviceIdentifier,
  };
}

/**
 * Plan how to handle a controller/websocket message.
 * Mirrors communication.handle_message. Runtime side effects (HTTP calls,
 * restarts, LED flash, password generation, network checks) are represented as
 * plan fields; callers execute them.
 */
export function planMessageHandling(
  input: MessageInput & {
    readonly knownDevice: boolean;
    readonly isWindows: boolean;
    readonly generatedPassword?: string;
    readonly remoteDebugEnabled?: boolean;
    readonly lanQuality?: unknown;
    readonly wanQuality?: unknown;
  },
): MessagePlan {
  const base = buildBaseResponse({
    sessionId: input.sessionId,
    iotIdentifier: input.iotIdentifier,
    deviceIdentifier: input.deviceIdentifier,
  });

  switch (input.messageType) {
    case 'iot_action':
      if (!input.knownDevice) {
        return {
          kind: 'iot_action',
          deviceIdentifier: input.deviceIdentifier,
          response: { ...base, status: 'disconnected' },
        };
      }
      return {
        kind: 'iot_action',
        deviceIdentifier: input.deviceIdentifier,
        base,
        actionData: input.actionData ?? {},
      };
    case 'server_clear':
      return { kind: 'server_clear', response: {} };
    case 'server_update':
      return { kind: 'server_update', serverUrl: input.serverUrl, response: {} };
    case 'restart_odoo':
      return { kind: 'restart_odoo', delaySeconds: 2, response: { ...base, status: 'success' } };
    case 'remote_debug':
      if (input.isWindows) {
        return { kind: 'remote_debug', response: {}, shouldToggle: false, isWindows: true };
      }
      const response: Omit<BaseResponse, 'device_identifier'> & {
        readonly device_identifier: null;
        readonly status: 'success';
        readonly result: { readonly enabled: boolean };
      } = {
        owner: base.owner,
        session_id: base.session_id,
        iot_box_identifier: base.iot_box_identifier,
        device_identifier: null,
        status: 'success',
        result: { enabled: input.remoteDebugEnabled ?? false },
      };
      return {
        kind: 'remote_debug',
        shouldToggle: !input.status,
        isWindows: false,
        toggle: input.token,
        response,
      };
    case 'reset_password':
      if (input.communicationType !== 'ws') {
        return { kind: 'reset_password', forbidden: true };
      }
      return {
        kind: 'reset_password',
        forbidden: false,
        response: {
          ...base,
          status: 'success',
          result: { password: input.generatedPassword ?? '' },
        },
      };
    case 'test_protocol':
      return { kind: 'test_protocol', response: { ...base, status: 'success' } };
    case 'test_connection':
      return {
        kind: 'test_connection',
        flashLeds: true,
        response: {
          ...base,
          status: 'success',
          result: {
            lan_quality: input.lanQuality ?? null,
            wan_quality: input.wanQuality ?? null,
          },
        },
      };
    case 'toggle_custom_handlers':
      return {
        kind: 'toggle_custom_handlers',
        useCustomHandlers: input.useCustomHandlers,
        response: {},
      };
    default:
      return { kind: 'unknown', response: {} };
  }
}
