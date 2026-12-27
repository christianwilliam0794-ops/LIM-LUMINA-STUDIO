import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MapPin,
  Pause,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ACCENT_TOKENS,
  defaultGalleryForTheme,
  defaultTrackForTheme,
  EVENT_TYPE_LABELS,
  resolveSectionsConfig,
} from '../data/presets';
import { BUILTIN_TRACKS, musicPlayer } from '../lib/audioPlayer';
import {
  formatTrackDisplayName,
  isCloudAudioUrl,
  resolveAudioPlayableUrl,
} from '../lib/audioStorage';
import { isCloudPhotoUrl, resolvePhotoUrl } from '../lib/photoStorage';
import {
  type AttendanceStatus,
  type InvitationDraft,
  type RsvpEntry,
  SCHEMA_LIMITS,
  type SectionConfig,
} from '../types';

interface Props {
  invitation: InvitationDraft;
  guestName?: string;
  rsvps?: RsvpEntry[];
  mode?: 'public' | 'preview' | 'demo';
  compact?: boolean;
  onSubmitRsvp?: (entry: {
    guestName: string;
    attendance: AttendanceStatus;
    guestCount: number;
    message: string;
  }) => Promise<void> | void;
  onNotify?: (text: string, tone?: 'success' | 'error') => void;
  startOpened?: boolean;
  onCloseDemo?: () => void;
}

