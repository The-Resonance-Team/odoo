import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter({ trustProxy: 'loopback' }),
    { instrument: ObserveInstrument },
  );
  const config = app.get(ConfigService);

  // Call before listen; the same origins are passed to AuthenticationModule.
  app.enableCsrfProtection({
    trustedOrigins: [config.getOrThrow<string>('WEB_ORIGIN')],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const documentFactory = () =>
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Odoo Rewrite API').setVersion('0.1').build(),
    );
  SwaggerModule.setup('docs', app, documentFactory);

  await app.enableShutdownHooks().listen(config.getOrThrow<number>('PORT'));
}

void bootstrap();
