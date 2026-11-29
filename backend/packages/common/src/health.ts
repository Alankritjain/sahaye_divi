import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { Public } from './auth';

@Injectable()
export class ServiceHealthState {
  constructor(public readonly serviceName: string) {}
}

@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
  ) {}

  @Public()
  @Get()
  check() {
    const dbReady = this.connection.readyState === 1;
    return {
      status: dbReady ? 'ok' : 'degraded',
      service: process.env.SERVICE_NAME || 'sahaye-service',
      uptimeSeconds: Math.round(process.uptime()),
      database: dbReady ? 'connected' : 'disconnected',
      eventBusMode: process.env.EVENT_BUS_MODE || (process.env.RABBITMQ_URL ? 'rabbitmq' : 'http-bridge'),
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
