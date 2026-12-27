import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] border border-[#1C1917] shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>Mode luring — menampilkan data tersimpan</span>
    </div>
  );
}
