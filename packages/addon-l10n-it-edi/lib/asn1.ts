// ASN1 (DER/BER) node reader for PKCS#7 signed content.
//
// Source: odoo-old/addons/l10n_it_edi/tools/remove_signature.py
//   byte_to_bit_array           :36-38
//   bit_array_to_byte           :41-45
//   universal_tags              :119-150
//   Asn1Node and subclasses     :156-233
//   Reader                      :239-370

/** byte_to_bit_array (:36-38): the eight bits of a byte, most significant first. */
export function byteToBitArray(value: number): number[] {
  return Array.from({ length: 8 }, (_, index) => (value & (1 << (7 - index)) ? 1 : 0));
}

/** bit_array_to_byte (:41-45). */
export function bitArrayToByte(value: readonly number[]): number {
  let result = 0;
  const maxIndex = value.length - 1;
  for (let index = maxIndex; index >= 0; index -= 1) {
    result += value[index] << (maxIndex - index);
  }
  return result;
}

/** universal_tags (:119-150). */
export const UNIVERSAL_TAGS: Readonly<Record<number, string>> = {
  0: 'Zero',
  1: 'Boolean',
  2: 'Integer',
  3: 'BitString',
  4: 'OctetString',
  5: 'Null',
  6: 'ObjectIdentifier',
  7: 'ObjectDescriptor',
  8: 'External',
  9: 'Real',
  10: 'Enumerated',
  11: 'EmbeddedPDV',
  12: 'UTF8String',
  13: 'RelativeOid',
  16: 'Sequence',
  17: 'Set',
  18: 'NumericString',
  19: 'PrintableString',
  20: 'TeletexString',
  21: 'VideotexString',
  22: 'IA5String',
  23: 'UTCTime',
  24: 'GeneralizedTime',
  25: 'GraphicString',
  26: 'VisibleString',
  27: 'GeneralString',
  28: 'UniversalString',
  29: 'CharacterString',
  30: 'BMPString',
};

/** One parsed ASN1 node (Asn1Node :156-200). */
export class Asn1Node {
  readonly kind: string;
  readonly startOffset: number;
  readonly children: Asn1Node[] = [];
  readonly cls: string;
  readonly parent: Asn1Node | null;
  readonly name: string;
  length: number | '?';
  endOffset = 0;
  finalized = false;
  protected _content: Uint8Array | string | null = null;

  constructor(
    kind: string,
    startOffset: number,
    nodeLen: number | '?',
    cls: string,
    parent: Asn1Node | null = null,
  ) {
    this.parent = parent;
    parent?.children.push(this);
    this.kind = kind;
    this.startOffset = startOffset;
    this.cls = cls;
    this.name = this.constructor.name.replace('Node', '');
    this.length = nodeLen;
  }

  finalize(endOffset: number, content: Uint8Array | string | null = null): void {
    // Go through the setter: ObjectIdentifierNode converts its bytes there.
    this.content = content;
    this.length = endOffset - this.startOffset;
    this.endOffset = endOffset;
    this.finalized = true;
  }

  totalLength(): number | '?' {
    return this.length !== '?' ? this.length + 2 : '?';
  }

  get content(): Uint8Array | string | null {
    return this._content;
  }

  set content(content: Uint8Array | string | null) {
    this._content = content;
  }
}

/** Primitive Asn1 nodes contain pure data (PrimitiveNode :201-203). */
export class PrimitiveNode extends Asn1Node {}

/** Octet String node (OctetStringNode :206-208). */
export class OctetStringNode extends PrimitiveNode {}

/** Object Identifier node, its content rendered dotted (ObjectIdentifierNode :211-233). */
export class ObjectIdentifierNode extends PrimitiveNode {
  override get content(): string {
    return this._content as string;
  }

  override set content(content: Uint8Array | string | null) {
    let calc = 0;
    let result = '';
    [...(content as Uint8Array)].forEach((octet, index) => {
      // The first position is treated differently.
      if (index === 0) {
        result += `${Math.floor(octet / 40)}.${octet % 40}`;
        return;
      }
      // The most significant bit marks a continuation.
      calc = (calc << 7) + (octet % 0x80);
      const breakIt = !Math.floor(octet / 0x80);
      if (breakIt) {
        result += `.${calc}`;
        calc = 0;
      }
    });
    this._content = result;
  }
}

const NODE_CLASSES: Readonly<Record<string, typeof PrimitiveNode>> = {
  OctetStringNode,
  ObjectIdentifierNode,
};

