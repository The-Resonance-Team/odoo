# RPC endpoints

## Scope

Odoo 20 `rpc` is the HTTP surface of the XML-RPC, JSON-RPC and JSON-2
endpoints: four controllers, no models and no data. This slice ports its pure
behavior into `packages/addon-rpc`: one root entry point,
`packages/addon-rpc/index.ts`, with `lib/` private. Tests import only that
root file. `addon-rpc` imports no other package, so it sits in tier 1 of
`.dependency-cruiser.cjs`, the lowest addon tier.

The HTTP request and response objects, sessions, cursors, authentication, the
service dispatch and the ORM stay with the caller. What is ported is what the
controllers decide around them: how a value is marshalled into an XML-RPC
response, how an exception becomes an XML-RPC fault, whether a /json/2 call is
accepted and whether its route is readonly, the shared deprecation notice and
the version payload.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/rpc/`). Line numbers are that checkout's.

## Method mapping

### `controllers/__init__.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `RPC_DEPRECATION_NOTICE` | `6-11` | `RPC_DEPRECATION_NOTICE`, `rpcDeprecationNotice` | **Ported, verified**: the exact text and its single `%s` logger placeholder, interpolated as the logger does. |
| `_check_request` | `14-16` | none | **Out of scope**: closes the request cursor; cursors are the caller's. |
| `RPC.version` | `23-29` | `VERSION_ROUTES`, `versionPayload` | **Ported, verified** for the two routes and the `{version_info, version}` body. The HTTP JSON response is the caller's. |

### `controllers/json2.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `WebJson2Controller._web_json_2_rpc_readonly` | `22-34` | `json2RpcReadonly` | **Ported, verified**: a missing model is readonly, the first MRO class with the method and a `_readonly` attribute decides, a method without `_readonly` is skipped, and the default is false. |
| route decorators | `36-56` | none | **Out of scope**: HTTP routing, auth, bearer scope, allowed methods and session saving. |
| `WebJson2Controller.web_json_2_404` | `44-46` | `JSON2_NOT_FOUND_MESSAGE` | **Ported, verified** for the message. Raising the 404 is the caller's. |
| `WebJson2Controller.web_json_2_rpc` | `57-90` | `planJson2Call`, `json2ParameterDefaults` | **Ported, verified** for the validation order and messages: model 404, method 404 or 403, ids on an `api.model` method 422, signature binding 422. Model lookup, context, the call itself and turning a recordset result into ids are the caller's. |

### `controllers/jsonrpc.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `JSONRPC.jsonrpc` | `12-17` | `rpcDeprecationNotice` | **Gap**: only the shared deprecation notice is ported. `dispatch_rpc`, cursor handling and the JSON-RPC response envelope are the service and HTTP layer. |

