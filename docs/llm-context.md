# LLM Context: Real-time Activity Feed

> This document provides comprehensive context about the project for LLMs and developers.

## Project Overview

**Name:** realtime-activity-feed
**Type:** Real-time web application
**Purpose:** A minimal real-time activity feed with presence indicator using WebSockets

## Tech Stack

### Server
- **Runtime:** Node.js 20+
- **Language:** TypeScript (ES2022, ESM)
- **WebSocket:** ws (^8.16.0)
- **Validation:** zod (^3.22.4)
- **HTTP:** Native Node.js http module
- **Dev tooling:** tsx (watch mode), TypeScript 5.3

### Web (Frontend)
- **Framework:** React 18
- **Language:** TypeScript
- **Build tool:** Vite 5
- **Styling:** Tailwind CSS 3.4
- **State:** React hooks (useState, useCallback, useEffect, useRef)

### Monorepo
- **Package manager:** npm
- **Concurrent runner:** concurrently

---

## Project Structure

```
realtime-activity-feed/
├── .claude/
│   └── skills/
│       ├── senior-frontend/      # Frontend development skill
│       ├── senior-security/      # Security engineering skill
│       └── senior-backend/       # Backend development skill
├── docs/
│   └── llm-context.md            # This file
├── server/
│   ├── src/
│   │   └── index.ts              # WebSocket server entry point
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── .env
├── web/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ActivityFeed.tsx      # Event list display
│   │   │   ├── ConnectionStatus.tsx  # Connection indicator
│   │   │   ├── MessageComposer.tsx   # Message input form
│   │   │   ├── NicknameForm.tsx      # Landing page form
│   │   │   └── PresenceIndicator.tsx # Online users list
│   │   ├── hooks/
│   │   │   └── useWebSocket.ts       # WebSocket hook with reconnect
│   │   ├── App.tsx                   # Main app component
│   │   ├── main.tsx                  # React entry point
│   │   ├── index.css                 # Tailwind imports
│   │   ├── types.ts                  # TypeScript types
│   │   └── vite-env.d.ts             # Vite type declarations
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example
│   └── .env
├── package.json                  # Root package with scripts
└── README.md
```

---

## Server Architecture

### Entry Point: `server/src/index.ts`

The server combines HTTP and WebSocket on a single port.

#### Configuration Constants
```typescript
PORT = 3001                          // Server port
ALLOWED_ORIGINS = ['http://localhost:5173', 'http://localhost:3000']
RATE_LIMIT_WINDOW_MS = 10_000        // 10 seconds
RATE_LIMIT_MAX_MESSAGES = 5          // Max messages per window
MAX_ACTIVITY_EVENTS = 50             // Ring buffer size
HEARTBEAT_INTERVAL_MS = 30_000       // Ping interval
CLIENT_TIMEOUT_MS = 35_000           // Dead connection timeout
```

#### Zod Validation Schemas
```typescript
nicknameSchema: string, 1-20 chars, /^[a-zA-Z0-9_]+$/
messageSchema: string, 1-180 chars
clientMessageSchema: discriminatedUnion of:
  - { type: 'hello', nickname }
  - { type: 'message', message }
  - { type: 'pong' }
```

#### Server State (In-Memory)
```typescript
clients: Map<WebSocket, ClientState>  // Connected clients
activityBuffer: ActivityEvent[]       // Ring buffer (max 50)

interface ClientState {
  ws: WebSocket;
  nickname: string | null;
  lastActivity: number;
  messageTimestamps: number[];        // For rate limiting
  isAlive: boolean;                   // For heartbeat
}
```

#### Event Types
```typescript
type ActivityEvent =
  | { type: 'user_joined'; nickname: string; ts: number }
  | { type: 'user_left'; nickname: string; ts: number }
  | { type: 'message_posted'; nickname: string; message: string; ts: number }
```

#### HTTP Endpoints
- `GET /health` → `{ "ok": true }`

#### WebSocket Flow
1. Client connects → origin validated
2. Client sends `hello` with nickname
3. Server validates nickname uniqueness
4. Server sends `history` (last 50 events) and `presence` (online users)
5. Server broadcasts `user_joined` to all
6. Client can send `message` (rate limited)
7. Server broadcasts `message_posted` to all
8. On disconnect → broadcasts `user_left` and updated `presence`

---

## Frontend Architecture

### Main App Flow

1. **NicknameForm** - Landing page for nickname input
2. **App** - Main view with feed, composer, and presence
3. **useWebSocket** - Manages connection, reconnect, message queue

### Components

#### `NicknameForm.tsx`
- Input with client-side validation
- Validates: required, max 20 chars, alphanumeric + underscores
- Calls `onJoin(nickname)` on submit

#### `App.tsx`
- Manages `nickname` state
- Uses `useWebSocket(nickname)` hook
- Renders header with ConnectionStatus and Leave button
- Renders ActivityFeed, MessageComposer, PresenceIndicator

#### `ConnectionStatus.tsx`
- Visual indicator with colored dot
- States: disconnected (gray), connecting (yellow), connected (green), reconnecting (yellow)

