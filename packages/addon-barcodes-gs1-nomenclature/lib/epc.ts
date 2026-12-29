import { FNC1_CHAR } from './constants';
import { SCHEME_TEMPLATE, FIELD_TEMPLATE, PARTITION } from './epcModel';

type SchemeTemplate = (typeof SCHEME_TEMPLATE)[keyof typeof SCHEME_TEMPLATE];
type FieldTemplate = (typeof FIELD_TEMPLATE)[keyof typeof FIELD_TEMPLATE];
type PartitionTable = (typeof PARTITION)[keyof typeof PARTITION];

interface FieldState {
  readonly encoding: string;
  bitSize: number;
  digits?: number;
  readonly uriPortion?: string;
  offset: number | null;
  value: string | null;
}

interface EpcModel {
  readonly hexValue: bigint;
  readonly bitLength: number;
  readonly partition: string;
  readonly fields: Record<string, FieldState>;
  readonly template: SchemeTemplate;
}

const REGEX_IS_HEXA = /^[0-9a-f]+$/i;

function getBitLength(num: bigint): number {
  if (num === 0n) return 1;
  let bitLength = 0;
  let n = num;
  while (n > 0n) {
    n >>= 1n;
    bitLength++;
  }
  return bitLength;
}

function readBits(
  value: bigint,
  index: number,
  length: number,
  bitLength: number | null = null,
): bigint {
  if (index < 0 || length < 0) throw new Error('Index and length must be non-negative');
  if (bitLength === null) bitLength = getBitLength(value);
  const indexEnd = index + length;
  if (indexEnd > (bitLength as number))
    throw new Error('Index range exceeds bit length of the value');
  let read = value >> BigInt((bitLength as number) - indexEnd);
  const mask = (1n << BigInt(length)) - 1n;
  read &= mask;
  return read;
}

function missingBits(bitLength: number, standardSize = 16): number {
  const remainder = bitLength % standardSize;
  return remainder === 0 ? 0 : standardSize - remainder;
}

function decodeField(encoding: string, model: EpcModel, fieldName: string): unknown {
  switch (encoding) {
    case 'blank':
      return null;
    case 'integer':
      return decodeInteger(model, fieldName);
    case 'partition_table':
      return decodePartition(model, fieldName);
    case 'string':
      return decodeString(model, fieldName);
    default:
      throw new Error(`No decode function found for encoding: ${encoding}`);
  }
}

function decodeInteger(model: EpcModel, fieldName: string): string {
  const field = model.fields[fieldName];
  const value = readBits(model.hexValue, field.offset ?? 0, field.bitSize, model.bitLength);
  let res = value.toString();
  if (field.digits) res = res.padStart(field.digits, '0');
  return res;
}

function decodePartition(model: EpcModel, fieldName: string): null {
  const field = model.fields[fieldName];
  const partition = (PARTITION as Record<string, PartitionTable>)[model.partition];
  if (partition === undefined) throw new Error(`No partition found for value: ${model.partition}`);
  const value = readBits(model.hexValue, field.offset ?? 0, field.bitSize, model.bitLength);
  const fieldEntries = Object.entries(model.fields);
  const fieldIndex = fieldEntries.findIndex(([name]) => name === fieldName);
  if (fieldIndex === -1 || fieldIndex + 2 >= fieldEntries.length)
    throw new Error(`Field ${fieldName} or subsequent fields are not defined.`);
  const [nextFieldName1] = fieldEntries[fieldIndex + 1] as [string, FieldState];
  const [nextFieldName2] = fieldEntries[fieldIndex + 2] as [string, FieldState];
  model.fields[nextFieldName1].bitSize = partition[Number(value)].left_bit;
  model.fields[nextFieldName1].digits = partition[Number(value)].left_digit;
  model.fields[nextFieldName2].bitSize = partition[Number(value)].right_bit;
  model.fields[nextFieldName2].digits = partition[Number(value)].right_digit;
  return null;
}

function decodeString(model: EpcModel, fieldName: string): string {
  const field = model.fields[fieldName];
  const value = readBits(model.hexValue, field.offset ?? 0, field.bitSize, model.bitLength);
  const charLength = field.bitSize / 7;
  const charCodes: number[] = [];
  for (let i = 0; i < charLength; i++) {
    const res = Number(readBits(value, i * 7, 7, field.bitSize));
    if (res === 0) break;
    charCodes[i] = res;
  }
  return String.fromCharCode(...charCodes);
}

function toPureUri(model: EpcModel): string {
  const fieldEntries = Object.entries(model.fields);
  const [uriHeader, uriBody] = getSplitUri(model.template.uri_pure_tag);
  for (let i = 0; i < fieldEntries.length; i++) {
    const index = uriBody.indexOf(fieldEntries[i][1].uriPortion as string);
    if (index !== -1) {
      uriBody[index] = fieldEntries[i][1].value as string;
      if (fieldEntries[i][1].encoding === 'string') {
        uriBody[index] = encodeURIComponent(uriBody[index]);
      }
    }
  }
  return uriHeader + ':' + uriBody.join('.');
}

