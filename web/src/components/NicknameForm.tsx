import { useState, FormEvent } from 'react';

interface Props {
  onJoin: (nickname: string) => void;
}

const NICKNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

export function NicknameForm({ onJoin }: Props) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);

  const validate = (value: string): string | null => {
    if (!value) return 'Nickname is required';
    if (value.length > 20) return 'Nickname must be at most 20 characters';
    if (!NICKNAME_PATTERN.test(value)) {
      return 'Nickname must be alphanumeric with underscores only';
    }
    return null;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const trimmed = nickname.trim();
    const validationError = validate(trimmed);

    if (validationError) {
      setError(validationError);
      return;
    }

    onJoin(trimmed);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-lg p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          Real-time Activity Feed
        </h1>
        <p className="text-gray-600 mb-6">
          Enter a nickname to join the activity feed.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label
              htmlFor="nickname"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Nickname
            </label>
            <input
              type="text"
              id="nickname"
              value={nickname}
              onChange={e => {
                setNickname(e.target.value);
                setError(null);
              }}
              placeholder="Enter your nickname"
              maxLength={20}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
            <p className="text-gray-400 text-xs mt-1">
              Max 20 characters, alphanumeric and underscores only
            </p>
          </div>

          <button
            type="submit"
            disabled={!nickname.trim()}
            className="w-full py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            Connect
          </button>
        </form>
      </div>
    </div>
  );
}
