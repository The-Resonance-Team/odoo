// Port of the /json/2 request decisions.
// Source: odoo-old/addons/rpc/controllers/json2.py (pinned 67611077d3ee)
//   WebJson2Controller._web_json_2_rpc_readonly :22-34
//   WebJson2Controller.web_json_2_404           :44-46
//   WebJson2Controller.web_json_2_rpc           :57-90
//
// The method resolution itself is the ORM's get_public_method (odoo/orm/models.py
// :199-226); the caller reports its outcome as Json2MethodState.

/** One class of the model MRO, as the readonly walk sees it. */
export interface Json2MethodLookup {
  /** `getattr(cls, method_name, None) is not None`. */
  readonly hasMethod: boolean;
  /** `method._readonly`, when the method has the attribute. */
  readonly readonly?: boolean;
}

export interface Json2ReadonlyInput {
  /** `request.registry[model_name]` resolved: the model and method args exist. */
  readonly modelExists: boolean;
  /** `Model.mro()`, most specific class first. */
  readonly mro: readonly Json2MethodLookup[];
}

/**
 * `_web_json_2_rpc_readonly`: a missing model or method is readonly (no
 * read/write cursor is needed to send a 404); otherwise the first MRO class
 * with the method and a `_readonly` attribute decides; false if none does.
 */
export function json2RpcReadonly(input: Json2ReadonlyInput): boolean {
  if (!input.modelExists) {
    return true;
  }
  for (const cls of input.mro) {
    if (cls.hasMethod && cls.readonly !== undefined) {
      return cls.readonly;
    }
  }
  return false;
}

/** The 404 body of /json/2 and /json/2/<subpath>. */
export const JSON2_NOT_FOUND_MESSAGE = 'Did you mean POST /json/2/<model>/<method>?';

/** The default method parameters: `ids=()`, `context=frozendict()`, **kwargs. */
export function json2ParameterDefaults(): { ids: number[]; context: Record<string, unknown> } {
  return { ids: [], context: {} };
}

/** What `get_public_method` decided about the requested method. */
export type Json2MethodState =
  /** Not defined or not callable: it raises AttributeError. */
  | 'missing'
  /** Name starts with an underscore or is unsafe: AccessError. */
  | 'private'
  /** classmethod/staticmethod or @api.private: AccessError. */
  | 'not-remote'
  | 'public';

export interface Json2CallInput {
  readonly model: string;
  readonly method: string;
  /** `request.env[model]` resolved. */
  readonly modelExists: boolean;
  readonly methodState: Json2MethodState;
  /** `hasattr(func, '_api_model')`. */
  readonly isApiModel: boolean;
  readonly ids: readonly number[];
  /** `inspect.signature(func).bind(records, **kwargs)` succeeded. */
  readonly signatureAccepts: boolean;
  /** `str(exc)` of the TypeError when binding failed. */
  readonly bindErrorMessage?: string;
}

export interface Json2CallRejected {
  readonly ok: false;
  /** The HTTP status the controller's exception maps to. */
  readonly status: 403 | 404 | 422;
  readonly message: string;
}

export type Json2CallDecision = { readonly ok: true } | Json2CallRejected;

/**
 * `web_json_2_rpc` validation order: model, public method, ids on an
 * api.model method, then argument binding. Calling the method and turning a
 * recordset result into ids stay with the caller.
 */
export function planJson2Call(input: Json2CallInput): Json2CallDecision {
  if (!input.modelExists) {
    return { ok: false, status: 404, message: `the model '${input.model}' does not exist` };
  }
  switch (input.methodState) {
    case 'missing':
      return {
        ok: false,
        status: 404,
        message: `The method '${input.model}.${input.method}' does not exist`,
      };
    case 'private':
      return {
        ok: false,
        status: 403,
        message: `Private methods (such as '${input.model}.${input.method}') cannot be called remotely.`,
      };
    case 'not-remote':
      return {
        ok: false,
        status: 403,
        message: `The method '${input.model}.${input.method}' cannot be called remotely.`,
      };
    case 'public':
      break;
  }
  if (input.isApiModel && input.ids.length > 0) {
    return {
      ok: false,
      status: 422,
      message: `cannot call ${input.model}.${input.method} with ids`,
    };
  }
  if (!input.signatureAccepts) {
    return { ok: false, status: 422, message: input.bindErrorMessage ?? '' };
  }
  return { ok: true };
}
