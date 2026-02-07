# Real-time Activity Feed

A minimal real-time activity feed with presence indicator built with React, Node.js, and WebSockets.

## Features

- **Live Activity Feed**: See messages and join/leave events in real-time
- **Presence Indicator**: View online users count and list
- **Connection Status**: Visual indicator for connected/reconnecting/offline states
- **Auto-reconnect**: Exponential backoff reconnection strategy
- **Message Queue**: Queues up to 10 messages while reconnecting

## Setup

### Prerequisites

- Node.js 20+
- npm or pnpm

### Installation

```bash
# Install all dependencies (root + server + web)
npm run install:all

# Or manually:
npm install
cd server && npm install
cd ../web && npm install
```

### Environment Setup

```bash
# Server
cp server/.env.example server/.env

# Web
cp web/.env.example web/.env
```

### Running

```bash
# Run both server and web concurrently
npm run dev
```

This starts:
- **Server**: `http://localhost:3001` (WebSocket + health check)
- **Web**: `http://localhost:5173`

## Quick Test

1. Run `npm run dev`
2. Open `http://localhost:5173` in two browser tabs
3. Enter different nicknames in each tab
4. Send messages and watch them appear in real-time
5. Check the presence indicator to see online users

## Project Structure

```
realtime-activity-feed/
├── server/
│   ├── src/
│   │   └── index.ts      # WebSocket server with zod validation
│   ├── package.json
│   └── .env.example
├── web/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── hooks/        # useWebSocket hook
│   │   ├── types.ts      # TypeScript types
│   │   ├── App.tsx       # Main app
│   │   └── main.tsx      # Entry point
│   ├── package.json
│   └── .env.example
├── package.json          # Root scripts with concurrently
└── README.md
```

## API

### WebSocket Messages

**Client -> Server:**

```json
{ "type": "hello", "nickname": "user123" }
{ "type": "message", "message": "Hello world" }
{ "type": "pong" }
```

**Server -> Client:**

```json
{ "type": "history", "events": [...] }
{ "type": "presence", "users": ["user1", "user2"] }
{ "type": "user_joined", "nickname": "user123", "ts": 1234567890 }
{ "type": "user_left", "nickname": "user123", "ts": 1234567890 }
{ "type": "message_posted", "nickname": "user123", "message": "Hello", "ts": 1234567890 }
{ "type": "error", "message": "Error description" }
```

### HTTP Endpoints

- `GET /health` - Returns `{ "ok": true }`

## Security

### Implemented Measures

1. **Input Validation (Zod)**
   - Nickname: max 20 chars, alphanumeric + underscores only
   - Message: max 180 chars

2. **Rate Limiting**
   - Max 5 messages per 10 seconds per connection

3. **Server-side Timestamps**
   - All timestamps are set by the server, not trusted from clients

4. **XSS Prevention**
   - React's default escaping prevents XSS
   - No `dangerouslySetInnerHTML` usage

5. **Origin Allowlist**
   - WebSocket upgrade validates origin header
   - Configurable via `WS_ALLOWED_ORIGINS` env var
   - Defaults to localhost origins for development

6. **Heartbeat/Dead Connection Detection**
   - Server pings clients every 30 seconds
   - Terminates connections that don't respond

### Configuration

```bash
# server/.env
WS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

For production, set this to your actual domain(s).

## Tech Stack

- **Server**: Node.js, TypeScript, ws, zod
- **Web**: React, TypeScript, Vite, Tailwind CSS
