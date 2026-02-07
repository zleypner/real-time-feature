import { useState, FormEvent } from 'react';

interface Props {
  onSend: (message: string) => boolean;
  disabled: boolean;
}

export function MessageComposer({ onSend, disabled }: Props) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const trimmed = message.trim();
    if (!trimmed) return;

    if (trimmed.length > 180) {
      setError('Message must be at most 180 characters');
      return;
    }

    const success = onSend(trimmed);
    if (success) {
      setMessage('');
      setError(null);
    } else {
      setError('Message queue full. Please wait.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-4">
      <div className="flex gap-2">
        <input
          type="text"
          value={message}
          onChange={e => {
            setMessage(e.target.value);
            setError(null);
          }}
          placeholder="Type a message..."
          maxLength={180}
          disabled={disabled}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={disabled || !message.trim()}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
        >
          Send
        </button>
      </div>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      <p className="text-gray-400 text-xs mt-2">{message.length}/180</p>
    </form>
  );
}