function getSplitUri(uri: string): [string, string[]] {
  const uriHeader = uri.split(':');
  const uriBody = uriHeader.pop() as string;
  return [uriHeader.join(':'), uriBody.split('.')];
}

function toElementString(model: EpcModel): string {
  const aiDict = model.template.ai_list;
  let elementString = '';
  let value: string | null;
  for (const [key, field] of Object.entries(aiDict)) {
    if (field === null) {
      value = getAi(key, model);
    } else {
      value = model.fields[field].value;
    }
    elementString += `${FNC1_CHAR}${key.padStart(2, '0')}${value}`;
  }
  return elementString;
}

function getAi(identifier: string, model: EpcModel): string {
  switch (identifier) {
    case '0':
      return getAi00(model);
    case '1':
      return getAi01(model);
    case '414':
      return getAi414(model);
    default:
      throw new Error(
        `No extrapolation function found for the GS1 Application Identifier (${identifier.padStart(2, '0')})`,
      );
  }
}

function getAi00(model: EpcModel): string {
  const companyPrefix = model.fields.company_prefix;
  const serialInteger = model.fields.serial_integer;
  const extensionDigit = serialInteger.value!.substr(0, 1);
  const serialRefRemainder = serialInteger.value!.substr(1);
  const ssccToCheck = extensionDigit + companyPrefix.value + serialRefRemainder;
  const checkdigit = getGs1Checksum(ssccToCheck);
  return ssccToCheck + checkdigit;
}

function getAi01(model: EpcModel): string {
  const companyPrefix = model.fields.company_prefix;
  const itemReference = model.fields.item_reference;
  const indicator = itemReference.value!.substr(0, 1);
  const itemRefRemainder = itemReference.value!.substr(1);
  const gtinToCheck = indicator + companyPrefix.value + itemRefRemainder;
  const checkdigit = getGs1Checksum(gtinToCheck);
  return gtinToCheck + checkdigit;
}

function getAi414(model: EpcModel): string {
  const companyPrefix = model.fields.company_prefix;
  const locationReference = model.fields.location_reference;
  const glnToCheck = companyPrefix.value! + locationReference.value!;
  const checkdigit = getGs1Checksum(glnToCheck);
  return glnToCheck + checkdigit;
}

export function getGs1Checksum(data: string): string {
  const offset = 17 - data.length;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const value = parseInt(data.charAt(i), 10);
    if ((i + offset) % 2 === 0) sum += value * 3;
    else sum += value;
  }
  return ((10 - (sum % 10)) % 10).toString();
}

export function isValidEpcFormat(hexString: string): boolean {
  if (hexString.length < 2) return false;
  const headerString = hexString.substring(0, 2);
  if (!REGEX_IS_HEXA.test(headerString)) return false;
  const header = parseInt(headerString, 16);
  const template = (SCHEME_TEMPLATE as Record<number, SchemeTemplate | undefined>)[header];
  return template?.length === hexString.length && REGEX_IS_HEXA.test(hexString);
}

export function decode(hexString: string, asURI = false): string {
  let hexValue: bigint;
  try {
    hexValue = BigInt('0x' + hexString);
  } catch {
    return hexString;
  }
  const bitLength = getBitLength(hexValue);
  const headerRealBitCount = 8 - missingBits(bitLength, 8);
  const header = Number(readBits(hexValue, 0, headerRealBitCount, bitLength));
  const template = (SCHEME_TEMPLATE as Record<number, SchemeTemplate | undefined>)[header];
  if (template === undefined) return hexString;
  const model: EpcModel = {
    hexValue,
    bitLength,
    partition: template.partition,
    fields: {},
    template,
  };
  for (let i = 0; i < template.fields_template.length; i++) {
    const fieldName = template.fields_template[i];
    const fieldTemplate = (FIELD_TEMPLATE as Record<string, FieldTemplate>)[fieldName];
    const fieldBitCount = template.fields_bit_count[i];
    model.fields[fieldName] = {
      encoding: fieldTemplate.encoding,
      bitSize: i === 0 ? headerRealBitCount : fieldBitCount,
      uriPortion: 'uri_portion' in fieldTemplate ? fieldTemplate.uri_portion : undefined,
      offset: i === 0 ? 0 : null,
      value: i === 0 ? header.toString() : null,
    };
  }
  const fieldEntries = Object.entries(model.fields);
  for (let i = 1; i < fieldEntries.length; i++) {
    const [fieldName, fieldInfo] = fieldEntries[i] as [string, FieldState];
    const previousField = fieldEntries[i - 1][1] as FieldState;
    fieldInfo.offset = (previousField.offset ?? 0) + previousField.bitSize;
    fieldInfo.value = decodeField(fieldInfo.encoding, model, fieldName) as string | null;
  }
  if (asURI) return toPureUri(model);
  return toElementString(model);
}
