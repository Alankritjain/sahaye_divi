import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthUser, createInternalClient, getServiceUrls } from '@sahaye/common';

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS || 'http://localhost:5173,https://sahayesos.netlify.app').split(','),
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    const token =
      (client.handshake.auth?.token as string) ||
      String(client.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      client.disconnect(true);
      return;
    }
    try {
      const secret = process.env.JWT_ACCESS_SECRET || 'change-me-access-secret-min-32-chars-dev-only';
      await this.jwtService.verifyAsync<AuthUser>(token, { secret });
      const { data: user } = await createInternalClient(getServiceUrls().identity).post<AuthUser>('/internal/auth/session', { accessToken: token });
      client.data.accessToken = token;
      client.join(`user:${user.sub}`);
      if (user.status === 'ACTIVE') client.join(`role:${user.role}`);
    } catch {
      client.disconnect(true);
    }
  }

  async emitToTargets(payload: {
    userIds?: string[];
    roles?: string[];
    event: string;
    data: Record<string, unknown>;
  }) {
    if (!this.server) return;
    const rooms = [...(payload.userIds || []).map(id => `user:${id}`), ...(payload.roles || []).map(role => `role:${role}`)];
    if (!rooms.length) return;
    const sockets = await this.server.in(rooms).fetchSockets();
    await Promise.all(sockets.map(async socket => {
      try {
        await createInternalClient(getServiceUrls().identity).post('/internal/auth/session', { accessToken: socket.data.accessToken });
        socket.emit(payload.event, payload.data);
      } catch { socket.disconnect(true); }
    }));
  }
}
