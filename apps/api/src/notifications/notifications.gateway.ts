import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable } from '@nestjs/common';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { allowedOrigins } from '../auth/origins';

@Injectable()
@WebSocketGateway({
  cors: { origin: allowedOrigins(), credentials: true },
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private userSockets = new Map<string, Set<string>>();

  constructor(private readonly verifier: TokenVerifierService) {}

  /** Clients connect with `io(url, { auth: { token } })` using a Clerk session token. */
  async handleConnection(client: Socket) {
    let userId: string;
    try {
      const token = (client.handshake.auth as { token?: string } | undefined)
        ?.token;
      userId = await this.verifier.verify(token);
    } catch {
      client.disconnect(true);
      return;
    }
    (client.data as { userId?: string }).userId = userId;

    // Track user's socket
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(client.id);

    console.log(`User ${userId} connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    const userId = (client.data as { userId?: string }).userId;

    if (userId && this.userSockets.has(userId)) {
      this.userSockets.get(userId)!.delete(client.id);

      if (this.userSockets.get(userId)!.size === 0) {
        this.userSockets.delete(userId);
      }
    }

    console.log(`Client disconnected: ${client.id}`);
  }

  sendNotificationToUser(userId: string, notification: any) {
    const socketIds = this.userSockets.get(userId);

    if (socketIds) {
      socketIds.forEach((socketId) => {
        this.server.to(socketId).emit('notification', notification);
      });
    }
  }
}