/** ASN1 stream reader (Reader :239-370). */
export class Asn1Reader {
  offset = 0;
  root: Asn1Node | null = null;
  current_node: Asn1Node | null = null;
  parent_node: Asn1Node | null = null;
  open_nodes_stack: Asn1Node[] = [];
  last_open_node: Asn1Node | null = null;

  clear(): void {
    this.offset = 0;
    this.root = null;
    this.current_node = null;
    this.parent_node = null;
    this.open_nodes_stack = [];
    this.last_open_node = null;
  }

  finalizeLastOpenNode(): Asn1Node {
    this.last_open_node = this.open_nodes_stack.pop()!;
    this.last_open_node.finalize(this.offset, null);
    this.parent_node = this.last_open_node.parent;
    this.current_node = null;
    const finalizedNode = this.last_open_node;
    this.last_open_node = this.open_nodes_stack.length
      ? this.open_nodes_stack[this.open_nodes_stack.length - 1]
      : null;
    return finalizedNode;
  }

  /** build_from_stream (:267-310): yields every primitive node and every finalized container. */
  *buildFromStream(stream: Uint8Array): Generator<Asn1Node> {
    this.clear();
    while (this.offset < stream.length) {
      const startOffset = this.offset;
      this.last_open_node = this.open_nodes_stack.length
        ? this.open_nodes_stack[this.open_nodes_stack.length - 1]
        : null;

      const [definitionByte, afterDefinition] = this.consumeByte(stream, this.offset);
      this.offset = afterDefinition;
      const [nodeLen, , afterLength] = this.readLength(stream, this.offset);
      this.offset = afterLength;

      if (definitionByte === 0 && nodeLen === 0 && this.open_nodes_stack.length) {
        yield this.finalizeLastOpenNode();
        continue;
      }

      const node = this.createNode(definitionByte, nodeLen, startOffset, this.parent_node);
      this.current_node = node;
      if (!this.root) this.root = node;

      if (!(node instanceof PrimitiveNode)) {
        this.open_nodes_stack.push(node);
        this.last_open_node = node;
        this.parent_node = node;
      } else {
        const data = stream.slice(this.offset, this.offset + (node.length as number));
        this.offset += node.length as number;
        node.finalize(this.offset, data);
        yield node;
      }

      while (
        this.last_open_node &&
        !this.last_open_node.finalized &&
        this.last_open_node.length !== '?' &&
        this.last_open_node.startOffset + (this.last_open_node.totalLength() as number) <=
          this.offset
      ) {
        yield this.finalizeLastOpenNode();
      }
    }
    return this.root;
  }

  consumeByte(stream: Uint8Array, offset: number): [number, number] {
    return [stream[offset], offset + 1];
  }

  /** read_length (:314-345): short, indefinite ('?') or long form lengths. */
  readLength(stream: Uint8Array, offset: number): [number | '?', number, number] {
    const [firstByte, afterFirst] = this.consumeByte(stream, offset);
    offset = afterFirst;
    if (firstByte === 0) return [0, 1, offset];

    const bits = byteToBitArray(firstByte);
    if (!bits[0]) return [firstByte, 1, offset];
    if (!bits.slice(1).some(Boolean)) return ['?', 1, offset];

    const bytesRead = bitArrayToByte([0, ...bits.slice(1)]);
    let nodeLen = 0;
    for (let index = 0; index < bytesRead; index += 1) {
      const [currentByte, after] = this.consumeByte(stream, offset);
      offset = after;
      nodeLen = (nodeLen << 8) + currentByte;
    }
    return [nodeLen, bytesRead, offset];
  }

  /** create_node (:347-370). */
  createNode(
    definitionByte: number,
    nodeLen: number | '?',
    startOffset: number,
    parent: Asn1Node | null = null,
  ): Asn1Node {
    let targetClass: typeof Asn1Node = Asn1Node;
    let kind = nodeLen === '?' ? 'Indefinite' : 'Container';

    const bits = byteToBitArray(definitionByte);
    const classBits = bits.slice(0, 2).join('');
    const cls = (
      {
        '00': 'Universal',
        '01': 'Application',
        '10': 'Context-specific',
        '11': 'Private',
      } as Record<string, string>
    )[classBits];
    if (cls === 'Universal') {
      const isPrimitive = !bits[2];
      if (isPrimitive) {
        const tag = definitionByte % (1 << 5);
        const tagKind = UNIVERSAL_TAGS[tag];
        kind = tagKind ?? 'Container';
        if (tagKind) {
          targetClass = NODE_CLASSES[`${tagKind}Node`] ?? PrimitiveNode;
        }
      }
    }
    return new targetClass(kind, startOffset, nodeLen, cls, parent);
  }
}
