import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import helmet from 'helmet';
import { AllExceptionsFilter, StructuredLogger, loadEnv } from '@sahaye/common';
loadEnv();
import { AppModule } from './app.module';

async function bootstrap() {
  loadEnv();
  process.env.SERVICE_NAME = 'api-gateway';
  const app = await NestFactory.create(AppModule, {
    logger: new StructuredLogger('api-gateway'),
  });

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  const origins = (
    process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,https://sahayesos.netlify.app'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter('api-gateway'));
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('SAHAYE API Gateway')
    .setDescription(
      'Public REST API Gateway for SAHAYE Emergency Healthcare Coordination Platform (Greater Noida / Gautam Buddha Nagar).',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT || process.env.GATEWAY_PORT || 4000);
  await app.listen(port, '0.0.0.0');
  new StructuredLogger('api-gateway').log(`API Gateway listening on port ${port}`);
}

bootstrap();
