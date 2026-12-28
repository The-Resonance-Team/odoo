// Shared structural types for the pos_glory_cash port.

export type GloryRequestInfo = {
  requestName: string;
  responseName: string;
};

export type GloryXmlElement =
  | string
  | {
      name: string;
      attributes?: Record<string, string>;
      children?: readonly GloryXmlElement[];
    };
