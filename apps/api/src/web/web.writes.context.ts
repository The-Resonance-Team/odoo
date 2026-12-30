/** Business context only. This is never a principal, state or field override. */
export interface WriteContext {
  readonly fromServicesAndMaterial?: boolean;
}

/** Python truthiness for the JSON values accepted by kwargs.context. */
export function writeContext(value: unknown): WriteContext {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const flag = (value as Record<string, unknown>).from_services_and_material;
  const enabled = Array.isArray(flag)
    ? flag.length > 0
    : flag !== null && typeof flag === 'object'
      ? Object.keys(flag).length > 0
      : Boolean(flag);
  return { fromServicesAndMaterial: enabled };
}
