import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AllExceptionsFilter, StructuredLogger, loadEnv } from '@sahaye/common';
import { AppModule } from './app.module';

async function bootstrap() {
  loadEnv();
  process.env.SERVICE_NAME = 'emergency-service';
  const app = await NestFactory.create(AppModule, {
    logger: new StructuredLogger('emergency-service'),
  });
  app.use(helmet());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter('emergency-service'));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || process.env.EMERGENCY_PORT || 4006);
  await app.listen(port, '0.0.0.0');
  new StructuredLogger('emergency-service').log(`Emergency Service listening on port ${port}`);
}

bootstrap();