function EditorialImg({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    isCloudPhotoUrl(src) ? '' : src,
  );

  useEffect(() => {
    setFailed(false);
    const clean = (src || '').trim();
    if (!clean) {
      setResolvedSrc('');
      return;
    }
    if (!isCloudPhotoUrl(clean)) {
      setResolvedSrc(clean);
      return;
    }
    let active = true;
    void resolvePhotoUrl(clean).then((url) => {
      if (!active) return;
      if (url) {
        setResolvedSrc(url);
      } else {
        setFailed(true);
      }
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`bg-[#EAE3D8] flex items-center justify-center text-[#6B645C] ${className || ''}`}
      >
        <span className="font-serif italic text-sm px-4 text-center">{alt}</span>
      </div>
    );
  }

  if (!resolvedSrc) {
    return <div className={`bg-[#EAE3D8]/60 ${className || ''}`} aria-hidden="true" />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function useCountdown(targetIso: string) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  return useMemo(() => {
    const target = new Date(targetIso).getTime();
    if (!Number.isFinite(target) || target <= now) {
      return { days: 0, hours: 0, minutes: 0, passed: true };
    }
    const diff = target - now;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    return { days, hours, minutes, passed: false };
  }, [targetIso, now]);
}

function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatNumericDateParts(iso: string): { day: string; month: string; year: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { day: '19', month: '06', year: '2027' };
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: String(date.getMonth() + 1).padStart(2, '0'),
    year: String(date.getFullYear()),
  };
}

function extractMonogram(names: string): string {
  const parts = names
    .split(/&|dan|\+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0].toUpperCase()} · ${parts[1][0].toUpperCase()}`;
  }
  return names.trim().slice(0, 2).toUpperCase() || 'LS';
}

function formatRsvpDate(ts: unknown): string {
  if (!ts) return 'Baru saja';
  const asObj = ts as { toDate?: () => Date };
  const date = typeof asObj.toDate === 'function' ? asObj.toDate() : ts instanceof Date ? ts : null;
  if (!date || Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function InvitationPreview({
  invitation,
  guestName = '',
  rsvps = [],
  mode = 'public',
  compact = false,
  onSubmitRsvp,
  onNotify,
  startOpened = false,
  onCloseDemo,
}: Props) {
  const [opened, setOpened] = useState(startOpened);
  const [formName, setFormName] = useState(guestName);
  const [attendance, setAttendance] = useState<AttendanceStatus>('hadir');
  const [guestCount, setGuestCount] = useState(2);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [autoScrollActive, setAutoScrollActive] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const autoScrollTimerRef = useRef<number | null>(null);
  const subPixelRef = useRef(0);

  const galleryImages = useMemo(() => {
    if (invitation.galleryImages !== undefined) {
      return invitation.galleryImages.filter((item) => item && item.url.trim().length > 0);
    }
    return defaultGalleryForTheme(invitation.themeId, invitation.eventType);
  }, [invitation.galleryImages, invitation.themeId, invitation.eventType]);

  const galleryLayout = invitation.galleryLayout || 'editorial';
  const effectiveSections = useMemo(
    () => resolveSectionsConfig(invitation.sectionsConfig),
    [invitation.sectionsConfig],
  );

  const musicEnabled = invitation.musicEnabled ?? true;
  const activeTrack = invitation.musicTrack || defaultTrackForTheme(invitation.themeId);
  const [resolvedMusicUrl, setResolvedMusicUrl] = useState<string>(() =>
    isCloudAudioUrl(invitation.musicUrl) ? '' : invitation.musicUrl || '',
  );
  const activeTrackTitle =
    activeTrack === 'custom' && invitation.musicUrl?.trim()
      ? formatTrackDisplayName(invitation.musicFileName)
      : BUILTIN_TRACKS.find((t) => t.id === activeTrack)?.title || 'Senandung Pagi';

  useEffect(() => {
    setOpened(startOpened);
  }, [startOpened, invitation.themeId]);

  useEffect(() => {
    if (guestName) setFormName(guestName);
  }, [guestName]);

  // Preload cloud-audio blob URL while cover is visible so tap-to-open plays synchronously on iOS Safari
  useEffect(() => {
    const raw = (invitation.musicUrl || '').trim();
    if (!raw) {
      setResolvedMusicUrl('');
      return;
    }
    if (!isCloudAudioUrl(raw)) {
      setResolvedMusicUrl(raw);
      return;
    }
    let active = true;
    void resolveAudioPlayableUrl(raw).then((url) => {
      if (active && url) setResolvedMusicUrl(url);
    });
    return () => {
      active = false;
    };
  }, [invitation.musicUrl]);

  useEffect(() => {
    return () => {
      if (autoScrollTimerRef.current !== null) {
        window.clearTimeout(autoScrollTimerRef.current);
      }
      if (mode !== 'preview') {
        musicPlayer.stop();
      }
    };
  }, [mode]);

  // Smooth, delta-timed auto-scroll that respects manual user interaction
  useEffect(() => {
    if (!opened || !autoScrollActive || mode === 'preview') return;

    let rafId = 0;
    let lastTime = performance.now();
    subPixelRef.current = 0;
    const speedPxPerSec = 38;

    const pauseOnUserAction = () => {
      setAutoScrollActive(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-autoscroll-control]')) return;
        pauseOnUserAction();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        pauseOnUserAction();
      }
    };

    window.addEventListener('wheel', pauseOnUserAction, { passive: true });
    window.addEventListener('touchmove', pauseOnUserAction, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    document.addEventListener('focusin', onFocusIn);

    const step = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (window.scrollY >= maxScroll - 2) {
        setAutoScrollActive(false);
        return;
      }

      subPixelRef.current += dt * speedPxPerSec;
      if (subPixelRef.current >= 1) {
        const movePx = Math.floor(subPixelRef.current);
        subPixelRef.current -= movePx;
        window.scrollBy({ top: movePx, behavior: 'auto' });
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', pauseOnUserAction);
      window.removeEventListener('touchmove', pauseOnUserAction);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [opened, autoScrollActive, mode]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight' && galleryImages.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % galleryImages.length,
        );
      } else if (e.key === 'ArrowLeft' && galleryImages.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + galleryImages.length) % galleryImages.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, galleryImages.length]);

  useEffect(() => {
    setCarouselIdx(0);
    if (lightboxIndex !== null && lightboxIndex >= galleryImages.length) {
      setLightboxIndex(null);
    }
  }, [galleryImages.length, lightboxIndex]);

  const openLightbox = (index: number) => {
    setAutoScrollActive(false);
    setLightboxIndex(index);
  };

  const scrollCarouselTo = (targetIdx: number) => {
    const el = carouselRef.current;
    if (!el || galleryImages.length === 0) return;
    const clamped = Math.max(0, Math.min(galleryImages.length - 1, targetIdx));
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    }
    setCarouselIdx(clamped);
  };

  const handleOpenInvitation = () => {
    setOpened(true);
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (musicEnabled && mode !== 'preview') {
      musicPlayer.start(activeTrack, resolvedMusicUrl || undefined);
      setMusicPlaying(true);
      if (activeTrack === 'custom' && !resolvedMusicUrl && isCloudAudioUrl(invitation.musicUrl)) {
        void resolveAudioPlayableUrl(invitation.musicUrl).then((url) => {
          if (url) {
            setResolvedMusicUrl(url);
            musicPlayer.start('custom', url);
          }
        });
      }
    }

    if (mode !== 'preview') {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReduced) {
        if (autoScrollTimerRef.current !== null) {
          window.clearTimeout(autoScrollTimerRef.current);
        }
        autoScrollTimerRef.current = window.setTimeout(() => {
          setAutoScrollActive(true);
        }, 1200);
      }
    }
  };

  const handleToggleAutoScroll = () => {
    if (autoScrollTimerRef.current !== null) {
      window.clearTimeout(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    if (!autoScrollActive && window.scrollY >= maxScroll - 4) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setAutoScrollActive((prev) => !prev);
  };

  const handleToggleMusic = () => {
    if (musicPlaying) {
      musicPlayer.stop();
      setMusicPlaying(false);
    } else if (
      activeTrack === 'custom' &&
      !resolvedMusicUrl &&
      isCloudAudioUrl(invitation.musicUrl)
    ) {
      setMusicPlaying(true);
      void resolveAudioPlayableUrl(invitation.musicUrl).then((url) => {
        if (url) {
          setResolvedMusicUrl(url);
          musicPlayer.start('custom', url);
        } else {
          musicPlayer.start('senandung_pagi');
        }
      });
    } else {
      musicPlayer.start(activeTrack, resolvedMusicUrl || undefined);
      setMusicPlaying(true);
    }
  };

  const handleClose = () => {
    if (autoScrollTimerRef.current !== null) {
      window.clearTimeout(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
    setAutoScrollActive(false);
    musicPlayer.stop();
    setMusicPlaying(false);
    onCloseDemo?.();
  };

  const countdown = useCountdown(invitation.eventDateIso);
  const theme = invitation.themeId;
  const isDark = theme === 'nocturne';
  const baseAccent = ACCENT_TOKENS[invitation.accentColor] || ACCENT_TOKENS.forest;

  // Dynamic theme palette tokens
  const surfaceBg = isDark
    ? 'bg-[#171514]'
    : theme === 'gallery' || theme === 'velin'
      ? 'bg-[#FFFFFF]'
      : theme === 'botanical'
        ? 'bg-[#F5F7F3]'
        : theme === 'atelier'
          ? 'bg-[#FAF7F2]'
          : theme === 'archway'
            ? 'bg-[#F6F2EB]'
            : theme === 'solstice'
              ? 'bg-[#FBF8F3]'
              : 'bg-[#FBF9F5]';

  const bandBg = isDark
    ? 'bg-[#1F1C1A]'
    : theme === 'gallery' || theme === 'velin'
      ? 'bg-[#F7F6F3]'
      : theme === 'botanical'
        ? 'bg-[#ECEFE9]'
        : theme === 'atelier'
          ? 'bg-[#F2EDE4]'
          : theme === 'archway'
            ? 'bg-[#ECE5DA]'
            : theme === 'solstice'
              ? 'bg-[#F3ECE2]'
              : 'bg-[#F2EDE5]';

  const cardBg = isDark ? 'bg-[#221F1D]' : 'bg-white';
  const inputBg = isDark ? 'bg-[#181615] text-[#F5EFE6] placeholder-[#8C8175] border-[#3F3730]' : 'bg-[#FBF9F5] text-[#1C1917] border-[#D9D0C3]';
  const textMain = isDark ? 'text-[#F5EFE6]' : theme === 'velin' ? 'text-[#111111]' : 'text-[#1C1917]';
  const textBody = isDark ? 'text-[#DDD3C6]' : 'text-[#44403C]';
  const textMuted = isDark ? 'text-[#B4A99B]' : 'text-[#6B645C]';
  const hairline = isDark
    ? 'border-[#3A332C]'
    : theme === 'gallery' || theme === 'velin'
      ? 'border-[#1C1917]/15'
      : theme === 'botanical'
        ? 'border-[#334438]/15'
        : 'border-[#D9D0C3]';
  const btnPrimary = isDark
    ? 'bg-[#C9A977] hover:bg-[#B89763] text-[#171514]'
    : theme === 'velin'
      ? 'bg-[#111111] hover:bg-[#2A2A2A] text-white'
      : baseAccent.button;
  const accentText = isDark ? 'text-[#D8B987]' : theme === 'velin' ? 'text-[#111111]' : baseAccent.text;

  const handleCopyAccount = async (accountNumber: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(accountNumber.replace(/\s+/g, ''));
      setCopiedIndex(idx);
      onNotify?.('Nomor rekening berhasil disalin.');
      window.setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      onNotify?.('Tidak dapat menyalin otomatis. Silakan salin manual.', 'error');
    }
  };

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) {
      onNotify?.('Mohon isi nama lengkap Anda terlebih dahulu.', 'error');
      return;
    }
    if (mode === 'preview') {
      setSubmitted(true);
      onNotify?.('Simulasi RSVP berhasil (tampilan pratinjau).');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitRsvp?.({
        guestName: cleanName.slice(0, SCHEMA_LIMITS.RSVP_NAME_MAX),
        attendance,
        guestCount,
        message: message.trim().slice(0, SCHEMA_LIMITS.RSVP_MESSAGE_MAX),
      });
      setSubmitted(true);
      setMessage('');
      onNotify?.('Terima kasih, konfirmasi kehadiran Anda telah tercatat.');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Gagal mengirim konfirmasi. Silakan coba lagi.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const coverImg = (invitation.coverImage || '').trim();
  const secondaryImg = (invitation.secondaryImage || '').trim();
  const formattedDate = formatEventDate(invitation.eventDateIso);
  const dateParts = formatNumericDateParts(invitation.eventDateIso);
  const monogram = extractMonogram(invitation.primaryNames);
  const padY = compact ? 'py-10 px-4 sm:px-5' : 'py-14 sm:py-20 px-4 sm:px-6 md:px-10';
  const innerWidth = compact ? 'max-w-md' : 'max-w-3xl';

  // ---------------- COVER / ENVELOPE ----------------
  if (!opened) {
    // 1. SOLSTICE: Full-bleed cinematic sunset cover with contrast scrim
    if (theme === 'solstice') {
      return (
        <div
          className={`relative ${
            compact ? 'min-h-[600px]' : 'min-h-dvh'
          } flex flex-col justify-between overflow-hidden ${
            coverImg ? 'bg-[#1C1917]' : 'bg-gradient-to-b from-[#2A231E] via-[#1C1917] to-[#141210]'
          } text-[#FBF8F3]`}
        >
          {coverImg && (
            <>
              <EditorialImg
                src={coverImg}
                alt={invitation.primaryNames}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25" />
            </>
          )}
          {!coverImg && (
            <div className="absolute inset-4 sm:inset-8 border border-white/15 pointer-events-none" />
          )}

          <div className="relative z-10 p-5 sm:p-8 flex items-center justify-between gap-4">
            <p className="text-[11px] sm:text-xs tracking-[0.2em] uppercase text-white/85 truncate">
              {invitation.title} · {invitation.city || 'Indonesia'}
            </p>
            {onCloseDemo && (
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 text-xs font-medium bg-white/15 backdrop-blur-sm text-white border border-white/30 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
              >
                Tutup
              </button>
            )}
          </div>

          <div className="relative z-10 px-5 sm:px-10 pb-10 sm:pb-16 pt-20 max-w-2xl mx-auto w-full text-center">
            <p className="font-mono text-xs tabular-nums tracking-[0.18em] text-white/80 mb-3">
              {formattedDate}
            </p>
            <h1 className="font-serif text-[clamp(2.6rem,9vw,4.5rem)] leading-[1.03] tracking-tight text-white">
              {invitation.primaryNames}
            </h1>
            <p className="mt-4 text-sm text-white/85 leading-relaxed max-w-md mx-auto">
              {invitation.subtitle}
            </p>

            <div className="mt-8 pt-6 border-t border-white/25 max-w-xs mx-auto">
              <p className="text-xs text-white/75 mb-1">Kepada Yth.</p>
              <p className="font-serif text-2xl text-white mb-6">
                {guestName || 'Tamu Undangan'}
              </p>
              <button
                type="button"
                onClick={handleOpenInvitation}
                className="min-h-[44px] px-7 py-3 text-sm font-medium bg-[#FBF8F3] text-[#1C1917] hover:bg-white transition-colors whitespace-nowrap"
              >
                Buka Undangan
              </button>
              {musicEnabled && (
                <p className="mt-3 text-xs text-white/80 inline-flex items-center justify-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  {activeTrackTitle}
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    // 2. VELIN: Monochrome Swiss gallery cover with oversized date centerpiece
    if (theme === 'velin') {
      return (
        <div
          className={`${surfaceBg} ${textMain} ${
            compact ? 'min-h-[600px]' : 'min-h-dvh'
          } flex flex-col justify-between`}
        >
          <div className={`px-5 sm:px-8 py-4 border-b ${hairline} flex items-center justify-between gap-4`}>
            <span className="text-[11px] tracking-[0.22em] uppercase text-[#6B645C] truncate">
              {invitation.title}
            </span>
            {onCloseDemo && (
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 text-xs font-medium border border-[#D9D0C3] hover:bg-[#F4F0E8] whitespace-nowrap"
              >
                Tutup
              </button>
            )}
          </div>

          <div
            className={`flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 grid grid-cols-1 ${
              coverImg && !compact ? 'md:grid-cols-12' : ''
            } gap-8 items-center`}
          >
            {coverImg && (
              <div className={compact ? '' : 'md:col-span-5'}>
                <div className="aspect-[3/4] max-w-xs mx-auto overflow-hidden border border-[#111111]/15">
                  <EditorialImg
                    src={coverImg}
                    alt={invitation.primaryNames}
                    className="w-full h-full object-cover grayscale"
                  />
                </div>
              </div>
            )}

            <div
              className={`${
                compact || !coverImg
                  ? 'text-center max-w-2xl mx-auto'
                  : 'md:col-span-7 text-center md:text-left'
              } space-y-6`}
            >
              <p className="font-mono text-2xl sm:text-4xl tracking-[0.14em] tabular-nums text-[#111111]">
                {dateParts.day} . {dateParts.month} . {dateParts.year}
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,8.5vw,4.5rem)] leading-[1.02] text-[#111111]">
                {invitation.primaryNames}
              </h1>
              <div
                className={`border-t ${hairline} pt-5 max-w-sm ${
                  compact || !coverImg ? 'mx-auto' : 'mx-auto md:mx-0'
                }`}
              >
                <p className="text-xs text-[#6B645C] mb-1">Kepada Yth.</p>
                <p className="font-serif text-2xl mb-5">{guestName || 'Tamu Undangan'}</p>
                <button
                  type="button"
                  onClick={handleOpenInvitation}
                  className={`min-h-[44px] px-7 py-3 text-sm font-medium transition-colors whitespace-nowrap ${btnPrimary}`}
                >
                  Buka Undangan
                </button>
                {musicEnabled && (
                  <p
                    className={`mt-3 text-xs text-[#6B645C] flex items-center ${
                      compact || !coverImg ? 'justify-center' : 'justify-center md:justify-start'
                    } gap-1.5`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {activeTrackTitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className={`px-5 sm:px-8 py-4 border-t ${hairline} text-[11px] text-[#6B645C] flex justify-between gap-4`}>
            <span>{invitation.city || 'Indonesia'}</span>
            <span>{EVENT_TYPE_LABELS[invitation.eventType]}</span>
          </div>
        </div>
      );
    }

    // 3. ATELIER: Asymmetric champagne cover with monogram & offset editorial frame
    if (theme === 'atelier') {
      return (
        <div
          className={`${surfaceBg} ${textMain} ${
            compact ? 'min-h-[600px]' : 'min-h-dvh'
          } flex flex-col justify-between p-4 sm:p-8`}
        >
          <div className={`flex-1 max-w-4xl w-full mx-auto border ${hairline} bg-white/60 flex flex-col justify-between p-5 sm:p-10`}>
            <div className="flex items-center justify-between gap-4 border-b border-[#E5DDD0] pb-4">
              <span className="font-serif text-xl tracking-[0.2em] text-[#1B3B2B]">{monogram}</span>
              {onCloseDemo ? (
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3 py-1.5 text-xs border border-[#D9D0C3] bg-white hover:bg-[#F2EDE4] whitespace-nowrap"
                >
                  Tutup
                </button>
              ) : (
                <span className="text-[11px] tracking-[0.16em] uppercase text-[#6B645C]">
                  {invitation.city}
                </span>
              )}
            </div>

            <div
              className={`py-8 grid grid-cols-1 ${
                coverImg && !compact ? 'md:grid-cols-12' : ''
              } gap-8 items-center`}
            >
              <div
                className={
                  compact || !coverImg
                    ? 'text-center order-2 max-w-xl mx-auto'
                    : 'md:col-span-6 text-center md:text-left'
                }
              >
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#6B645C] mb-3">
                  {invitation.title}
                </p>
                <h1 className="font-serif text-[clamp(2.4rem,8vw,4.1rem)] leading-[1.05] text-[#1C1917]">
                  {invitation.primaryNames}
                </h1>
                <p className="mt-3 font-mono text-xs tabular-nums text-[#6B645C]">
                  {formattedDate}
                </p>
                <div
                  className={`mt-7 pt-5 border-t ${hairline} max-w-xs ${
                    compact || !coverImg ? 'mx-auto' : 'mx-auto md:mx-0'
                  }`}
                >
                  <p className="text-xs text-[#6B645C] mb-1">Kepada Yth.</p>
                  <p className="font-serif text-2xl mb-5">{guestName || 'Tamu Undangan'}</p>
                  <button
                    type="button"
                    onClick={handleOpenInvitation}
                    className={`min-h-[44px] px-7 py-3 text-sm font-medium transition-colors whitespace-nowrap ${btnPrimary}`}
                  >
                    Buka Undangan
                  </button>
                  {musicEnabled && (
                    <p className="mt-3 text-xs text-[#6B645C] inline-flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" />
                      {activeTrackTitle}
                    </p>
                  )}
                </div>
              </div>

              {coverImg && (
                <div className={compact ? 'order-1' : 'md:col-span-6'}>
                  <div className="p-2 border border-[#E5DDD0] bg-white max-w-xs mx-auto">
                    <div className="aspect-[3/4] overflow-hidden">
                      <EditorialImg
                        src={coverImg}
                        alt={invitation.primaryNames}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-[#E5DDD0] pt-4 text-center text-[11px] tracking-[0.14em] uppercase text-[#6B645C]">
              {invitation.subtitle}
            </div>
          </div>
        </div>
      );
    }

    // 4. GALLERY split cover
    if (theme === 'gallery') {
      return (
        <div
          className={`${surfaceBg} ${textMain} ${
            compact ? 'min-h-[600px]' : 'min-h-dvh'
          } flex flex-col justify-between relative overflow-hidden`}
        >
          {onCloseDemo && (
            <div className="relative z-20 flex justify-end p-4 sm:p-5">
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 text-xs font-medium bg-white/90 text-[#1C1917] border border-[#E3DCD2] hover:bg-white transition-colors whitespace-nowrap"
              >
                Tutup Pratinjau
              </button>
            </div>
          )}
          <div
            className={`flex-1 grid grid-cols-1 ${
              coverImg && !compact ? 'md:grid-cols-12' : ''
            } items-stretch`}
          >
            <div
              className={`${
                compact || !coverImg
                  ? 'p-6 sm:p-10 md:p-16 text-center items-center max-w-2xl mx-auto w-full'
                  : 'md:col-span-6 p-7 sm:p-10 md:p-16'
              } flex flex-col justify-between`}
            >
              <div className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#6B645C]">
                {EVENT_TYPE_LABELS[invitation.eventType]} · {invitation.city || 'Indonesia'}
              </div>
              <div className="my-8 sm:my-10">
                <p className="text-xs text-[#6B645C] mb-3">{invitation.title}</p>
                <h1 className="font-serif text-[clamp(2.4rem,8vw,4rem)] leading-[1.04] tracking-tight text-[#1C1917]">
                  {invitation.primaryNames}
                </h1>
                <p
                  className={`mt-4 text-sm text-[#57534E] leading-relaxed max-w-sm ${
                    !coverImg || compact ? 'mx-auto' : ''
                  }`}
                >
                  {invitation.subtitle}
                </p>
              </div>
              <div className={`space-y-4 ${!coverImg || compact ? 'w-full max-w-xs mx-auto' : ''}`}>
                <div className={`border-t ${hairline} pt-4`}>
                  <p className="text-xs text-[#6B645C] mb-1">Kepada Yth.</p>
                  <p className="text-base font-medium text-[#1C1917]">
                    {guestName || 'Tamu Undangan'}
                  </p>
                </div>
                <div className={`space-y-2.5 ${!coverImg || compact ? 'flex flex-col items-center' : ''}`}>
                  <button
                    type="button"
                    onClick={handleOpenInvitation}
                    className={`min-h-[44px] px-6 py-3 text-sm font-medium transition-colors whitespace-nowrap ${btnPrimary}`}
                  >
                    Buka Undangan
                  </button>
                  {musicEnabled && (
                    <p className="text-xs text-[#6B645C] flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" />
                      Lagu latar: {activeTrackTitle}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {coverImg && (
              <div className={`${compact ? 'min-h-[240px]' : 'md:col-span-6 min-h-[260px]'} relative`}>
                <EditorialImg
                  src={coverImg}
                  alt={invitation.primaryNames}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
      );
    }

    // 5. MONOGRAPH, BOTANICAL, ARCHWAY, NOCTURNE centered covers
    const isArched = theme === 'botanical' || theme === 'archway';
    return (
      <div
        className={`${surfaceBg} ${textMain} ${
          compact ? 'min-h-[600px]' : 'min-h-dvh'
        } flex flex-col justify-between relative overflow-hidden`}
      >
        {onCloseDemo && (
          <div className="relative z-20 flex justify-end p-4 sm:p-5">
            <button
              type="button"
              onClick={handleClose}
              className={`px-3.5 py-2 text-xs font-medium border ${hairline} ${cardBg} ${textMain} transition-colors whitespace-nowrap`}
            >
              Tutup Pratinjau
            </button>
          </div>
        )}

        <div className={`flex-1 flex flex-col items-center justify-center text-center ${compact ? 'p-5 py-8' : 'p-6 sm:p-10 md:p-16'}`}>
          <div
            className={`w-full max-w-xl ${
              theme === 'monograph' || isDark
                ? `border ${hairline} p-6 sm:p-10 ${isDark ? 'bg-[#1D1A18]' : 'bg-white/60'}`
                : ''
            }`}
          >
            <p className={`text-[11px] sm:text-xs tracking-[0.2em] uppercase ${textMuted} mb-5`}>
              {invitation.title} · {EVENT_TYPE_LABELS[invitation.eventType]}
            </p>

            {coverImg && (
              <div
                className={`mx-auto mb-7 ${
                  theme === 'archway' ? `p-1.5 border ${hairline} rounded-t-[999px] inline-block` : ''
                }`}
              >
                <div
                  className={`mx-auto overflow-hidden ${
                    isArched
                      ? 'w-44 h-56 sm:w-52 sm:h-64 rounded-t-[999px]'
                      : 'w-44 h-56 sm:w-56 sm:h-64'
                  } ${isDark ? 'border border-[#3A332C]' : ''}`}
                >
                  <EditorialImg
                    src={coverImg}
                    alt={invitation.primaryNames}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            {theme === 'archway' && (
              <p className={`text-[11px] ${accentText} tracking-[0.35em] mb-3`} aria-hidden="true">
                ◆
              </p>
            )}

            <h1 className={`font-serif text-[clamp(2.25rem,8vw,3.75rem)] leading-[1.06] ${textMain}`}>
              {invitation.primaryNames}
            </h1>
            <p className={`mt-3 text-xs sm:text-sm ${textMuted} font-mono tabular-nums`}>
              {formattedDate}
            </p>

            <div className={`border-t ${hairline} mt-7 pt-6 max-w-xs mx-auto`}>
              <p className={`text-xs ${textMuted} mb-1`}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
              <p className={`font-serif text-2xl ${textMain} mb-6`}>
                {guestName || 'Tamu Undangan'}
              </p>
              <button
                type="button"
                onClick={handleOpenInvitation}
                className={`min-h-[44px] px-7 py-3 text-sm font-medium transition-colors whitespace-nowrap ${btnPrimary}`}
              >
                Buka Undangan
              </button>
              {musicEnabled && (
                <p className={`mt-3 text-xs ${textMuted} flex items-center justify-center gap-1.5`}>
                  <Volume2 className="w-3.5 h-3.5" />
                  Lagu latar: {activeTrackTitle}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- OPENED INVITATION BODY ----------------
  return (
    <div className={`${surfaceBg} ${textMain} min-h-full relative overflow-x-hidden`}>
      {onCloseDemo && (
        <div className={`sticky top-0 z-30 ${surfaceBg}/95 backdrop-blur-sm border-b ${hairline} px-4 sm:px-5 py-3 flex items-center justify-between gap-3`}>
          <span className={`text-xs ${textMuted} truncate`}>
            Pratinjau · {invitation.primaryNames}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                musicPlayer.stop();
                setMusicPlaying(false);
                setOpened(false);
              }}
              className={`text-xs ${textMuted} hover:${textMain} transition-colors whitespace-nowrap`}
            >
              Sampul
            </button>
            <button
              type="button"
              onClick={handleClose}
              className={`px-3 py-1.5 text-xs font-medium ${btnPrimary} transition-colors whitespace-nowrap`}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Opening Hero */}
      <section className={`${padY} border-b ${hairline}`}>
        <div className={`${innerWidth} mx-auto text-center`}>
          {theme === 'atelier' && (
            <p className={`font-serif text-lg tracking-[0.25em] ${accentText} mb-3`}>{monogram}</p>
          )}
          {theme === 'velin' && (
            <p className="font-mono text-lg sm:text-xl tracking-[0.2em] tabular-nums mb-3 text-[#111111]">
              {dateParts.day} . {dateParts.month} . {dateParts.year}
            </p>
          )}
          <p className={`text-[11px] sm:text-xs tracking-[0.2em] uppercase ${textMuted} mb-3`}>
            {invitation.title}
          </p>
          <h1 className={`font-serif text-[clamp(2.25rem,8vw,3.75rem)] leading-[1.08] ${textMain}`}>
            {invitation.primaryNames}
          </h1>
          <p className={`mt-4 text-sm ${textBody} leading-relaxed max-w-lg mx-auto`}>
            {invitation.subtitle}
          </p>
          {invitation.secondaryNames && (
            <p className={`mt-3 text-xs ${textMuted} max-w-xl mx-auto leading-relaxed`}>
              {invitation.secondaryNames}
            </p>
          )}

          {coverImg && (
            <div
              className={`mt-8 sm:mt-10 mx-auto overflow-hidden ${
                theme === 'botanical' || theme === 'archway'
                  ? 'max-w-sm rounded-t-[999px] aspect-[3/4]'
                  : theme === 'solstice'
                    ? 'max-w-3xl aspect-[16/9]'
                    : 'max-w-2xl aspect-[4/3]'
              } ${isDark ? 'border border-[#3A332C]' : ''}`}
            >
              <EditorialImg
                src={coverImg}
                alt={invitation.primaryNames}
                className={`w-full h-full object-cover ${theme === 'velin' ? 'grayscale' : ''}`}
              />
            </div>
          )}

          <div className={`mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs ${textMuted}`}>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="w-3.5 h-3.5" />
              {formattedDate}
            </span>
            {invitation.city && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {invitation.city}
                </span>
              </>
            )}
          </div>

          {/* Countdown */}
          <div className={`mt-8 sm:mt-10 pt-7 border-t ${hairline} grid grid-cols-3 gap-3 max-w-sm mx-auto`}>
            <div>
              <p className={`font-mono text-2xl sm:text-3xl tabular-nums ${textMain}`}>
                {String(countdown.days).padStart(2, '0')}
              </p>
              <p className={`text-xs ${textMuted} mt-1`}>Hari</p>
            </div>
            <div>
              <p className={`font-mono text-2xl sm:text-3xl tabular-nums ${textMain}`}>
                {String(countdown.hours).padStart(2, '0')}
              </p>
              <p className={`text-xs ${textMuted} mt-1`}>Jam</p>
            </div>
            <div>
              <p className={`font-mono text-2xl sm:text-3xl tabular-nums ${textMain}`}>
                {String(countdown.minutes).padStart(2, '0')}
              </p>
              <p className={`text-xs ${textMuted} mt-1`}>Menit</p>
            </div>
          </div>
          {countdown.passed && (
            <p className={`mt-4 text-xs ${textMuted}`}>Acara telah berlangsung atau hari ini.</p>
          )}
        </div>
      </section>

      {/* Dynamic Customizable Sections */}
      {(() => {
        const visibleSections: SectionConfig[] = effectiveSections.filter((section) => {
          if (!section.enabled) return false;
          switch (section.key) {
            case 'quote':
              return Boolean(invitation.quote?.trim());
            case 'story':
              return Boolean(invitation.story?.trim());
            case 'gallery':
              return galleryImages.length > 0;
            case 'sessions':
              return invitation.sessions.length > 0;
            case 'gift':
              return invitation.giftAccounts.length > 0;
            case 'rsvp':
              return Boolean(invitation.allowRsvp);
            case 'guestbook':
              return Boolean(invitation.allowGuestbook);
            default:
              return false;
          }
        });

        const photoFrameClass =
          theme === 'botanical' || theme === 'archway'
            ? 'rounded-t-[999px]'
            : '';
        const photoImgClass =
          theme === 'velin'
            ? 'w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-300'
            : 'w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500';
        const frameBorder = isDark ? 'border border-[#3A332C]' : `border ${hairline}`;

        return visibleSections.map((section, visibleIdx) => {
          const isLast = visibleIdx === visibleSections.length - 1;
          const bgClass = visibleIdx % 2 === 0 ? bandBg : surfaceBg;
          const borderClass = isLast ? '' : `border-b ${hairline}`;

          switch (section.key) {
            case 'quote':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto`}>
                    <blockquote className="text-center max-w-2xl mx-auto">
                      <p className={`text-[11px] tracking-[0.18em] uppercase ${textMuted} mb-4`}>
                        {section.label}
                      </p>
                      <p className={`font-serif italic text-[clamp(1.35rem,4.5vw,1.9rem)] leading-relaxed ${textMain}`}>
                        “{invitation.quote}”
                      </p>
                      {invitation.quoteSource && (
                        <footer className={`mt-4 text-[11px] tracking-[0.16em] uppercase ${textMuted}`}>
                          {invitation.quoteSource}
                        </footer>
                      )}
                    </blockquote>
                  </div>
                </section>
              );

            case 'story':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto`}>
                    {secondaryImg ? (
                      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-12'} gap-7 sm:gap-8 items-center`}>
                        <div className={compact ? '' : 'md:col-span-5'}>
                          <div className={`aspect-[3/4] max-w-xs mx-auto overflow-hidden ${photoFrameClass} ${isDark ? 'border border-[#3A332C]' : ''}`}>
                            <EditorialImg
                              src={secondaryImg}
                              alt={`Kisah ${invitation.primaryNames}`}
                              className={`w-full h-full object-cover ${theme === 'velin' ? 'grayscale' : ''}`}
                            />
                          </div>
                        </div>
                        <div className={compact ? '' : 'md:col-span-7'}>
                          <p className={`text-[11px] tracking-[0.16em] uppercase ${textMuted} mb-2`}>
                            Kisah Perjalanan
                          </p>
                          <h2 className={`font-serif text-3xl sm:text-4xl ${textMain} mb-4`}>
                            {section.label}
                          </h2>
                          <p className={`text-sm sm:text-[15px] ${textBody} leading-[1.8]`}>
                            {invitation.story}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-2xl mx-auto text-center">
                        <p className={`text-[11px] tracking-[0.16em] uppercase ${textMuted} mb-2`}>
                          Kisah Perjalanan
                        </p>
                        <h2 className={`font-serif text-3xl sm:text-4xl ${textMain} mb-4`}>
                          {section.label}
                        </h2>
                        <p className={`text-sm sm:text-[15px] ${textBody} leading-[1.85]`}>
                          {invitation.story}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              );

            case 'gallery':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto`}>
                    <div className="text-center mb-8 sm:mb-10">
                      <p className={`text-[11px] tracking-[0.18em] uppercase ${textMuted} mb-2`}>
                        {invitation.gallerySubtitle?.trim() || 'Potret & Kenangan'}
                      </p>
                      <h2 className={`font-serif text-3xl sm:text-4xl ${textMain}`}>
                        {invitation.galleryTitle?.trim() || section.label}
                      </h2>
                    </div>

                    {galleryLayout === 'carousel' ? (
                      <div className="space-y-4">
                        <div
                          ref={carouselRef}
                          onScroll={(e) => {
                            const container = e.currentTarget;
                            const children = Array.from(container.children) as HTMLElement[];
                            let closest = 0;
                            let minDist = Number.POSITIVE_INFINITY;
                            children.forEach((child, i) => {
                              const dist = Math.abs(child.offsetLeft - container.scrollLeft);
                              if (dist < minDist) {
                                minDist = dist;
                                closest = i;
                              }
                            });
                            if (closest !== carouselIdx) setCarouselIdx(closest);
                          }}
                          className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 scroll-smooth"
                        >
                          {galleryImages.map((item, idx) => (
                            <button
                              key={`${item.url}-${idx}`}
                              type="button"
                              onClick={() => openLightbox(idx)}
                              className={`group shrink-0 ${
                                compact ? 'w-[82%]' : 'w-[82%] sm:w-[48%]'
                              } snap-start text-left focus:outline-none`}
                            >
                              <div className={`aspect-[4/5] overflow-hidden ${photoFrameClass} ${frameBorder} bg-[#EAE3D8]/40`}>
                                <EditorialImg
                                  src={item.url}
                                  alt={item.caption || `Foto galeri ${idx + 1}`}
                                  className={photoImgClass}
                                />
                              </div>
                              {item.caption && (
                                <p className={`mt-2.5 text-xs ${textMuted} leading-relaxed line-clamp-2`}>
                                  {item.caption}
                                </p>
                              )}
                            </button>
                          ))}
                        </div>

                        {galleryImages.length > 1 && (
                          <div className={`flex items-center justify-between pt-2 border-t ${hairline}`}>
                            <span className={`font-mono text-xs tabular-nums ${textMuted}`}>
                              {String(carouselIdx + 1).padStart(2, '0')} /{' '}
                              {String(galleryImages.length).padStart(2, '0')}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => scrollCarouselTo(carouselIdx - 1)}
                                disabled={carouselIdx <= 0}
                                aria-label="Foto sebelumnya"
                                className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center border ${hairline} ${cardBg} ${textMain} disabled:opacity-35 transition-colors`}
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => scrollCarouselTo(carouselIdx + 1)}
                                disabled={carouselIdx >= galleryImages.length - 1}
                                aria-label="Foto berikutnya"
                                className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center border ${hairline} ${cardBg} ${textMain} disabled:opacity-35 transition-colors`}
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : galleryLayout === 'grid' ? (
                      <div className={`grid grid-cols-2 ${compact ? '' : 'sm:grid-cols-3'} gap-3 sm:gap-4`}>
                        {galleryImages.map((item, idx) => (
                          <button
                            key={`${item.url}-${idx}`}
                            type="button"
                            onClick={() => openLightbox(idx)}
                            className="group text-left focus:outline-none"
                          >
                            <div className={`aspect-[3/4] overflow-hidden ${photoFrameClass} ${frameBorder} bg-[#EAE3D8]/40`}>
                              <EditorialImg
                                src={item.url}
                                alt={item.caption || `Foto galeri ${idx + 1}`}
                                className={photoImgClass}
                              />
                            </div>
                            {item.caption && (
                              <p className={`mt-2 text-xs ${textMuted} line-clamp-2`}>
                                {item.caption}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-4 sm:space-y-5">
                        {galleryImages[0] && (
                          <button
                            type="button"
                            onClick={() => openLightbox(0)}
                            className="group block w-full text-left focus:outline-none"
                          >
                            <div
                              className={`${
                                compact ? 'aspect-[4/3]' : 'aspect-[16/10]'
                              } overflow-hidden ${photoFrameClass} ${frameBorder} bg-[#EAE3D8]/40`}
                            >
                              <EditorialImg
                                src={galleryImages[0].url}
                                alt={galleryImages[0].caption || 'Foto utama galeri'}
                                className={photoImgClass}
                              />
                            </div>
                            {galleryImages[0].caption && (
                              <p className={`mt-2.5 text-xs ${textMuted} text-center`}>
                                {galleryImages[0].caption}
                              </p>
                            )}
                          </button>
                        )}
                        {galleryImages.length > 1 && (
                          <div className="grid grid-cols-2 gap-3 sm:gap-5">
                            {galleryImages.slice(1).map((item, i) => {
                              const idx = i + 1;
                              return (
                                <button
                                  key={`${item.url}-${idx}`}
                                  type="button"
                                  onClick={() => openLightbox(idx)}
                                  className="group text-left focus:outline-none"
                                >
                                  <div
                                    className={`${
                                      compact ? 'aspect-square' : 'aspect-[4/5]'
                                    } overflow-hidden ${photoFrameClass} ${frameBorder} bg-[#EAE3D8]/40`}
                                  >
                                    <EditorialImg
                                      src={item.url}
                                      alt={item.caption || `Foto galeri ${idx + 1}`}
                                      className={photoImgClass}
                                    />
                                  </div>
                                  {item.caption && (
                                    <p className={`mt-2 text-xs ${textMuted} line-clamp-2`}>
                                      {item.caption}
                                    </p>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              );

            case 'sessions':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto`}>
                    <div className="text-center mb-8 sm:mb-10">
                      <p className={`text-[11px] tracking-[0.18em] uppercase ${textMuted} mb-2`}>
                        Rangkaian Acara
                      </p>
                      <h2 className={`font-serif text-3xl sm:text-4xl ${textMain}`}>
                        {section.label}
                      </h2>
                    </div>

                    {theme === 'velin' ? (
                      <div className={`divide-y ${hairline} border-t border-b ${hairline}`}>
                        {invitation.sessions.map((session, i) => (
                          <div key={`${session.title}-${i}`} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                            <div className="sm:col-span-4">
                              <p className="font-mono text-xs tabular-nums text-[#6B645C] mb-1">0{i + 1}</p>
                              <h3 className="font-serif text-2xl text-[#111111]">{session.title}</h3>
                            </div>
                            <div className="sm:col-span-5 text-sm text-[#44403C] space-y-1">
                              <p className="font-medium text-[#111111]">{session.dateLabel}</p>
                              <p className="font-mono text-xs tabular-nums text-[#6B645C]">{session.timeLabel}</p>
                              <p className="pt-1 font-medium text-[#111111]">{session.venue}</p>
                              <p className="text-xs text-[#6B645C]">{session.address}</p>
                            </div>
                            <div className="sm:col-span-3 sm:text-right">
                              {session.mapUrl && (
                                <a
                                  href={session.mapUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] underline underline-offset-4"
                                >
                                  Peta
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={`grid grid-cols-1 ${compact || invitation.sessions.length === 1 ? '' : 'md:grid-cols-2'} gap-5 sm:gap-6`}>
                        {invitation.sessions.map((session, i) => (
                          <div
                            key={`${session.title}-${i}`}
                            className={`border ${hairline} ${cardBg} p-5 sm:p-8 flex flex-col justify-between`}
                          >
                            <div>
                              <p className={`text-xs font-mono tabular-nums ${accentText} mb-2`}>
                                0{i + 1}
                              </p>
                              <h3 className={`font-serif text-2xl ${textMain} mb-4`}>{session.title}</h3>
                              <div className={`space-y-1.5 text-sm ${textBody}`}>
                                <p className={`font-medium ${textMain}`}>{session.dateLabel}</p>
                                <p className={`font-mono text-xs tabular-nums ${textMuted}`}>
                                  {session.timeLabel}
                                </p>
                                <p className={`pt-3 font-medium ${textMain}`}>{session.venue}</p>
                                <p className={`text-xs ${textMuted} leading-relaxed`}>{session.address}</p>
                              </div>
                            </div>
                            {session.mapUrl && (
                              <div className={`mt-6 pt-4 border-t ${hairline}`}>
                                <a
                                  href={session.mapUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${accentText} hover:underline`}
                                >
                                  Buka Peta Lokasi
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );

            case 'gift':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto max-w-2xl text-center`}>
                    <p className={`text-[11px] tracking-[0.18em] uppercase ${textMuted} mb-2`}>
                      Tanda Kasih
                    </p>
                    <h2 className={`font-serif text-3xl ${textMain} mb-3`}>{section.label}</h2>
                    <p className={`text-sm ${textBody} leading-relaxed mb-8`}>
                      Doa restu Anda adalah karunia terbesar bagi kami. Apabila bermaksud mengirimkan tanda kasih, informasi berikut tersedia untuk kemudahan Anda.
                    </p>

                    <div className={`grid grid-cols-1 ${compact || invitation.giftAccounts.length === 1 ? '' : 'sm:grid-cols-2'} gap-4 text-left`}>
                      {invitation.giftAccounts.map((acc, idx) => (
                        <div key={`${acc.bankName}-${idx}`} className={`border ${hairline} ${cardBg} p-5`}>
                          <p className={`text-xs ${textMuted} mb-2`}>{acc.bankName}</p>
                          <p className={`font-mono text-base sm:text-lg tabular-nums ${textMain} tracking-wide break-all`}>
                            {acc.accountNumber}
                          </p>
                          <p className={`text-xs ${textBody} mt-1 mb-4`}>a.n. {acc.accountHolder}</p>
                          <button
                            type="button"
                            onClick={() => handleCopyAccount(acc.accountNumber, idx)}
                            className={`min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium ${accentText} hover:underline whitespace-nowrap`}
                          >
                            {copiedIndex === idx ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" /> Salin Nomor
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );

            case 'rsvp':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto max-w-xl`}>
                    <div className="text-center mb-8">
                      <p className={`text-[11px] tracking-[0.18em] uppercase ${textMuted} mb-2`}>
                        Konfirmasi Kehadiran
                      </p>
                      <h2 className={`font-serif text-3xl sm:text-4xl ${textMain}`}>
                        {section.label}
                      </h2>
                    </div>

                    {submitted ? (
                      <div className={`border ${hairline} ${cardBg} p-7 sm:p-8 text-center`}>
                        <p className={`font-serif text-2xl ${accentText} mb-2`}>
                          Terima kasih, {formName || 'Tamu Undangan'}
                        </p>
                        <p className={`text-sm ${textBody} mb-6`}>
                          Konfirmasi kehadiran dan ucapan Anda sudah kami terima dengan baik.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSubmitted(false)}
                          className={`text-xs font-medium ${textMain} underline underline-offset-4`}
                        >
                          Kirim ucapan lain
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleRsvpSubmit} className={`border ${hairline} ${cardBg} p-5 sm:p-8 space-y-5`}>
                        <div>
                          <label htmlFor="rsvp-name" className={`block text-xs font-medium ${textBody} mb-1.5`}>
                            Nama Lengkap
                          </label>
                          <input
                            id="rsvp-name"
                            type="text"
                            required
                            maxLength={SCHEMA_LIMITS.RSVP_NAME_MAX}
                            value={formName}
                            onChange={(e) => setFormName(e.target.value)}
                            placeholder="Contoh: Budi Santoso"
                            className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm border focus:outline-none ${inputBg}`}
                          />
                        </div>

                        <div>
                          <span className={`block text-xs font-medium ${textBody} mb-1.5`}>
                            Status Kehadiran
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setAttendance('hadir')}
                              className={`min-h-[44px] py-2.5 px-2 text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap ${
                                attendance === 'hadir'
                                  ? `${btnPrimary} border-transparent`
                                  : `${cardBg} ${textBody} ${hairline}`
                              }`}
                            >
                              Akan Hadir
                            </button>
                            <button
                              type="button"
                              onClick={() => setAttendance('tidak_hadir')}
                              className={`min-h-[44px] py-2.5 px-2 text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap ${
                                attendance === 'tidak_hadir'
                                  ? isDark
                                    ? 'bg-[#F5EFE6] text-[#171514] border-[#F5EFE6]'
                                    : 'bg-[#1C1917] text-white border-[#1C1917]'
                                  : `${cardBg} ${textBody} ${hairline}`
                              }`}
                            >
                              Belum Bisa Hadir
                            </button>
                          </div>
                        </div>

                        {attendance === 'hadir' && (
                          <div>
                            <label htmlFor="rsvp-count" className={`block text-xs font-medium ${textBody} mb-1.5`}>
                              Jumlah Tamu
                            </label>
                            <select
                              id="rsvp-count"
                              value={guestCount}
                              onChange={(e) => setGuestCount(Number(e.target.value))}
                              className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm border focus:outline-none ${inputBg}`}
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option key={n} value={n}>
                                  {n} orang
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label htmlFor="rsvp-message" className={`block text-xs font-medium ${textBody} mb-1.5`}>
                            Doa & Ucapan (opsional)
                          </label>
                          <textarea
                            id="rsvp-message"
                            rows={3}
                            maxLength={SCHEMA_LIMITS.RSVP_MESSAGE_MAX}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Tuliskan doa atau pesan singkat Anda..."
                            className={`w-full px-3.5 py-2.5 text-sm border focus:outline-none resize-none ${inputBg}`}
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={submitting}
                          className={`w-full min-h-[46px] py-3 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${btnPrimary}`}
                        >
                          <Send className="w-4 h-4" />
                          {submitting ? 'Mengirim...' : 'Kirim Konfirmasi'}
                        </button>
                      </form>
                    )}
                  </div>
                </section>
              );

            case 'guestbook':
              return (
                <section key={section.key} className={`${padY} ${bgClass} ${borderClass}`}>
                  <div className={`${innerWidth} mx-auto max-w-2xl`}>
                    <div className={`flex items-baseline justify-between mb-8 border-b ${hairline} pb-3`}>
                      <h2 className={`font-serif text-3xl ${textMain}`}>{section.label}</h2>
                      <span className={`text-xs font-mono tabular-nums ${textMuted}`}>
                        {rsvps.filter((r) => r.message.trim().length > 0).length} ucapan
                      </span>
                    </div>

                    {rsvps.filter((r) => r.message.trim().length > 0).length === 0 ? (
                      <p className={`text-sm ${textMuted} text-center py-8`}>
                        Belum ada ucapan yang masuk. Jadilah yang pertama menulis pesan hangat.
                      </p>
                    ) : (
                      <div className={`divide-y ${hairline}`}>
                        {rsvps
                          .filter((r) => r.message.trim().length > 0)
                          .map((entry) => (
                            <article key={entry.id} className="py-5">
                              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                                <h3 className={`font-medium text-sm ${textMain}`}>{entry.guestName}</h3>
                                <span className={`text-xs ${textMuted} shrink-0`}>
                                  {entry.attendance === 'hadir' ? 'Hadir' : 'Tidak Hadir'} ·{' '}
                                  {formatRsvpDate(entry.createdAt)}
                                </span>
                              </div>
                              <p className={`text-sm ${textBody} leading-relaxed`}>{entry.message}</p>
                            </article>
                          ))}
                      </div>
                    )}
                  </div>
                </section>
              );

            default:
              return null;
          }
        });
      })()}

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && galleryImages[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto galeri"
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="flex items-center justify-between gap-4 text-white/90">
            <span className="font-mono text-xs tabular-nums">
              {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
              {String(galleryImages.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Tutup galeri"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-white/25 bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center gap-2 sm:gap-5 min-h-0 my-3"
            onClick={(e) => e.stopPropagation()}
          >
            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + galleryImages.length) % galleryImages.length,
                  )
                }
                aria-label="Foto sebelumnya"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-white/25 bg-black/40 text-white hover:bg-white/15 transition-colors shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="flex-1 max-w-4xl max-h-full flex items-center justify-center min-w-0">
              <EditorialImg
                src={galleryImages[lightboxIndex].url}
                alt={galleryImages[lightboxIndex].caption || `Foto ${lightboxIndex + 1}`}
                className="max-w-full max-h-[75vh] object-contain"
              />
            </div>

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % galleryImages.length)}
                aria-label="Foto berikutnya"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center border border-white/25 bg-black/40 text-white hover:bg-white/15 transition-colors shrink-0"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="text-center min-h-[28px]">
            {galleryImages[lightboxIndex].caption && (
              <p className="text-sm text-white/90 max-w-2xl mx-auto">
                {galleryImages[lightboxIndex].caption}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Minimal Footer */}
      <footer className={`${surfaceBg} border-t ${hairline} py-8 pb-24 px-5 text-center`}>
        <p className={`font-serif text-xl ${textMain} mb-1`}>{invitation.primaryNames}</p>
        <p className={`text-xs ${textMuted}`}>Dibuat melalui Lim Lumina Studio</p>
      </footer>

      {/* Discreet Floating Music Control */}
      {musicEnabled && mode !== 'preview' && (
        <button
          type="button"
          data-music-control="true"
          onClick={handleToggleMusic}
          aria-label={musicPlaying ? 'Jeda lagu latar' : 'Putar lagu latar'}
          className={`fixed bottom-safe left-4 z-40 inline-flex items-center gap-2 min-h-[40px] max-w-[56vw] px-3.5 py-2 text-xs font-medium border ${hairline} ${
            isDark ? 'bg-[#221F1D]/95 text-[#F5EFE6]' : 'bg-white/95 text-[#1C1917]'
          } backdrop-blur-sm shadow-sm transition-colors whitespace-nowrap`}
        >
          {musicPlaying ? (
            <Volume2 className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
          ) : (
            <VolumeX className={`w-3.5 h-3.5 shrink-0 ${textMuted}`} />
          )}
          <span className="truncate">{musicPlaying ? activeTrackTitle : 'Putar Lagu'}</span>
        </button>
      )}

      {/* Discreet Floating Auto-Scroll Control */}
      {opened && mode !== 'preview' && (
        <button
          type="button"
          data-autoscroll-control="true"
          onClick={handleToggleAutoScroll}
          aria-label={autoScrollActive ? 'Hentikan gulir otomatis' : 'Mulai gulir otomatis'}
          className={`fixed bottom-safe right-4 z-40 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium border ${hairline} ${
            isDark ? 'bg-[#221F1D]/95 text-[#F5EFE6]' : 'bg-white/95 text-[#1C1917]'
          } backdrop-blur-sm shadow-sm transition-colors whitespace-nowrap`}
        >
          {autoScrollActive ? (
            <Pause className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
          ) : (
            <ArrowDown className={`w-3.5 h-3.5 shrink-0 ${textMuted}`} />
          )}
          <span>{autoScrollActive ? 'Jeda Gulir' : 'Gulir'}</span>
        </button>
      )}
    </div>
  );
}
