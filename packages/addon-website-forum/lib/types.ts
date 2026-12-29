// Shared plain-value shapes of the website_forum ports.

export type Id = number;

export interface SelectionEntry {
  readonly value: string;
  readonly label: string;
}

export type BreadcrumbItem = readonly [label: string, url: string];