#### `ActivityFeed.tsx`
- Displays events in reverse chronological order (latest first)
- Event types: user_joined (green), user_left (gray), message_posted (blue)
- Formats timestamps as HH:MM:SS

#### `MessageComposer.tsx`
- Input with character counter (max 180)
- Disabled when not connected
- Calls `onSend(message)` → returns boolean for queue status

#### `PresenceIndicator.tsx`
- Shows online user count
- Lists all online usernames
- Updates in real-time on join/leave

### Hook: `useWebSocket.ts`

#### State
```typescript
interface WebSocketState {
  status: ConnectionStatus;           // 'disconnected' | 'connecting' | 'connected' | 'reconnecting'
  events: ActivityEvent[];            // All received events
  onlineUsers: string[];              // Current online users
  error: string | null;               // Last error message
}
```

#### Features
- **Auto-reconnect:** Exponential backoff (1s base, 30s max)
- **Message queue:** Queues up to 10 messages while reconnecting
- **Presence tracking:** Updates onlineUsers on join/leave events
- **Error handling:** Displays server error messages

#### Returned API
```typescript
{
  status, events, onlineUsers, error,  // State
  sendMessage: (message: string) => boolean,
  disconnect: () => void
}
```

---

## Security Implementation

### 1. Input Validation (Server)
- All messages validated with Zod schemas
- Invalid messages rejected with error response
- Nickname: 1-20 chars, alphanumeric + underscores only
- Message: 1-180 chars

### 2. Rate Limiting (Server)
- Sliding window: 10 seconds
- Max 5 messages per window per connection
- Rejected messages return error

### 3. Server-side Timestamps
- All `ts` values set by server
- Client timestamps never trusted

### 4. XSS Prevention (Frontend)
- React's default text escaping
- No `dangerouslySetInnerHTML` usage
- All user content rendered as text nodes

### 5. Origin Allowlist (Server)
- WebSocket upgrade validates `Origin` header
- Configured via `WS_ALLOWED_ORIGINS` env var
- Rejects connections from unlisted origins

### 6. Heartbeat/Dead Connection Detection (Server)
- Server pings every 30 seconds
- Clients that don't respond are terminated
- Prevents zombie connections

### 7. Nickname Uniqueness (Server)
- Server enforces unique nicknames
- Rejects `hello` if nickname already taken

---

## Environment Variables

### Server (`server/.env`)
```bash
PORT=3001                                          # HTTP/WS port
WS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Web (`web/.env`)
```bash
VITE_WS_URL=ws://localhost:3001                    # WebSocket server URL
```

---

## Scripts

### Root `package.json`
```bash
npm run dev          # Run server + web concurrently
npm run dev:server   # Run server only
npm run dev:web      # Run web only
npm run install:all  # Install all dependencies
npm run build        # Build server + web
```

### Server `package.json`
```bash
npm run dev          # tsx watch mode
npm run build        # TypeScript compile
npm run start        # Run compiled JS
```

### Web `package.json`
```bash
npm run dev          # Vite dev server
npm run build        # TypeScript check + Vite build
npm run preview      # Preview production build
```

---

## WebSocket Protocol

### Client → Server Messages

```json
// Join with nickname
{ "type": "hello", "nickname": "user123" }

// Send message
{ "type": "message", "message": "Hello world" }

// Pong response to server ping
{ "type": "pong" }
```

### Server → Client Messages

```json
// History on connect (last 50 events)
{ "type": "history", "events": [...] }

// Current online users
{ "type": "presence", "users": ["user1", "user2"] }

// Activity events (broadcast to all)
{ "type": "user_joined", "nickname": "user123", "ts": 1234567890 }
{ "type": "user_left", "nickname": "user123", "ts": 1234567890 }
{ "type": "message_posted", "nickname": "user123", "message": "Hello", "ts": 1234567890 }

// Error response
{ "type": "error", "message": "Error description" }
```

---

## TypeScript Types

### Shared Types (`web/src/types.ts`)

```typescript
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
```

---

## Design Decisions

1. **No database:** In-memory state only (ring buffer for history)
2. **No authentication:** Simple nickname stored client-side
3. **Presence over Notifications:** Chose presence indicator as the extra feature
4. **Vite over Next.js:** Simpler setup for a mini project
5. **Native http over Express:** Only needed for /health endpoint
6. **ESM throughout:** Modern JavaScript modules
7. **Tailwind for styling:** Minimal, responsive, no heavy UI library

---

## Testing Quick Start

1. Run `npm run dev`
2. Open `http://localhost:5173` in two browser tabs
3. Enter different nicknames
4. Send messages and observe real-time updates
5. Check presence indicator shows both users
6. Close one tab, observe user_left event
7. Test rate limiting: send 6 messages quickly

---

## Potential Improvements (Not Implemented)

- Persistent storage (Redis/SQLite)
- Authentication (JWT, sessions)
- Typing indicators
- Message editing/deletion
- Room/channel support
- File attachments
- Read receipts
- Push notifications
- Horizontal scaling (Redis pub/sub)
