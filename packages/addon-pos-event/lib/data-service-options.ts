// Pure port of the pos_event data service options patch.
// Source: odoo-old/addons/pos_event/static/src/app/models/
// data_service_options.js (pinned 67611077d3ee) :4-28. The base order
// predicate canBeRemovedFromIndexedDB is point_of_sale and an input here.

export interface RemovableOrderRef {
  readonly canBeRemovedFromIndexedDB: boolean;
}

export interface RegistrationRemovalRecord {
  readonly posOrderLineId?: { readonly order?: RemovableOrderRef } | null;
}

export interface RegistrationAnswerRemovalRecord {
  readonly registrationId?: {
    readonly posOrderLineId?: { readonly order?: RemovableOrderRef } | null;
  } | null;
}

/** The `event.registration` table condition: unlinked or its order can be removed. */
export function canRemoveEventRegistration(record: RegistrationRemovalRecord): boolean {
  return !record.posOrderLineId || Boolean(record.posOrderLineId.order?.canBeRemovedFromIndexedDB);
}

/** The `event.registration.answer` condition through its registration and line. */
export function canRemoveEventRegistrationAnswer(record: RegistrationAnswerRemovalRecord): boolean {
  return (
    !record.registrationId ||
    Boolean(record.registrationId.posOrderLineId?.order?.canBeRemovedFromIndexedDB)
  );
}

export const POS_EVENT_DYNAMIC_MODELS = [
  'event.registration',
  'event.registration.answer',
] as const;

export const POS_EVENT_PROHIBITED_AUTO_LOADED_MODELS = ['event.registration'] as const;

export interface DataServiceTableEntry {
  readonly key: string;
  readonly condition: (record: unknown) => boolean;
}

export interface DataServiceOptionsParts {
  readonly databaseTable: Readonly<Record<string, DataServiceTableEntry>>;
  readonly dynamicModels: readonly string[];
  readonly prohibitedAutoLoadedModels: readonly string[];
}

/** Extends the base data service options with the two event tables and lists. */
export function extendPosEventDataServiceOptions(
  base: DataServiceOptionsParts,
): DataServiceOptionsParts {
  return {
    databaseTable: {
      ...base.databaseTable,
      'event.registration': {
        key: 'uuid',
        condition: canRemoveEventRegistration as unknown as (record: unknown) => boolean,
      },
      'event.registration.answer': {
        key: 'uuid',
        condition: canRemoveEventRegistrationAnswer as unknown as (record: unknown) => boolean,
      },
    },
    dynamicModels: [...base.dynamicModels, ...POS_EVENT_DYNAMIC_MODELS],
    prohibitedAutoLoadedModels: [
      ...base.prohibitedAutoLoadedModels,
      ...POS_EVENT_PROHIBITED_AUTO_LOADED_MODELS,
    ],
  };
}
