import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { DomainEvents, getServiceUrls } from './constants';
import { createInternalClient } from './http';

export interface DomainEventEnvelope<T = Record<string, unknown>> {
  eventId: string;
  eventName: DomainEvents | string;
  sourceService: string;
  timestamp: string;
  correlationId?: string;
  attempt: number;
  payload: T;
}

export type EventHandler = (event: DomainEventEnvelope) => Promise<void>;

const EXCHANGE_NAME = 'sahaye.events';
const DLQ_EXCHANGE = 'sahaye.events.dlq';

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;
  private mode: 'rabbitmq' | 'http-bridge' = 'http-bridge';
  private readonly serviceName: string;
  private readonly handlers: Array<{ routingKeys: string[]; queueName: string; handler: EventHandler }> = [];

  constructor(serviceName?: string) {
    this.serviceName = serviceName || process.env.SERVICE_NAME || 'sahaye-service';
  }

  getMode(): 'rabbitmq' | 'http-bridge' {
    return this.mode;
  }

  async onModuleInit() {
    const requestedMode = process.env.EVENT_BUS_MODE || (process.env.RABBITMQ_URL ? 'rabbitmq' : 'http-bridge');
    const rmqUrl = process.env.RABBITMQ_URL;

    if (requestedMode === 'rabbitmq' && rmqUrl) {
      try {
        this.connection = await amqp.connect(rmqUrl);
        this.channel = await this.connection.createChannel();
        await this.channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
        await this.channel.assertExchange(DLQ_EXCHANGE, 'topic', { durable: true });
        this.mode = 'rabbitmq';

        this.connection.on('error', (err) => {
          process.stderr.write(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'error',
              service: this.serviceName,
              message: `RabbitMQ connection error: ${err.message}`,
            }) + '\n',
          );
        });

        for (const sub of this.handlers) {
          await this.bindConsumer(sub.queueName, sub.routingKeys, sub.handler);
        }

        process.stdout.write(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'info',
            service: this.serviceName,
            message: 'Connected to RabbitMQ event bus',
          }) + '\n',
        );
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            service: this.serviceName,
            message: `RabbitMQ unavailable (${msg}); falling back to http-bridge dev mode`,
          }) + '\n',
        );
      }
    }

    this.mode = 'http-bridge';
  }

  async onModuleDestroy() {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch {
      // ignore close errors during shutdown
    }
  }

  async subscribe(queueName: string, routingKeys: string[], handler: EventHandler) {
    this.handlers.push({ queueName, routingKeys, handler });
    if (this.mode === 'rabbitmq' && this.channel) {
      await this.bindConsumer(queueName, routingKeys, handler);
    }
  }

  private async bindConsumer(queueName: string, routingKeys: string[], handler: EventHandler) {
    if (!this.channel) return;
    const dlqName = `${queueName}.dlq`;
    await this.channel.assertQueue(dlqName, { durable: true });
    await this.channel.bindQueue(dlqName, DLQ_EXCHANGE, '#');

    await this.channel.assertQueue(queueName, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': DLQ_EXCHANGE,
      },
    });

    for (const key of routingKeys) {
      await this.channel.bindQueue(queueName, EXCHANGE_NAME, key);
    }

    await this.channel.prefetch(10);
    await this.channel.consume(queueName, async (msg) => {
      if (!msg) return;
      try {
        const parsed = JSON.parse(msg.content.toString()) as DomainEventEnvelope;
        await handler(parsed);
        this.channel?.ack(msg);
      } catch (err) {
        const retryCount = Number(msg.properties.headers?.['x-retry-count'] || 0);
        if (retryCount < 3) {
          this.channel?.nack(msg, false, false);
          // Re-publish with incremented attempt if below max retries
          const parsed = JSON.parse(msg.content.toString()) as DomainEventEnvelope;
          parsed.attempt = retryCount + 1;
          this.channel?.publish(
            EXCHANGE_NAME,
            msg.fields.routingKey,
            Buffer.from(JSON.stringify(parsed)),
            {
              persistent: true,
              headers: { 'x-retry-count': retryCount + 1 },
            },
          );
        } else {
          // Send to dead-letter queue
          this.channel?.nack(msg, false, false);
        }
      }
    });
  }

  async publish<T extends Record<string, unknown>>(
    eventName: DomainEvents | string,
    payload: T,
    correlationId?: string,
  ): Promise<DomainEventEnvelope<T>> {
    const envelope: DomainEventEnvelope<T> = {
      eventId: uuidv4(),
      eventName,
      sourceService: this.serviceName,
      timestamp: new Date().toISOString(),
      correlationId,
      attempt: 0,
      payload,
    };

    if (this.mode === 'rabbitmq' && this.channel) {
      this.channel.publish(
        EXCHANGE_NAME,
        eventName,
        Buffer.from(JSON.stringify(envelope)),
        {
          persistent: true,
          contentType: 'application/json',
          messageId: envelope.eventId,
          correlationId,
        },
      );
      return envelope;
    }

    // Explicit dev fallback: HTTP bridge to notification-service (and gateway realtime)
    const urls = getServiceUrls();
    const notifClient = createInternalClient(urls.notification, 4000);
    try {
      await notifClient.post('/internal/events', envelope);
    } catch {
      // Non-blocking in case notification service is restarting in dev
    }
    return envelope;
  }
}
