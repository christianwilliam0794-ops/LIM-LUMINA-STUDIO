import { useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Send } from 'lucide-react';
import {
  buildInvitationUrl,
  buildShareMessage,
  buildWhatsappShareUrl,
  copyToClipboard,
} from '../lib/shareUrl';

interface Props {
  slug: string;
  status: 'draft' | 'published';
  title: string;
  primaryNames: string;
  whatsappTemplate?: string;
  compact?: boolean;
  onOpenPublic?: (slug: string) => void;
  onPublish?: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

export function ShareLinkBar({
  slug,
  status,
  title,
  primaryNames,
  whatsappTemplate,
  compact = false,
  onOpenPublic,
  onPublish,
  onNotify,
}: Props) {
  const [copied, setCopied] = useState(false);
  const fullUrl = buildInvitationUrl(slug);
  const waHref = buildWhatsappShareUrl(
    buildShareMessage({
      template: whatsappTemplate,
      title,
      primaryNames,
      url: fullUrl,
    }),
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(fullUrl);
    if (ok) {
      setCopied(true);
      onNotify('Tautan undangan berhasil disalin.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('Silakan pilih lalu salin tautan secara manual.', 'error');
    }
  };

  if (status === 'draft') {
    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[#E3DCD2] bg-[#FAF7F2] ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-xs text-[#6B645C]">
          <Link2 className="w-3.5 h-3.5 shrink-0 text-[#92400E]" />
          <p className="truncate">
            Masih berstatus <span className="font-medium text-[#92400E]">Draf</span> — publikasikan agar tautan dapat dibuka tamu.
          </p>
        </div>
        {onPublish && (
          <button
            type="button"
            onClick={onPublish}
            className="min-h-[34px] px-3 text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Publikasikan Sekarang
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`border border-[#1B3B2B]/25 bg-[#F4F7F4] ${
        compact ? 'p-3' : 'px-4 py-3'
      } space-y-2`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0 bg-white border border-[#D9D0C3] px-3 min-h-[38px]">
          <Link2 className="w-3.5 h-3.5 text-[#1B3B2B] shrink-0" />
          <input
            type="text"
            readOnly
            value={fullUrl}
            aria-label="Tautan publik undangan"
            onFocus={(e) => e.currentTarget.select()}
            className="w-full min-w-0 bg-transparent text-xs font-mono text-[#1C1917] focus:outline-none truncate"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                Salin Link
              </>
            )}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium border border-[#1B3B2B]/30 bg-white text-[#1B3B2B] hover:bg-[#EEF2EF] transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            WhatsApp
          </a>

          {onOpenPublic && (
            <button
              type="button"
              onClick={() => onOpenPublic(slug)}
              aria-label="Buka tautan publik undangan"
              title="Buka Undangan"
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] transition-colors shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
