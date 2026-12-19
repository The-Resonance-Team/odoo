import { Module } from '@nestjs/common';

import { BusGateway } from './bus.gateway';
import { BusService } from './bus.service';

/** The web bus: in-process subscriptions and the /websocket endpoint. */
@Module({
  providers: [BusService, BusGateway],
  exports: [BusService],
})
export class BusModule {}
