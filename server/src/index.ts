import { createServer, IncomingMessage, ServerResponse } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';

// Configuration
const PORT = parseInt(process.env.PORT || '3001', 10);
const ALLOWED_ORIGINS = (process.env.WS_ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:3000')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

// Rate limiting config
const RATE_LIMIT_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX_MESSAGES = 5;

// Activity buffer config
const MAX_ACTIVITY_EVENTS = 50;

// Heartbeat config
const HEARTBEAT_INTERVAL_MS = 30_000;
const CLIENT_TIMEOUT_MS = 35_000;

// Validation schemas
const nicknameSchema = z.string()
  .min(1, 'Nickname is required')
  .max(20, 'Nickname must be at most 20 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Nickname must be alphanumeric with underscores only');

const messageSchema = z.string()
  .min(1, 'Message is required')
  .max(180, 'Message must be at most 180 characters');

const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('hello'),
    nickname: nicknameSchema,
  }),
  z.object({
    type: z.literal('message'),
    message: messageSchema,
  }),
  z.object({
    type: z.literal('pong'),
  }),
]);

type ClientMessage = z.infer<typeof clientMessageSchema>;

// Activity event types
type ActivityEvent =
  | { type: 'user_joined'; nickname: string; ts: number }
  | { type: 'user_left'; nickname: string; ts: number }
  | { type: 'message_posted'; nickname: string; message: string; ts: number };

// Server state
interface ClientState {
  ws: WebSocket;
  nickname: string | null;
  lastActivity: number;
  messageTimestamps: number[];
  isAlive: boolean;
}

const clients = new Map<WebSocket, ClientState>();
const activityBuffer: ActivityEvent[] = [];

function addActivity(event: ActivityEvent) {
  activityBuffer.push(event);
  if (activityBuffer.length > MAX_ACTIVITY_EVENTS) {
    activityBuffer.shift();
  }
}

function getOnlineUsers(): string[] {
  const users: string[] = [];
  for (const state of clients.values()) {
    if (state.nickname) {
      users.push(state.nickname);
    }
  }
  return users;
}

function broadcastToAll(message: object) {
  const data = JSON.stringify(message);
  for (const [ws, state] of clients.entries()) {
    if (state.nickname && ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  }
}

function isRateLimited(state: ClientState): boolean {
  const now = Date.now();
  state.messageTimestamps = state.messageTimestamps.filter(
    ts => now - ts < RATE_LIMIT_WINDOW_MS
  );
  return state.messageTimestamps.length >= RATE_LIMIT_MAX_MESSAGES;
}

function checkOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes('*')) return true;
  return ALLOWED_ORIGINS.includes(origin);
}

// HTTP server for health check
const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404);
  res.end();
});

// WebSocket server
const wss = new WebSocketServer({
  server,
  verifyClient: ({ origin }, callback) => {
    const allowed = checkOrigin(origin);
    if (!allowed) {
      console.log(`[WS] Rejected connection from origin: ${origin}`);
    }
    callback(allowed);
  },
});

wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  console.log(`[WS] New connection from ${req.socket.remoteAddress}`);

  const state: ClientState = {
    ws,
    nickname: null,
    lastActivity: Date.now(),
    messageTimestamps: [],
    isAlive: true,
  };
  clients.set(ws, state);

  ws.on('pong', () => {
    state.isAlive = true;
  });

  ws.on('message', (data: Buffer) => {
    state.lastActivity = Date.now();

    let parsed: unknown;
    try {
      parsed = JSON.parse(data.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      return;
    }

    const result = clientMessageSchema.safeParse(parsed);
    if (!result.success) {
      ws.send(JSON.stringify({
        type: 'error',
        message: result.error.errors[0]?.message || 'Invalid message format',
      }));
      return;
    }

    const msg: ClientMessage = result.data;

    if (msg.type === 'hello') {
      if (state.nickname) {
        ws.send(JSON.stringify({ type: 'error', message: 'Already joined' }));
        return;
      }

      // Check if nickname is already taken
      for (const s of clients.values()) {
        if (s.nickname === msg.nickname) {
          ws.send(JSON.stringify({ type: 'error', message: 'Nickname already taken' }));
          return;
        }
      }

      state.nickname = msg.nickname;
      const joinEvent: ActivityEvent = {
        type: 'user_joined',
        nickname: msg.nickname,
        ts: Date.now(),
      };
      addActivity(joinEvent);

      // Send history to this client
      ws.send(JSON.stringify({
        type: 'history',
        events: activityBuffer,
      }));

      // Send current online users to this client
      ws.send(JSON.stringify({
        type: 'presence',
        users: getOnlineUsers(),
      }));

      // Broadcast join to all
      broadcastToAll(joinEvent);
      console.log(`[WS] User joined: ${msg.nickname}`);
      return;
    }

    if (msg.type === 'pong') {
      state.isAlive = true;
      return;
    }

    if (msg.type === 'message') {
      if (!state.nickname) {
        ws.send(JSON.stringify({ type: 'error', message: 'Not joined yet' }));
        return;
      }

      if (isRateLimited(state)) {
        ws.send(JSON.stringify({ type: 'error', message: 'Rate limited. Max 5 messages per 10 seconds.' }));
        return;
      }

      state.messageTimestamps.push(Date.now());

      const messageEvent: ActivityEvent = {
        type: 'message_posted',
        nickname: state.nickname,
        message: msg.message,
        ts: Date.now(),
      };
      addActivity(messageEvent);
      broadcastToAll(messageEvent);
      console.log(`[WS] Message from ${state.nickname}: ${msg.message}`);
      return;
    }
  });

  ws.on('close', () => {
    const nickname = state.nickname;
    clients.delete(ws);

    if (nickname) {
      const leaveEvent: ActivityEvent = {
        type: 'user_left',
        nickname,
        ts: Date.now(),
      };
      addActivity(leaveEvent);
      broadcastToAll(leaveEvent);

      // Broadcast updated presence
      broadcastToAll({
        type: 'presence',
        users: getOnlineUsers(),
      });

      console.log(`[WS] User left: ${nickname}`);
    }
  });

  ws.on('error', (err) => {
    console.error(`[WS] Error:`, err.message);
  });
});

// Heartbeat to detect dead connections
const heartbeatInterval = setInterval(() => {
  for (const [ws, state] of clients.entries()) {
    if (!state.isAlive) {
      console.log(`[WS] Terminating dead connection: ${state.nickname || 'unknown'}`);
      ws.terminate();
      clients.delete(ws);
      continue;
    }
    state.isAlive = false;
    ws.ping();
  }
}, HEARTBEAT_INTERVAL_MS);

wss.on('close', () => {
  clearInterval(heartbeatInterval);
});

server.listen(PORT, () => {
  console.log(`[Server] HTTP + WebSocket server running on port ${PORT}`);
  console.log(`[Server] Health check: http://localhost:${PORT}/health`);
  console.log(`[Server] Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
});
