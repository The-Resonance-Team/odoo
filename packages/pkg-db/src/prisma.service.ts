import { Injectable } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { getPrisma } from './client';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly client = getPrisma();

  async onModuleInit(): Promise<void> {
    await this.client.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
