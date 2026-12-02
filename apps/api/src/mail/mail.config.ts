import type { ConfigService } from '@nestjs/config';
import { FileMailTransport } from '@nestjs/mail';
import type { MailModuleOptions } from '@nestjs/mail';

/** Development transport writes .eml files; no external mail credentials yet. */
export function createMailOptions(config: ConfigService): MailModuleOptions {
  return {
    transport: new FileMailTransport({
      directory: config.getOrThrow<string>('MAIL_ROOT'),
    }),
    from: config.getOrThrow<string>('MAIL_FROM'),
  };
}
