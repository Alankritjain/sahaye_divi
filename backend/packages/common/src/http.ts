import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  LoggerService,
  NestMiddleware,
} from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthUser, getInternalSecret } from './auth';

export class StructuredLogger implements LoggerService {
  constructor(private readonly serviceName: string) {}

  private write(level: string, message: unknown, context?: string, extra?: Record<string, unknown>) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      context: context || 'App',
      message: typeof message === 'string' ? message : JSON.stringify(message),
      ...extra,
    };
    const line = JSON.stringify(entry);
    if (level === 'error') {
      process.stderr.write(line + '\n');
    } else {
      process.stdout.write(line + '\n');
    }
  }

  log(message: unknown, context?: string) {
    this.write('info', message, context);
  }
  error(message: unknown, trace?: string, context?: string) {
    this.write('error', message, context, trace ? { trace } : undefined);
  }
  warn(message: unknown, context?: string) {
    this.write('warn', message, context);
  }
  debug(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== 'production') {
      this.write('debug', message, context);
    }
  }
  verbose(message: unknown, context?: string) {
    if (process.env.NODE_ENV !== 'production') {
      this.write('verbose', message, context);
    }
  }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly serviceName: string) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers['x-request-id'] as string) || 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
        error = exception.name;
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, unknown>;
        message = (obj.message as string | string[]) || exception.message;
        error = (obj.error as string) || exception.name;
      }
    } else if (axios.isAxiosError(exception)) {
      if (exception.response) {
        status = exception.response.status;
        const data = exception.response.data as Record<string, unknown> | undefined;
        message = (data?.message as string | string[]) || exception.message;
        error = (data?.error as string) || 'UpstreamServiceError';
      } else if (exception.code === 'ECONNABORTED') {
        status = HttpStatus.GATEWAY_TIMEOUT;
        message = 'Upstream service timed out';
        error = 'GatewayTimeout';
      } else {
        status = HttpStatus.SERVICE_UNAVAILABLE;
        message = 'Upstream service is currently unavailable';
        error = 'ServiceUnavailable';
      }
    } else if (exception instanceof Error) {
      // Never leak stack traces or raw DB connection strings in production
      if (process.env.NODE_ENV !== 'production') {
        message = exception.message;
      }
      error = exception.name || 'Error';
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      error,
      message,
      requestId,
      service: this.serviceName,
      path: request.path,
      timestamp: new Date().toISOString(),
    });
  }
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly serviceName: string) {}

  use(req: Request, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.url === '/health' || req.url === '/api/health') return;
      const durationMs = Date.now() - start;
      process.stdout.write(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'info',
          service: this.serviceName,
          type: 'http_access',
          requestId,
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          durationMs,
        }) + '\n',
      );
    });
    next();
  }
}

export function createInternalClient(baseURL: string, timeoutMs = 8000): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: timeoutMs,
    headers: {
      'Content-Type': 'application/json',
      'x-internal-service-secret': getInternalSecret(),
    },
  });
}

export function buildForwardHeaders(
  user?: AuthUser,
  requestId?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    'x-internal-service-secret': getInternalSecret(),
  };
  if (requestId) headers['x-request-id'] = requestId;
  if (user) {
    headers['x-user-id'] = user.sub;
    headers['x-user-role'] = user.role;
    headers['x-user-email'] = user.email || '';
    headers['x-user-name'] = user.name || '';
    headers['x-user-status'] = user.status || '';
  }
  return headers;
}
