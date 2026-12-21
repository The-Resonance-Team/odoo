import { Module } from '@nestjs/common';

import { WebController } from './web.controller';
import { WebImageController } from './web.image.controller';
import { WebImageService } from './web.image';
import { WebService } from './web.service';

@Module({
  controllers: [WebController, WebImageController],
  providers: [WebService, WebImageService],
})
export class WebModule {}
