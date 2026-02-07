interface Props {
  users: string[];
}

export function PresenceIndicator({ users }: Props) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 rounded-full bg-green-500" />
        <span className="font-medium text-gray-700">
          {users.length} online
        </span>
      </div>
      {users.length > 0 && (
        <ul className="space-y-1 max-h-48 overflow-y-auto">
          {users.map(user => (
            <li
              key={user}
              className="text-sm text-gray-600 flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
              {user}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
