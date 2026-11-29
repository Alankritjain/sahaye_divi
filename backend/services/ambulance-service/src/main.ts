import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AllExceptionsFilter, StructuredLogger, loadEnv } from '@sahaye/common';
import { AppModule } from './app.module';

async function bootstrap() {
  loadEnv();
  process.env.SERVICE_NAME = 'ambulance-service';
  const app = await NestFactory.create(AppModule, {
    logger: new StructuredLogger('ambulance-service'),
  });
  app.use(helmet());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter('ambulance-service'));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || process.env.AMBULANCE_PORT || 4005);
  await app.listen(port, '0.0.0.0');
  new StructuredLogger('ambulance-service').log(`Ambulance Service listening on port ${port}`);
}

bootstrap();
