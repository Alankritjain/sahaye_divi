import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AllExceptionsFilter, StructuredLogger, loadEnv } from '@sahaye/common';
import { AppModule } from './app.module';

async function bootstrap() {
  loadEnv();
  process.env.SERVICE_NAME = 'blood-bank-service';
  const app = await NestFactory.create(AppModule, {
    logger: new StructuredLogger('blood-bank-service'),
  });
  app.use(helmet());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter('blood-bank-service'));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || process.env.BLOOD_BANK_PORT || 4007);
  await app.listen(port, '0.0.0.0');
  new StructuredLogger('blood-bank-service').log(`Blood Bank Service listening on port ${port}`);
}

bootstrap();
