import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-5 bottom-6 sm:left-7 sm:bottom-7 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
      <span>Offline — using cached data</span>
    </div>
  );
}
