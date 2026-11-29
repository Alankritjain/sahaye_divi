import {
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import axios, { Method } from 'axios';
import { Request } from 'express';
import {
  AuthUser,
  ServiceUrls,
  buildForwardHeaders,
  getServiceUrls,
} from '@sahaye/common';

@Injectable()
export class ProxyService {
  get urls(): ServiceUrls {
    return getServiceUrls();
  }

  async forward(
    serviceUrl: string,
    method: Method,
    path: string,
    req: Request & { user?: AuthUser },
    body?: unknown,
    query?: Record<string, unknown>,
  ) {
    const requestId = req.headers['x-request-id'] as string | undefined;
    const headers = buildForwardHeaders(req.user, requestId);

    try {
      const response = await axios.request({
        baseURL: serviceUrl,
        url: path,
        method,
        headers,
        data: body,
        params: query,
        timeout: 10000,
      });
      return response.data;
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response) {
          throw new HttpException(err.response.data, err.response.status);
        }
        if (err.code === 'ECONNABORTED') {
          throw new HttpException(
            {
              success: false,
              statusCode: HttpStatus.GATEWAY_TIMEOUT,
              error: 'GatewayTimeout',
              message: `Upstream service (${serviceUrl}) timed out`,
            },
            HttpStatus.GATEWAY_TIMEOUT,
          );
        }
        throw new HttpException(
          {
            success: false,
            statusCode: HttpStatus.SERVICE_UNAVAILABLE,
            error: 'ServiceUnavailable',
            message: `Upstream service (${serviceUrl}) is unavailable`,
          },
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }
      throw err;
    }
  }

  async checkAllServicesHealth() {
    const entries: Array<[string, string]> = [
      ['identity-service', this.urls.identity],
      ['patient-service', this.urls.patient],
      ['hospital-service', this.urls.hospital],
      ['doctor-service', this.urls.doctor],
      ['ambulance-service', this.urls.ambulance],
      ['emergency-service', this.urls.emergency],
      ['blood-bank-service', this.urls.bloodBank],
      ['notification-service', this.urls.notification],
    ];

    const results = await Promise.all(
      entries.map(async ([name, url]) => {
        const start = Date.now();
        try {
          const res = await axios.get(`${url}/health`, { timeout: 3000 });
          return {
            service: name,
            url,
            status: res.data?.status || 'ok',
            database: res.data?.database || 'unknown',
            eventBusMode: res.data?.eventBusMode || 'unknown',
            latencyMs: Date.now() - start,
          };
        } catch (err) {
          return {
            service: name,
            url,
            status: 'unavailable',
            database: 'unknown',
            latencyMs: Date.now() - start,
            error: err instanceof Error ? err.message : 'Unreachable',
          };
        }
      }),
    );

    const allOk = results.every((r) => r.status === 'ok');
    return {
      gateway: 'ok',
      overallStatus: allOk ? 'ok' : 'degraded',
      services: results,
      timestamp: new Date().toISOString(),
    };
  }
}
