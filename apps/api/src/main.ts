import { NestFactory } from '@nestjs/core';
import { AppModule } from '@api/app.module.js';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser('my-secret'));
  app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
  await app.listen(process.env.PORT ?? 3000);
  app.enableShutdownHooks();
}
await bootstrap();
