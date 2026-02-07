import type { ConnectionStatus as Status } from '../types';

interface Props {
  status: Status;
}

const statusConfig: Record<Status, { label: string; color: string }> = {
  disconnected: { label: 'Disconnected', color: 'bg-gray-400' },
  connecting: { label: 'Connecting...', color: 'bg-yellow-400' },
  connected: { label: 'Connected', color: 'bg-green-500' },
  reconnecting: { label: 'Reconnecting...', color: 'bg-yellow-400' },
};

export function ConnectionStatus({ status }: Props) {
  const config = statusConfig[status];

  return (
    <div className="flex items-center gap-2">
      <span className={`w-2 h-2 rounded-full ${config.color}`} />
      <span className="text-sm text-gray-600">{config.label}</span>
    </div>
  );
}
