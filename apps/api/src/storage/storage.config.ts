import type { ConfigService } from '@nestjs/config';
import { S3Disk } from '@nestjs/storage';
import type { StorageModuleOptions } from '@nestjs/storage';

/** One private R2 bucket. Credentials are read by S3Disk from AWS_* env vars. */
export function createStorageOptions(config: ConfigService): StorageModuleOptions {
  return {
    default: 'private',
    disks: {
      private: new S3Disk({
        endpoint: config.getOrThrow<string>('S3_ENDPOINT'),
        region: config.getOrThrow<string>('S3_REGION'),
        bucket: config.getOrThrow<string>('S3_BUCKET'),
      }),
    },
  };
}
