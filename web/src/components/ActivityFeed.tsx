import type { ActivityEvent } from '../types';

interface Props {
  events: ActivityEvent[];
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function EventItem({ event }: { event: ActivityEvent }) {
  switch (event.type) {
    case 'user_joined':
      return (
        <div className="flex items-start gap-2 py-2 border-b border-gray-100 last:border-0">
          <span className="text-xs text-gray-400 w-16 flex-shrink-0">
            {formatTime(event.ts)}
          </span>
          <span className="text-green-600 text-sm">
            <span className="font-medium">{event.nickname}</span> joined
          </span>
        </div>
      );
    case 'user_left':
      return (
        <div className="flex items-start gap-2 py-2 border-b border-gray-100 last:border-0">
          <span className="text-xs text-gray-400 w-16 flex-shrink-0">
            {formatTime(event.ts)}
          </span>
          <span className="text-gray-500 text-sm">
            <span className="font-medium">{event.nickname}</span> left
          </span>
        </div>
      );
    case 'message_posted':
      return (
        <div className="flex items-start gap-2 py-2 border-b border-gray-100 last:border-0">
          <span className="text-xs text-gray-400 w-16 flex-shrink-0">
            {formatTime(event.ts)}
          </span>
          <div className="text-sm min-w-0">
            <span className="font-medium text-blue-600">{event.nickname}</span>
            <span className="text-gray-700 break-words">: {event.message}</span>
          </div>
        </div>
      );
  }
}

export function ActivityFeed({ events }: Props) {
  const reversedEvents = [...events].reverse();

  return (
    <div className="bg-white rounded-lg shadow flex-1 flex flex-col min-h-0">
      <div className="p-4 border-b border-gray-100">
        <h2 className="font-medium text-gray-700">Activity Feed</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {reversedEvents.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">
            No activity yet. Be the first to send a message!
          </p>
        ) : (
          reversedEvents.map((event, idx) => (
            <EventItem key={`${event.ts}-${idx}`} event={event} />
          ))
        )}
      </div>
    </div>
  );
}
