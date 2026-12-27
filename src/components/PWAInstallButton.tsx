import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  compact?: boolean;
  alwaysShow?: boolean;
}

export function PWAInstallButton({ compact = false, alwaysShow = false }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS && !alwaysShow) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F2EDE5] transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3.5 py-2 text-xs font-medium' : 'px-4 py-3 text-sm font-medium'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Instal Aplikasi</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm bg-white border border-[#E3DCD2] p-6 text-left">
            <div className="flex items-start justify-between gap-4 mb-3">
              <h3 className="font-serif text-2xl text-[#1C1917]">
                {isIOS ? 'Pasang di iPhone / iPad' : 'Instal Lim Lumina Studio'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan"
                className="p-1 text-[#6B645C] hover:text-[#1C1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-sm text-[#57534E] leading-relaxed mb-5">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.<br />
                2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
              </p>
            ) : (
              <p className="text-sm text-[#57534E] leading-relaxed mb-5">
                1. Buka aplikasi ini langsung di tab baru (Chrome, Edge, atau Safari).<br />
                2. Klik ikon <strong>Instal</strong> di bilah alamat atau buka menu browser lalu pilih <strong>Instal Lim Lumina Studio / Tambahkan ke Layar Utama</strong>.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
