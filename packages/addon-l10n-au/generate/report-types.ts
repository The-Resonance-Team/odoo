/** Row shapes of the generated AU BAS report bundle. */

export interface References {
  taxTags: string[];
  lineCodes: string[];
  foreignLineCodes: string[];
  accountCodes: string[];
}

export interface ExpressionRow {
  xmlid: string;
  lineXmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  sequence: number;
  references: References;
}

export interface LineRow {
  xmlid: string;
  code: string | null;
  name: { en_US?: string };
  hierarchyLevel: number;
  sequence: number;
  parentXmlid: string | null;
  foldability: string;
  childXmlids: string[];
  expressions: ExpressionRow[];
}

export interface ColumnRow {
  xmlid: string;
  sequence: number;
  name: { en_US?: string };
  expressionLabel: string;
}

export interface ReportRow {
  xmlid: string;
  name: { en_US?: string };
  rootReportXmlid: string | null;
  countryXmlid: string | null;
  filterMultiCompany: string | null;
  allowForeignVat: boolean | null;
  defaultOpeningDateFilter: string | null;
  onlyTaxExigible: boolean | null;
  sequence: number;
  columns: ColumnRow[];
  lines: LineRow[];
  expressions: ExpressionRow[];
}
