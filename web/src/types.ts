export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export type ActivityEvent =
  | { type: 'user_joined'; nickname: string; ts: number }
  | { type: 'user_left'; nickname: string; ts: number }
  | { type: 'message_posted'; nickname: string; message: string; ts: number };

export type ServerMessage =
  | { type: 'history'; events: ActivityEvent[] }
  | { type: 'presence'; users: string[] }
  | { type: 'error'; message: string }
  | ActivityEvent;

export interface WebSocketState {
  status: ConnectionStatus;
  events: ActivityEvent[];
  onlineUsers: string[];
  error: string | null;
}
