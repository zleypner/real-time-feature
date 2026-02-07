import { useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { NicknameForm } from './components/NicknameForm';
import { ConnectionStatus } from './components/ConnectionStatus';
import { ActivityFeed } from './components/ActivityFeed';
import { MessageComposer } from './components/MessageComposer';
import { PresenceIndicator } from './components/PresenceIndicator';

export default function App() {
  const [nickname, setNickname] = useState<string | null>(null);
  const { status, events, onlineUsers, error, sendMessage, disconnect } =
    useWebSocket(nickname);

  if (!nickname) {
    return <NicknameForm onJoin={setNickname} />;
  }

  const handleLeave = () => {
    disconnect();
    setNickname(null);
  };

  return (
    <div className="min-h-screen flex flex-col p-4 max-w-5xl mx-auto">
      <header className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Activity Feed</h1>
          <p className="text-sm text-gray-500">Logged in as {nickname}</p>
        </div>
        <div className="flex items-center gap-4">
          <ConnectionStatus status={status} />
          <button
            onClick={handleLeave}
            className="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Leave
          </button>
        </div>
      </header>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg mb-4">
          {error}
        </div>
      )}

      <div className="flex-1 flex gap-4 min-h-0">
        <div className="flex-1 flex flex-col gap-4 min-h-0">
          <ActivityFeed events={events} />
          <MessageComposer
            onSend={sendMessage}
            disabled={status !== 'connected'}
          />
        </div>
        <aside className="w-48 flex-shrink-0">
          <PresenceIndicator users={onlineUsers} />
        </aside>
      </div>
    </div>
  );
}
