// Public entry point: pure ports of Odoo 20 marketing_card_event behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, storage, views, controllers and assets are not ported;
// docs/diff/marketing_card_event.md maps every method to ported or gap.

export type { Domain, DomainLeaf } from './lib/mailing';

export type { TargetUrlPlaceholderInput, RecordUrlInput } from './lib/card-campaign';
// MailingDomainInput is in mailing; re-export below via lib/mailing
export {
  getAllowedEventModelNames,
  computeTargetUrlPlaceholder,
  getRecordUrl,
} from './lib/card-campaign';

export { getMailingDomainEventId, transformMailingDomain } from './lib/mailing';

export { computeMailingDomain } from './lib/mailing.domain';

export type { MailingDomainInput } from './lib/mailing.domain';