### `controllers/xmlrpc.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fault code constants | `21-29` | `RPC_FAULT_CODES` | **Ported, verified**: the client-visible numbering, including the two codes that are both 1. |
| `CONTROL_CHARACTERS` | `31-32` | `CONTROL_CHARACTER_CODES` | **Ported, verified**: 0 to 31 without tab, newline and carriage return. |
| `xmlrpc_handle_exception_int` | `35-49` | `xmlrpcFaultForExceptionInt` | **Ported, verified** for every branch and its order: RedirectWarning 2, AccessError 4, AccessDenied 3, UserError (and subclasses) 2, otherwise 1 with the traceback. The handler also renders the fault; `dumpsXmlrpcResponse` does that here. |
| `xmlrpc_handle_exception_string` | `52-69` | `xmlrpcFaultForExceptionString` | **Ported, verified** for every branch and its order: RedirectWarning, MissingError, AccessError, AccessDenied, UserError, otherwise the unicode message with the traceback. |
| `OdooMarshaller.dump_frozen_dict` | `75-77` | `marshalXmlrpcValue` (`frozen-mapping`) | **Ported, verified**: a frozen mapping is a struct. |
| `OdooMarshaller.dump_bytes` | `79-83` | `marshalXmlrpcValue` (`bytes`) | **Ported, verified**: bytes are decoded to text, not sent as base64. |
| `OdooMarshaller.dump_datetime` | `85-88` | `marshalXmlrpcValue` (`datetime`) | **Ported, verified**: a backwards-compatible string, not `dateTime.iso8601`. |
| `OdooMarshaller.dump_date` | `91-93` | `marshalXmlrpcValue` (`date`) | **Ported, verified**: a date string. |
| `OdooMarshaller.dump_lazy` | `95-97` | `marshalXmlrpcValue` (`lazy`) | **Ported, verified**: the wrapped value is dispatched on its own type, not merely unwrapped. |
| `OdooMarshaller.dump_unicode` | `99-101` | `stripControlCharacters`, `marshalXmlrpcValue` (`string`) | **Ported, verified**: control characters are removed from every string. |
| `dispatch[MappingProxyType]` | `103` | `frozen-mapping` | **Ported, verified** as the frozen-mapping case. |
| `dispatch[bytes]` | `104` | `bytes` | **Ported, verified** as the bytes case. |
| `dispatch[datetime]` | `105` | `datetime` | **Ported, verified** as the datetime case. |
| `dispatch[date]` | `106` | `date` | **Ported, verified** as the date case. |
| `dispatch[lazy]` | `107` | `lazy` | **Ported, verified** as the lazy case. |
| `dispatch[str]` | `108` | `string` | **Ported, verified** as the string case. |
| `dispatch[Command]` | `109` | `command` | **Ported, verified**: a command marshals as an int, because `Command` is an `IntEnum` and dispatches to `int`. |
| `dispatch[Domain]` | `110` | `domain` | **Ported, verified**: a domain marshals as a list. |
| `dispatch[defaultdict]` | `111` | `default-dict` | **Ported, verified**: a defaultdict marshals as a struct. |
| `dispatch[Markup]` | `112` | `markup` | **Ported, verified**: markup marshals as its string value. |
| `dumps` | `115-122` | `dumpsXmlrpcResponse`, `dumpXmlrpcParams`, `dumpXmlrpcFault`, `dumpXmlrpcValue` | **Ported, verified** for the `methodResponse` wrapper, the params block, the fault struct and the `allow_none=False` rejection. |
| `XMLRPC._xmlrpc` | `132-137` | none | **Gap**: request-body parsing (`xmlrpc.client.loads`) and `dispatch_rpc` are not ported. The response half is `dumpsXmlrpcResponse`. |
| `XMLRPC.xmlrpc_1` | `139-156` | `xmlrpcFaultForExceptionString`, `rpcDeprecationNotice` | **Gap**: the HTTP Response, the exception re-raise and the logging are the caller's. Its fault decision and notice are ported. |
| `XMLRPC.xmlrpc_2` | `158-171` | `xmlrpcFaultForExceptionInt`, `rpcDeprecationNotice` | **Gap**: same split as `xmlrpc_1`; the fault decision is ported. |

### Odoo tests (`tests/test_xmlrpc.py`)

| Odoo test | Rewrite test | Status |
| --- | --- | --- |
| `test_xmlrpc_remove_control_characters` | `tests/control-characters.test.ts` | **Ported, verified**: the stored name keeps the control character, the XML-RPC text drops it. |
| `test_xmlrpc_frozendict_marshalling` | `tests/marshalling.test.ts` | **Ported, verified**: a frozendict marshals as a struct. |
| `test_xmlrpc_defaultdict_marshalling` | `tests/marshalling.test.ts` | **Ported, verified**: an empty defaultdict(int) reads as an empty struct. |
| `test_xmlrpc_datetime` | `tests/marshalling.test.ts` | **Ported, verified** for the marshalled format (`isoformat(" ", "seconds")`). The ORM create/read around it is out of scope. |
| `test_call_kw` | none | **Out of scope**: asserts that `call_kw` does not mutate kwargs, a service-layer invariant rather than rpc behavior. |
| `test_01_xmlrpc_login`, `test_xmlrpc_ir_model_search`, `test_xmlrpc_read_group`, `test_xmlrpc_name_search`, `test_xmlrpc_html_field`, `test_jsonrpc_read_group`, `test_jsonrpc_name_search`, `test_xmlrpc_attachment_raw`, `TestAPIKeys.*` | none | **Out of scope**: database, HTTP and ORM integration; no pure expectation beyond the marshalling above. |

