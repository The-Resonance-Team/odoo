// Pure timing-slot availability helpers from self_order_service.js:332-378.

/** `get timingOptions` (self_order_service.js:332-378). */
export function buildTimingOptions(
  availabilities: Readonly<
    Record<
      string,
      readonly {
        readonly periode: string;
        readonly datetime: string | Date;
        readonly isFull: boolean;
      }[]
    >
  >,
  formatTime: (datetime: string | Date) => string,
): {
  readonly categories: Record<
    string,
    {
      readonly id: string;
      readonly subCategories: Record<
        string,
        {
          readonly id: string;
          readonly name: string;
          readonly options: readonly {
            readonly id: string;
            readonly name: string;
            readonly disabled: boolean;
          }[];
        }
      >;
    }
  >;
} {
  const categories: Record<
    string,
    {
      id: string;
      subCategories: Record<
        string,
        {
          id: string;
          name: string;
          options: { id: string; name: string; disabled: boolean }[];
        }
      >;
    }
  > = {};
  const periodeName = (periode: string): string => {
    if (periode === 'morning') return 'Morning';
    if (periode === 'afternoon') return 'Afternoon';
    if (periode === 'evening') return 'Evening';
    return 'Full Day';
  };
  for (const [date, slots] of Object.entries(availabilities)) {
    categories[date] = { id: date, subCategories: {} };
    for (const slot of slots) {
      categories[date]!.subCategories[slot.periode] ??= {
        id: slot.periode,
        name: periodeName(slot.periode),
        options: [],
      };
      categories[date]!.subCategories[slot.periode]!.options.push({
        id: formatSortableDateTime(slot.datetime),
        name: formatTime(slot.datetime),
        disabled: slot.isFull,
      });
    }
  }
  for (const dateId of Object.keys(categories)) {
    const subCategories = Object.values(categories[dateId]!.subCategories);
    if (
      subCategories.length === 0 ||
      subCategories.every((subCategory) => subCategory.options.length === 0)
    ) {
      delete categories[dateId];
    }
  }
  return { categories };
}

export function formatSortableDateTime(value: string | Date): string {
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}:${match[6] ?? '00'}`;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (part: number): string => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
