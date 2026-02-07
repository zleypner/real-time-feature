import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityEvent, ConnectionStatus, ServerMessage, WebSocketState } from '../types';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';
const MAX_QUEUED_MESSAGES = 10;
const MAX_RECONNECT_DELAY_MS = 30_000;
const BASE_RECONNECT_DELAY_MS = 1_000;

export function useWebSocket(nickname: string | null) {
  const [state, setState] = useState<WebSocketState>({
    status: 'disconnected',
    events: [],
    onlineUsers: [],
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const messageQueueRef = useRef<string[]>([]);

  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeoutRef.current !== null) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const flushMessageQueue = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    while (messageQueueRef.current.length > 0) {
      const msg = messageQueueRef.current.shift();
      if (msg) ws.send(msg);
    }
  }, []);

  const sendMessage = useCallback((message: string) => {
    const ws = wsRef.current;

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'message', message }));
      return true;
    }

    // Queue message if not connected
    if (messageQueueRef.current.length < MAX_QUEUED_MESSAGES) {
      messageQueueRef.current.push(JSON.stringify({ type: 'message', message }));
      return true;
    }

    return false;
  }, []);

  const connect = useCallback(() => {
    if (!nickname) return;

    clearReconnectTimeout();

    setState(s => ({ ...s, status: 'connecting', error: null }));

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptRef.current = 0;
      ws.send(JSON.stringify({ type: 'hello', nickname }));
    };

    ws.onmessage = (event) => {
      let data: ServerMessage;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      if (data.type === 'error') {
        setState(s => ({ ...s, error: data.message }));
        return;
      }

      if (data.type === 'history') {
        setState(s => ({
          ...s,
          status: 'connected',
          events: data.events,
          error: null,
        }));
        flushMessageQueue();
        return;
      }

      if (data.type === 'presence') {
        setState(s => ({ ...s, onlineUsers: data.users }));
        return;
      }

      // Activity events
      if (data.type === 'user_joined' || data.type === 'user_left' || data.type === 'message_posted') {
        setState(s => ({
          ...s,
          events: [...s.events, data as ActivityEvent],
        }));

        // Update presence on join/leave
        if (data.type === 'user_joined') {
          setState(s => ({
            ...s,
            onlineUsers: s.onlineUsers.includes(data.nickname)
              ? s.onlineUsers
              : [...s.onlineUsers, data.nickname],
          }));
        } else if (data.type === 'user_left') {
          setState(s => ({
            ...s,
            onlineUsers: s.onlineUsers.filter(u => u !== data.nickname),
          }));
        }
      }
    };

    ws.onclose = () => {
      wsRef.current = null;

      // Exponential backoff for reconnection
      const delay = Math.min(
        BASE_RECONNECT_DELAY_MS * Math.pow(2, reconnectAttemptRef.current),
        MAX_RECONNECT_DELAY_MS
      );
      reconnectAttemptRef.current++;

      setState(s => ({ ...s, status: 'reconnecting' }));

      reconnectTimeoutRef.current = window.setTimeout(() => {
        connect();
      }, delay);
    };

    ws.onerror = () => {
      // Error will be followed by close event
    };
  }, [nickname, clearReconnectTimeout, flushMessageQueue]);

  const disconnect = useCallback(() => {
    clearReconnectTimeout();
    reconnectAttemptRef.current = 0;
    messageQueueRef.current = [];

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setState({
      status: 'disconnected',
      events: [],
      onlineUsers: [],
      error: null,
    });
  }, [clearReconnectTimeout]);

  useEffect(() => {
    if (nickname) {
      connect();
    }

    return () => {
      clearReconnectTimeout();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [nickname, connect, clearReconnectTimeout]);

  return {
    ...state,
    sendMessage,
    disconnect,
  };
}