## Gaps

- **Request parsing**: `xmlrpc.client.loads` (with `use_datetime=True`),
  JSON-RPC envelope parsing and the /json/2 body parsing are not ported. The
  rewrite's HTTP layer is expected to own them.
- **Service dispatch and authentication**: `dispatch_rpc`, `model.call_kw`,
  API-key authentication and the cursor lifecycle are not ported.
- **HTTP plumbing**: routes, auth, bearer scope, CSRF, session saving, the
  `text/xml` response, the re-raised exception and its `error_response`, and
  the JSON-RPC error envelope.
- **Exception introspection**: `sys.exc_info()`, `traceback.format_exception`
  and `odoo.tools.exception_to_unicode` stay with the caller, which supplies
  the MRO names and text.
- **ORM method resolution**: `get_public_method` (odoo/orm/models.py
  :199-226) is the ORM's; the caller reports its outcome as
  `Json2MethodState`.
- **Result conversion**: `isinstance(result, BaseModel) -> result.ids` and the
  actual method call are the caller's.
- **Logging**: the deprecation warning itself is not emitted, only its text.
- **XML-RPC client constants**: keeping the fault codes in sync with clients
  is a client-side concern.

## Verified versus unknown

**Verified** by the 70 tests in `packages/addon-rpc/tests/` (seven files):
control-character stripping, the deprecation notice text, the version
payload, both fault handlers with every branch and branch order, every
marshaller dispatch entry, XML escaping and response/fault serialization,
`none` rejection, the /json/2 readonly walk and the /json/2 validation order
and messages. Expected values are transcribed from the Odoo source and the
named Odoo tests; no differential run against a live Odoo is included.

**Unknown**: live Odoo wire compatibility of the generated XML (whitespace and
double formatting), `xmlrpc.client.loads` behavior on malformed requests,
translated exception messages, and the HTTP status/error-envelope behavior of
each route.

## Intentional differences

- The marshaller input is a tagged union (`XmlrpcInput`): JS cannot tell
  Python's exact types apart (`datetime` vs `date`, `Command` vs `int`,
  `Markup` vs `str`, `defaultdict` vs `dict`, a lazy vs its value), and the
  Odoo dispatch table keys on the exact type.
- The fault handlers take an `RpcExceptionInfo` (MRO class names, message,
  traceback text) instead of an exception object, and return the fault
  decision instead of the rendered XML string.
- Dates follow the repo convention: a `Date` whose UTC fields carry the
  naive wall clock.
- Doubles are written with JS number text plus a guaranteed decimal point;
  Python's `repr` can differ for very large or very small magnitudes.
- `bytes` are decoded as strict UTF-8 (`TextDecoder` with `fatal`), so invalid
  input throws a `TypeError` rather than raising a `UnicodeDecodeError`
  wrapper.
- Struct members keep JS object key order, so integer-like keys may not keep
  insertion order.
- The 404 model message quotes the name with single quotes; Python's `!r`
  switches to double quotes when the name itself contains a single quote.
- `json2RpcReadonly` takes one `modelExists` flag, where Odoo returns early on
  a missing model, a missing method or an unknown model name.

## Evidence

`odoo-old/addons/rpc/controllers/__init__.py`,
`odoo-old/addons/rpc/controllers/json2.py`,
`odoo-old/addons/rpc/controllers/jsonrpc.py`,
`odoo-old/addons/rpc/controllers/xmlrpc.py`,
`odoo-old/addons/rpc/tests/test_xmlrpc.py`,
`odoo-old/odoo/exceptions.py`,
`odoo-old/odoo/orm/models.py` (`get_public_method`),
`odoo-old/odoo/orm/fields_temporal.py` (`Date.to_string`, `Datetime.to_string`),
and the tests under `packages/addon-rpc/tests/`.
