// Pure parts of pos_stock's lot popup and `editLots` store flow: popup
// state, autocomplete sources, selection, confirmation, used-quantity
// aggregation, automatic lot selection and refund lot planning. Dialogs,
// notifications and date parsing stay with the caller.

export interface LotOption {
  id: number;
  name: string;
  productQty: number;
  expirationDate?: string | null;
}

export interface LotValue {
  text: string;
  id: number | string;
  expirationDate?: string | null;
}

export interface SelectLotState {
  value: string;
  values: LotValue[];
}

export interface LotSelection {
  create: boolean;
  id: number | string;
  label?: string;
  currentInput?: string;
  expirationDate?: string | null;
}

/** `SelectLotPopup.setup`: drop blank rows and prefill the single-lot value. */
export function buildSelectLotState(
  array: readonly { id: number; text: string }[],
  isSingleItem: boolean,
): SelectLotState {
  return {
    value: isSingleItem ? (array[0]?.text ?? '') : '',
    values: array
      .filter((item) => item.text.trim() !== '')
      .map((item) => ({ text: item.text.trim(), id: item.id })),
  };
}

export interface LotSourceOption {
  kind: 'existing' | 'create' | 'none';
  label: string;
  id?: number | string;
  expirationDate?: string | null;
  currentInput?: string;
}

/**
 * `getSources`: matching unused lots; otherwise a create entry when the popup
 * allows custom input and something was typed; otherwise a no-match entry.
 */
export function getLotSourceOptions(input: {
  options: readonly LotOption[];
  values: readonly LotValue[];
  customInput: boolean;
  currentInput: string;
}): LotSourceOption[] {
  const filteredOptions = input.options.filter(
    (option) =>
      option.name.includes(input.currentInput) &&
      !input.values.some((value) => value.text === option.name),
  );
  if (filteredOptions.length) {
    return filteredOptions.map((option) => ({
      kind: 'existing',
      id: option.id,
      label: option.name,
      expirationDate: option.expirationDate ?? null,
    }));
  }
  if (input.customInput && input.currentInput) {
    return [
      {
        kind: 'create',
        id: input.currentInput,
        label: 'Create Lot/Serial number...',
        currentInput: input.currentInput,
      },
    ];
  }
  return [{ kind: 'none', label: 'No existing Lot/Serial number found...' }];
}

export type LotNotification = 'duplicate' | 'invalid';

/** `onSelect`: refuse duplicates and non-created entries, else append/replace. */
export function applyLotSelection(input: {
  state: SelectLotState;
  lot: LotSelection;
  isSingleItem: boolean;
}): { state: SelectLotState; notification: LotNotification | null } {
  if (input.state.values.some((item) => item.text === input.lot.currentInput)) {
    return { state: input.state, notification: 'duplicate' };
  }
  if (!input.lot.create) {
    return { state: input.state, notification: 'invalid' };
  }
  const newItem: LotValue = input.lot.currentInput
    ? { text: input.lot.currentInput, id: input.lot.id }
    : {
        text: input.lot.label ?? '',
        id: input.lot.id,
        expirationDate: input.lot.expirationDate,
      };
  return {
    state: {
      values: input.isSingleItem ? [newItem] : [...input.state.values, newItem],
      value: input.isSingleItem ? newItem.text : '',
    },
    notification: null,
  };
}

/** `removeItem`: drop one selected value by id. */
export function removeLotSelection(values: readonly LotValue[], id: number | string): LotValue[] {
  return values.filter((item) => item.id !== id);
}

export interface ConfirmedLot {
  text: string;
  _id: number;
  expirationDate?: string | null;
  id?: number;
}

/**
 * `confirm`: select the typed value first, then keep the valid, unused,
 * allowed values, deduplicate by text when asked and attach the matching lot
 * id from the loaded array.
 */
export function confirmLots(input: {
  state: SelectLotState;
  options: readonly LotOption[];
  array: readonly { id: number; text: string }[];
  customInput: boolean;
  uniqueValues: boolean;
  isLotNameUsed: (value: string) => boolean;
  isSingleItem: boolean;
}): { state: SelectLotState; notification: LotNotification | null; result: ConfirmedLot[] } {
  const selection = applyLotSelection({
    state: input.state,
    lot: { create: true, currentInput: input.state.value, id: input.state.value },
    isSingleItem: input.isSingleItem,
  });
  const validItems = selection.state.values.filter((item) => {
    const itemValue = item.text.trim();
    return (
      itemValue !== '' &&
      !input.isLotNameUsed(itemValue) &&
      (input.customInput ||
        input.options.some((option) => option.name === itemValue) ||
        input.array.some((entry) => entry.text === itemValue))
    );
  });
  const filteredValues = input.uniqueValues
    ? [...new Map(validItems.map((item) => [item.text.trim(), item])).values()]
    : validItems;
  const result = filteredValues.map((item, index) => {
    const matchingLot = input.array.find((lot) => lot.text === item.text);
    return {
      text: item.text,
      _id: index,
      expirationDate: item.expirationDate,
      ...(matchingLot ? { id: matchingLot.id } : {}),
    };
  });
  return { state: selection.state, notification: selection.notification, result };
}

/** `onKeyDown`: Enter confirms once at least one value is selected. */
export function shouldConfirmOnKeyDown(key: string, valueCount: number): boolean {
  return key === 'Enter' && valueCount > 0;
}
