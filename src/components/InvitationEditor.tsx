import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ACCENT_TOKENS,
  DEFAULT_SECTIONS_CONFIG,
  defaultGalleryForTheme,
  defaultTrackForTheme,
  EDITORIAL_IMAGES,
  EVENT_TYPE_LABELS,
  resolveSectionsConfig,
  THEME_CATALOG,
} from '../data/presets';
import { BUILTIN_TRACKS, musicPlayer } from '../lib/audioPlayer';
import {
  deleteCustomAudioByUrl,
  formatFileSize,
  formatTrackDisplayName,
  isCloudAudioUrl,
  isUploadedAudioUrl,
  resolveAudioPlayableUrl,
  uploadCustomAudio,
  validateAudioFile,
} from '../lib/audioStorage';
import { updateInvitationWithSlug } from '../lib/firestore';
import {
  deleteCloudPhoto,
  isCloudPhotoUrl,
  resolvePhotoUrl,
  uploadGalleryPhoto,
} from '../lib/photoStorage';
import {
  type AccentColor,
  type EventType,
  type GalleryItem,
  type GalleryLayout,
  type Invitation,
  type InvitationDraft,
  type MusicTrackId,
  type RsvpEntry,
  SCHEMA_LIMITS,
  type SectionConfig,
  type SectionKey,
  slugify,
  type ThemeId,
} from '../types';
import { InvitationPreview } from './InvitationPreview';
import { ShareLinkBar } from './ShareLinkBar';

interface Props {
  invitation: Invitation;
  rsvps: RsvpEntry[];
  onSaved: (updated: Invitation) => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
  onOpenPublic: (slug: string) => void;
}

type EditorTab = 'identitas' | 'jadwal' | 'galeri' | 'tema' | 'cerita' | 'pengaturan';

const IMAGE_PRESETS = [
  { label: 'Undangan Katun', url: EDITORIAL_IMAGES.heroWedding },
  { label: 'Halaman Batu', url: EDITORIAL_IMAGES.monographCover },
  { label: 'Atelier Ivory', url: EDITORIAL_IMAGES.atelierIvory },
  { label: 'Nocturne Velvet', url: EDITORIAL_IMAGES.nocturneVelvet },
  { label: 'Paviliun Lengkung', url: EDITORIAL_IMAGES.paviliunArchway },
  { label: 'Surya Senja', url: EDITORIAL_IMAGES.suryaSenja },
  { label: 'Velin Minimal', url: EDITORIAL_IMAGES.velinMinimal },
  { label: 'Jamuan Malam', url: EDITORIAL_IMAGES.galleryBirthday },
  { label: 'Konservatori', url: EDITORIAL_IMAGES.botanicalGeneral },
  { label: 'Potret Pasangan', url: EDITORIAL_IMAGES.couplePortrait },
];

function GalleryThumb({ src, alt }: { src: string; alt: string }) {
  const [resolved, setResolved] = useState<string>(() => (isCloudPhotoUrl(src) ? '' : src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const clean = (src || '').trim();
    if (!clean) {
      setResolved('');
      return;
    }
    if (!isCloudPhotoUrl(clean)) {
      setResolved(clean);
      return;
    }
    let active = true;
    void resolvePhotoUrl(clean).then((url) => {
      if (!active) return;
      if (url) setResolved(url);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-16 h-16 shrink-0 border border-dashed border-[#D9D0C3] bg-[#FBF9F5] flex items-center justify-center text-[10px] text-[#6B645C] text-center px-1 leading-tight">
        {src ? 'Gagal muat' : 'Tanpa foto'}
      </div>
    );
  }
  if (!resolved) {
    return <div className="w-16 h-16 shrink-0 border border-[#E3DCD2] bg-[#EAE3D8]/60" />;
  }
  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-16 h-16 shrink-0 object-cover border border-[#E3DCD2] bg-[#EAE3D8]"
    />
  );
}

function SingleImageControl({
  label,
  hint,
  value,
  uploading,
  onUploadFile,
  onChangeUrl,
  onRemove,
}: {
  label: string;
  hint: string;
  value: string;
  uploading: boolean;
  onUploadFile: (file: File) => void;
  onChangeUrl: (url: string) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const hasImage = Boolean((value || '').trim());

  return (
    <div className="border border-[#E3DCD2] bg-[#FBF9F5] p-3.5 space-y-3">
      <div className="flex items-start gap-3">
        <GalleryThumb src={value} alt={label} />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#1C1917]">{label}</p>
            {hasImage && isCloudPhotoUrl(value) && (
              <span className="font-mono text-[10px] text-[#6B645C] shrink-0">Cloud</span>
            )}
          </div>
          <p className="text-[11px] text-[#6B645C] leading-snug">{hint}</p>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 text-[11px] font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors disabled:opacity-55 whitespace-nowrap"
            >
              <Upload className="w-3 h-3 shrink-0" />
              {uploading ? 'Mengunggah...' : hasImage ? 'Ganti Foto' : 'Unggah Foto'}
            </button>
            <button
              type="button"
              onClick={() => setShowPresets((v) => !v)}
              className="min-h-[34px] px-2.5 text-[11px] font-medium border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8] transition-colors whitespace-nowrap"
            >
              {showPresets ? 'Tutup Preset' : 'Preset'}
            </button>
            <button
              type="button"
              onClick={() => setShowUrl((v) => !v)}
              className="min-h-[34px] px-2.5 text-[11px] font-medium border border-[#D9D0C3] bg-white text-[#57534E] hover:bg-[#F4F0E8] transition-colors whitespace-nowrap"
            >
              {showUrl ? 'Tutup URL' : 'URL'}
            </button>
            {hasImage && (
              <button
                type="button"
                disabled={uploading}
                onClick={onRemove}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 text-[11px] font-medium border border-[#E3DCD2] bg-white text-[#991B1B]/85 hover:bg-red-50 transition-colors disabled:opacity-55 whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                Tanpa Gambar
              </button>
            )}
          </div>
        </div>
      </div>

      {showPresets && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E3DCD2]">
          {IMAGE_PRESETS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                onChangeUrl(preset.url);
                setShowPresets(false);
              }}
              className={`text-left border bg-white overflow-hidden transition-colors ${
                value === preset.url
                  ? 'border-[#1B3B2B]'
                  : 'border-[#E3DCD2] hover:border-[#1C1917]/50'
              }`}
            >
              <img
                src={preset.url}
                alt={preset.label}
                className="w-full h-14 object-cover"
              />
              <p className="px-2 py-1 text-[10px] text-[#44403C] truncate">{preset.label}</p>
            </button>
          ))}
        </div>
      )}

      {showUrl && (
        <div className="pt-2 border-t border-[#E3DCD2]">
          <input
            type="text"
            placeholder="Tempel URL gambar (https://...) atau kosongkan"
            maxLength={SCHEMA_LIMITS.URL_MAX}
            value={value}
            onChange={(e) => onChangeUrl(e.target.value)}
            className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono border border-[#D9D0C3] bg-white focus:outline-none focus:border-[#1C1917]"
          />
        </div>
      )}
    </div>
  );
}

function toDraft(inv: Invitation): InvitationDraft {
  return {
    slug: inv.slug,
    eventType: inv.eventType,
    themeId: inv.themeId,
    accentColor: inv.accentColor,
    status: inv.status,
    title: inv.title,
    subtitle: inv.subtitle,
    primaryNames: inv.primaryNames,
    secondaryNames: inv.secondaryNames,
    eventDateIso: inv.eventDateIso,
    city: inv.city,
    quote: inv.quote,
    quoteSource: inv.quoteSource,
    story: inv.story,
    coverImage: inv.coverImage,
    secondaryImage: inv.secondaryImage,
    sessions: inv.sessions.map((s) => ({ ...s })),
    giftAccounts: inv.giftAccounts.map((g) => ({ ...g })),
    whatsappTemplate: inv.whatsappTemplate,
    allowRsvp: inv.allowRsvp,
    allowGuestbook: inv.allowGuestbook,
    musicEnabled: inv.musicEnabled ?? true,
    musicTrack: inv.musicTrack || defaultTrackForTheme(inv.themeId),
    musicUrl: inv.musicUrl || '',
    musicFileName: inv.musicFileName || '',
    galleryTitle: inv.galleryTitle || 'Galeri Momen',
    gallerySubtitle: inv.gallerySubtitle || 'Potret & Kenangan',
    galleryLayout: inv.galleryLayout || 'editorial',
    galleryImages:
      inv.galleryImages !== undefined
        ? inv.galleryImages.map((g) => ({ url: g.url, caption: g.caption }))
        : defaultGalleryForTheme(inv.themeId, inv.eventType),
    sectionsConfig: resolveSectionsConfig(inv.sectionsConfig),
  };
}

export function InvitationEditor({
  invitation,
  rsvps,
  onSaved,
  onNotify,
  onOpenPublic,
}: Props) {
  const [draft, setDraft] = useState<InvitationDraft>(() => toDraft(invitation));
  const [tab, setTab] = useState<EditorTab>('identitas');
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [previewingTrack, setPreviewingTrack] = useState<MusicTrackId | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [localAudioMeta, setLocalAudioMeta] = useState<{ name: string; size: number } | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [galleryUploadStatus, setGalleryUploadStatus] = useState('');
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [showGalleryPresets, setShowGalleryPresets] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const replaceGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingGalleryIdx, setReplacingGalleryIdx] = useState<number | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<'cover' | 'secondary' | number | null>(null);

  const revokeLocalAudio = () => {
    setLocalAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setLocalAudioMeta(null);
  };

  useEffect(() => {
    setDraft(toDraft(invitation));
    setDirty(false);
    musicPlayer.stop();
    setPreviewingTrack(null);
    setUploadError(null);
    setUploadingAudio(false);
    setUploadProgress(0);
    setShowUrlInput(false);
    setUploadingGallery(false);
    setGalleryUploadStatus('');
    setGalleryUrlInput('');
    setShowGalleryPresets(false);
    setReplacingGalleryIdx(null);
    setUploadingSlot(null);
    revokeLocalAudio();
  }, [invitation.id]);

  useEffect(() => {
    return () => {
      musicPlayer.stop();
      setLocalAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, []);

  const toggleTrackPreview = (trackId: MusicTrackId) => {
    if (previewingTrack === trackId) {
      musicPlayer.stop();
      setPreviewingTrack(null);
      return;
    }
    if (trackId === 'custom') {
      if (localAudioUrl) {
        musicPlayer.start('custom', localAudioUrl);
        setPreviewingTrack('custom');
        return;
      }
      if (isCloudAudioUrl(draft.musicUrl)) {
        setPreviewingTrack('custom');
        void resolveAudioPlayableUrl(draft.musicUrl).then((url) => {
          if (url) {
            musicPlayer.start('custom', url);
          } else {
            setPreviewingTrack(null);
            onNotify('Gagal memuat pratinjau audio dari cloud.', 'error');
          }
        });
        return;
      }
    }
    musicPlayer.start(trackId, draft.musicUrl);
    setPreviewingTrack(trackId);
  };

  const handleAudioFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);

    const validationError = validateAudioFile(file);
    if (validationError) {
      setUploadError(validationError);
      onNotify(validationError, 'error');
      return;
    }

    // Create immediate local preview so user can audition the track right away
    musicPlayer.stop();
    setPreviewingTrack(null);
    const nextLocalUrl = URL.createObjectURL(file);
    setLocalAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextLocalUrl;
    });
    setLocalAudioMeta({ name: file.name, size: file.size });
    patch('musicTrack', 'custom');

    setUploadingAudio(true);
    setUploadProgress(0);
    try {
      const previousUrl = draft.musicUrl || '';
      const result = await uploadCustomAudio(
        invitation.ownerId,
        invitation.id,
        file,
        (pct) => setUploadProgress(pct),
      );
      if (previousUrl && previousUrl !== result.downloadUrl && !isCloudAudioUrl(previousUrl)) {
        void deleteCustomAudioByUrl(previousUrl, invitation.id);
      }
      setDraft((prev) => ({
        ...prev,
        musicTrack: 'custom',
        musicUrl: result.downloadUrl,
        musicFileName: result.fileName,
      }));
      setDirty(true);
      revokeLocalAudio();
      onNotify(`Lagu "${result.fileName}" berhasil diunggah ke cloud. Klik Simpan untuk menerapkan.`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah file audio ke cloud.';
      setUploadError(message);
      onNotify(message, 'error');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleRemoveCustomAudio = () => {
    musicPlayer.stop();
    if (previewingTrack === 'custom') setPreviewingTrack(null);
    const existingUrl = draft.musicUrl || '';
    if (existingUrl) {
      void deleteCustomAudioByUrl(existingUrl, invitation.id);
    }
    revokeLocalAudio();
    setUploadError(null);
    setDraft((prev) => ({
      ...prev,
      musicUrl: '',
      musicFileName: '',
      musicTrack: defaultTrackForTheme(prev.themeId),
    }));
    setDirty(true);
    if (audioInputRef.current) audioInputRef.current.value = '';
    onNotify('Lagu kustom dihapus.');
  };

  const patch = <K extends keyof InvitationDraft>(key: K, value: InvitationDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async (nextStatus?: 'draft' | 'published') => {
    if (uploadingAudio) {
      onNotify('Tunggu hingga unggah file audio selesai sebelum menyimpan.', 'error');
      return;
    }
    if (uploadingGallery || uploadingSlot !== null) {
      onNotify('Tunggu hingga unggah foto selesai sebelum menyimpan.', 'error');
      return;
    }
    const payload: InvitationDraft = nextStatus ? { ...draft, status: nextStatus } : draft;
    const cleanSlug = slugify(payload.slug);
    if (cleanSlug.length < SCHEMA_LIMITS.SLUG_MIN) {
      onNotify('Alamat tautan (slug) minimal 3 karakter.', 'error');
      setTab('pengaturan');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateInvitationWithSlug(invitation, { ...payload, slug: cleanSlug });
      setDraft(toDraft(updated));
      setDirty(false);
      onSaved(updated);
      onNotify(
        nextStatus === 'published'
          ? 'Undangan berhasil dipublikasikan dan siap dibagikan.'
          : nextStatus === 'draft'
            ? 'Undangan dikembalikan ke status draf.'
            : 'Perubahan undangan berhasil disimpan.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addSession = () => {
    if (draft.sessions.length >= SCHEMA_LIMITS.SESSIONS_MAX) {
      onNotify(`Maksimal ${SCHEMA_LIMITS.SESSIONS_MAX} sesi acara.`, 'error');
      return;
    }
    patch('sessions', [
      ...draft.sessions,
      {
        title: 'Sesi Tambahan',
        dateLabel: 'Sabtu, 19 Juni 2027',
        timeLabel: '15.00 – 17.00 WIB',
        venue: 'Nama Lokasi',
        address: 'Alamat lengkap lokasi acara',
        mapUrl: '',
      },
    ]);
  };

  const updateSession = (idx: number, field: string, value: string) => {
    patch(
      'sessions',
      draft.sessions.map((s, i) => (i === idx ? { ...s, [field]: value } : s)),
    );
  };

  const removeSession = (idx: number) => {
    patch(
      'sessions',
      draft.sessions.filter((_, i) => i !== idx),
    );
  };

  const addGift = () => {
    if (draft.giftAccounts.length >= SCHEMA_LIMITS.GIFT_ACCOUNTS_MAX) {
      onNotify(`Maksimal ${SCHEMA_LIMITS.GIFT_ACCOUNTS_MAX} rekening.`, 'error');
      return;
    }
    patch('giftAccounts', [
      ...draft.giftAccounts,
      { bankName: 'BCA', accountNumber: '', accountHolder: '' },
    ]);
  };

  const updateGift = (idx: number, field: string, value: string) => {
    patch(
      'giftAccounts',
      draft.giftAccounts.map((g, i) => (i === idx ? { ...g, [field]: value } : g)),
    );
  };

  const removeGift = (idx: number) => {
    patch(
      'giftAccounts',
      draft.giftAccounts.filter((_, i) => i !== idx),
    );
  };

  const currentGallery: GalleryItem[] = draft.galleryImages ?? [];
  const currentSections: SectionConfig[] = resolveSectionsConfig(draft.sectionsConfig);

  const handleGalleryFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = SCHEMA_LIMITS.GALLERY_IMAGES_MAX - currentGallery.length;
    if (remaining <= 0) {
      onNotify(`Maksimal ${SCHEMA_LIMITS.GALLERY_IMAGES_MAX} foto dalam galeri.`, 'error');
      return;
    }
    const selected = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      onNotify(`Hanya ${remaining} foto pertama yang diunggah (batas maks. ${SCHEMA_LIMITS.GALLERY_IMAGES_MAX} foto).`);
    }

    setUploadingGallery(true);
    const added: GalleryItem[] = [];
    let failedCount = 0;

    try {
      for (let i = 0; i < selected.length; i++) {
        setGalleryUploadStatus(`Mengompres & mengunggah ${i + 1}/${selected.length}...`);
        try {
          const result = await uploadGalleryPhoto(invitation.id, selected[i]);
          added.push({
            url: result.url,
            caption: result.caption.slice(0, SCHEMA_LIMITS.GALLERY_CAPTION_MAX),
          });
        } catch (err) {
          failedCount += 1;
          onNotify(
            err instanceof Error ? err.message : `Gagal mengunggah "${selected[i].name}".`,
            'error',
          );
        }
      }

      if (added.length > 0) {
        setDraft((prev) => ({
          ...prev,
          galleryImages: [...(prev.galleryImages ?? []), ...added].slice(
            0,
            SCHEMA_LIMITS.GALLERY_IMAGES_MAX,
          ),
        }));
        setDirty(true);
        onNotify(
          `${added.length} foto berhasil diunggah ke galeri${failedCount > 0 ? ` (${failedCount} gagal)` : ''}. Klik Simpan untuk menerapkan.`,
        );
      }
    } finally {
      setUploadingGallery(false);
      setGalleryUploadStatus('');
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const addGalleryPreset = (url: string, label: string) => {
    if (currentGallery.length >= SCHEMA_LIMITS.GALLERY_IMAGES_MAX) {
      onNotify(`Maksimal ${SCHEMA_LIMITS.GALLERY_IMAGES_MAX} foto dalam galeri.`, 'error');
      return;
    }
    patch('galleryImages', [
      ...currentGallery,
      { url, caption: label.slice(0, SCHEMA_LIMITS.GALLERY_CAPTION_MAX) },
    ]);
  };

  const addGalleryUrl = () => {
    const clean = galleryUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/')) {
      onNotify('Gunakan tautan gambar yang valid (https://...)', 'error');
      return;
    }
    if (currentGallery.length >= SCHEMA_LIMITS.GALLERY_IMAGES_MAX) {
      onNotify(`Maksimal ${SCHEMA_LIMITS.GALLERY_IMAGES_MAX} foto dalam galeri.`, 'error');
      return;
    }
    patch('galleryImages', [...currentGallery, { url: clean.slice(0, SCHEMA_LIMITS.URL_MAX), caption: '' }]);
    setGalleryUrlInput('');
  };

  const updateGalleryCaption = (idx: number, caption: string) => {
    patch(
      'galleryImages',
      currentGallery.map((item, i) => (i === idx ? { ...item, caption } : item)),
    );
  };

  const moveGalleryItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= currentGallery.length) return;
    const next = [...currentGallery];
    [next[idx], next[target]] = [next[target], next[idx]];
    patch('galleryImages', next);
  };

  const removeGalleryItem = (idx: number) => {
    const target = currentGallery[idx];
    if (target && isCloudPhotoUrl(target.url)) {
      void deleteCloudPhoto(target.url);
    }
    patch(
      'galleryImages',
      currentGallery.filter((_, i) => i !== idx),
    );
  };

  const clearAllGalleryImages = () => {
    for (const item of currentGallery) {
      if (isCloudPhotoUrl(item.url)) {
        void deleteCloudPhoto(item.url);
      }
    }
    patch('galleryImages', []);
    onNotify('Semua foto galeri dihapus. Klik Simpan untuk menerapkan.');
  };

  const handleUploadSingleSlot = async (slot: 'cover' | 'secondary', file: File) => {
    setUploadingSlot(slot);
    try {
      const prevUrl = slot === 'cover' ? draft.coverImage : draft.secondaryImage;
      const result = await uploadGalleryPhoto(invitation.id, file);
      if (prevUrl && isCloudPhotoUrl(prevUrl) && prevUrl !== result.url) {
        void deleteCloudPhoto(prevUrl);
      }
      patch(slot === 'cover' ? 'coverImage' : 'secondaryImage', result.url);
      onNotify(
        `${slot === 'cover' ? 'Foto sampul' : 'Foto cerita'} berhasil diperbarui. Klik Simpan untuk menerapkan.`,
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengunggah foto ke cloud.',
        'error',
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleChangeSingleSlotUrl = (slot: 'cover' | 'secondary', nextUrl: string) => {
    const prevUrl = slot === 'cover' ? draft.coverImage : draft.secondaryImage;
    if (prevUrl && isCloudPhotoUrl(prevUrl) && prevUrl !== nextUrl) {
      void deleteCloudPhoto(prevUrl);
    }
    patch(slot === 'cover' ? 'coverImage' : 'secondaryImage', nextUrl);
  };

  const handleReplaceGalleryFile = async (idx: number, file: File) => {
    const target = currentGallery[idx];
    if (!target) return;
    setUploadingSlot(idx);
    try {
      const result = await uploadGalleryPhoto(invitation.id, file);
      if (target.url && isCloudPhotoUrl(target.url) && target.url !== result.url) {
        void deleteCloudPhoto(target.url);
      }
      patch(
        'galleryImages',
        currentGallery.map((item, i) => (i === idx ? { ...item, url: result.url } : item)),
      );
      onNotify(`Foto galeri ${String(idx + 1).padStart(2, '0')} berhasil diganti. Klik Simpan untuk menerapkan.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengganti foto galeri.',
        'error',
      );
    } finally {
      setUploadingSlot(null);
      setReplacingGalleryIdx(null);
      if (replaceGalleryInputRef.current) replaceGalleryInputRef.current.value = '';
    }
  };

  const toggleSectionEnabled = (key: SectionKey, enabled: boolean) => {
    const nextSections = currentSections.map((s) => (s.key === key ? { ...s, enabled } : s));
    setDraft((prev) => ({
      ...prev,
      sectionsConfig: nextSections,
      ...(key === 'rsvp' ? { allowRsvp: enabled } : {}),
      ...(key === 'guestbook' ? { allowGuestbook: enabled } : {}),
    }));
    setDirty(true);
  };

  const updateSectionLabel = (key: SectionKey, label: string) => {
    patch(
      'sectionsConfig',
      currentSections.map((s) => (s.key === key ? { ...s, label } : s)),
    );
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= currentSections.length) return;
    const next = [...currentSections];
    [next[idx], next[target]] = [next[target], next[idx]];
    patch('sectionsConfig', next);
  };

  const resetSectionsOrder = () => {
    setDraft((prev) => ({
      ...prev,
      sectionsConfig: DEFAULT_SECTIONS_CONFIG.map((s) => ({ ...s })),
      allowRsvp: true,
      allowGuestbook: true,
    }));
    setDirty(true);
    onNotify('Urutan dan nama halaman dikembalikan ke standar.');
  };

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'identitas', label: '01. Identitas' },
    { id: 'jadwal', label: '02. Jadwal' },
    { id: 'galeri', label: '03. Galeri & Halaman' },
    { id: 'tema', label: '04. Tema' },
    { id: 'cerita', label: '05. Cerita & Kado' },
    { id: 'pengaturan', label: '06. Pengaturan' },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="bg-white border-b border-[#E3DCD2] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 text-xs text-[#6B645C] min-w-0 max-w-full">
          <span className="font-medium text-[#1C1917] shrink-0">
            {draft.status === 'published' ? 'Terbit' : 'Draf'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate font-mono">/?u={draft.slug}</span>
          {dirty && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline text-amber-700 font-medium whitespace-nowrap">
                Ada perubahan belum disimpan
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenPublic(invitation.slug)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-[#44403C] border border-[#D9D0C3] bg-white hover:bg-[#F4F0E8] transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lihat Publik</span>
            <span className="sm:hidden">Publik</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 min-h-[38px] text-xs font-medium text-[#1C1917] border border-[#1C1917] bg-white hover:bg-[#F4F0E8] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(draft.status === 'published' ? 'draft' : 'published')}
            className="px-3.5 sm:px-4 min-h-[38px] text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {draft.status === 'published' ? 'Jadikan Draf' : 'Publikasikan'}
          </button>
        </div>
      </div>

      {/* Share Link Banner */}
      <div className="bg-white border-b border-[#E3DCD2] px-4 sm:px-6 py-2.5">
        <ShareLinkBar
          slug={invitation.slug}
          status={invitation.status}
          title={invitation.title}
          primaryNames={invitation.primaryNames}
          whatsappTemplate={invitation.whatsappTemplate}
          compact
          onOpenPublic={onOpenPublic}
          onPublish={() => void handleSave('published')}
          onNotify={onNotify}
        />
      </div>

      {/* Mobile Pane Switcher */}
      <div className="xl:hidden grid grid-cols-2 border-b border-[#E3DCD2] bg-[#F4F0E8] shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`min-h-[42px] text-xs font-medium border-b-2 transition-colors ${
            mobilePane === 'editor'
              ? 'border-[#1B3B2B] bg-white text-[#1C1917]'
              : 'border-transparent text-[#6B645C]'
          }`}
        >
          Editor Konten{dirty ? ' *' : ''}
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`min-h-[42px] text-xs font-medium border-b-2 transition-colors ${
            mobilePane === 'preview'
              ? 'border-[#1B3B2B] bg-white text-[#1C1917]'
              : 'border-transparent text-[#6B645C]'
          }`}
        >
          Pratinjau Langsung
        </button>
      </div>

      {/* 2-Column Split Workspace */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-0">
        {/* Left: Form Editor */}
        <div
          className={`xl:col-span-5 bg-white xl:border-r border-[#E3DCD2] flex-col min-h-0 ${
            mobilePane === 'editor' ? 'flex' : 'hidden xl:flex'
          }`}
        >
          <div className="flex items-center gap-1 px-3 sm:px-4 pt-2 sm:pt-3 border-b border-[#E3DCD2] overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 min-h-[40px] text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'border-[#1B3B2B] text-[#1C1917]'
                    : 'border-transparent text-[#6B645C] hover:text-[#1C1917]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {tab === 'identitas' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Jenis Acara
                  </label>
                  <select
                    value={draft.eventType}
                    onChange={(e) => patch('eventType', e.target.value as EventType)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                  >
                    {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((type) => (
                      <option key={type} value={type}>
                        {EVENT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Judul Undangan
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.TITLE_MAX}
                    value={draft.title}
                    onChange={(e) => patch('title', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Nama Utama / Mempelai / Acara
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.PRIMARY_NAMES_MAX}
                    value={draft.primaryNames}
                    onChange={(e) => patch('primaryNames', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Subjudul Pembuka
                  </label>
                  <textarea
                    rows={2}
                    maxLength={SCHEMA_LIMITS.SUBTITLE_MAX}
                    value={draft.subtitle}
                    onChange={(e) => patch('subtitle', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Keterangan Keluarga / Penyelenggara
                  </label>
                  <textarea
                    rows={2}
                    maxLength={SCHEMA_LIMITS.SECONDARY_NAMES_MAX}
                    value={draft.secondaryNames}
                    onChange={(e) => patch('secondaryNames', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917] resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                      Tanggal & Waktu Utama
                    </label>
                    <input
                      type="datetime-local"
                      value={draft.eventDateIso.slice(0, 16)}
                      onChange={(e) => patch('eventDateIso', e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                      Kota
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.CITY_MAX}
                      value={draft.city}
                      onChange={(e) => patch('city', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                    />
                  </div>
                </div>
              </>
            )}

            {tab === 'jadwal' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#6B645C]">
                    Atur hingga {SCHEMA_LIMITS.SESSIONS_MAX} sesi acara dan tautan peta.
                  </p>
                  <button
                    type="button"
                    onClick={addSession}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1B3B2B] border border-[#1B3B2B]/30 hover:bg-[#EEF2EF] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Sesi
                  </button>
                </div>

                {draft.sessions.map((session, idx) => (
                  <div key={idx} className="border-t border-[#E3DCD2] pt-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs tabular-nums text-[#6B645C]">
                        Sesi 0{idx + 1}
                      </span>
                      {draft.sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSession(idx)}
                          className="text-xs text-[#991B1B] hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Nama Sesi (mis. Akad Nikah)"
                      value={session.title}
                      onChange={(e) => updateSession(idx, 'title', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Sabtu, 19 Juni 2027"
                        value={session.dateLabel}
                        onChange={(e) => updateSession(idx, 'dateLabel', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                      />
                      <input
                        type="text"
                        placeholder="09.00 – 10.30 WIB"
                        value={session.timeLabel}
                        onChange={(e) => updateSession(idx, 'timeLabel', e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#D9D0C3] bg-[#FBF9F5]"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Nama Gedung / Pendopo"
                      value={session.venue}
                      onChange={(e) => updateSession(idx, 'venue', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                    />
                    <input
                      type="text"
                      placeholder="Alamat lengkap"
                      value={session.address}
                      onChange={(e) => updateSession(idx, 'address', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                    />
                    <input
                      type="url"
                      placeholder="https://maps.google.com/..."
                      value={session.mapUrl}
                      onChange={(e) => updateSession(idx, 'mapUrl', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                    />
                  </div>
                ))}
              </div>
            )}

            {tab === 'galeri' && (
              <div className="space-y-7">
                {/* Foto Sampul & Cerita */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">Foto Sampul & Cerita</p>
                    <p className="text-xs text-[#6B645C] mt-0.5">
                      Ganti foto bawaan template, pilih dari preset, atau hapus jika tidak ingin memakai gambar.
                    </p>
                  </div>
                  <SingleImageControl
                    label="Foto Sampul"
                    hint="Tampil di halaman sampul depan dan bagian pembuka."
                    value={draft.coverImage}
                    uploading={uploadingSlot === 'cover'}
                    onUploadFile={(file) => void handleUploadSingleSlot('cover', file)}
                    onChangeUrl={(url) => handleChangeSingleSlotUrl('cover', url)}
                    onRemove={() => {
                      handleChangeSingleSlotUrl('cover', '');
                      onNotify('Foto sampul dikosongkan. Klik Simpan untuk menerapkan.');
                    }}
                  />
                  <SingleImageControl
                    label="Foto Cerita Pendamping"
                    hint="Tampil di samping teks Cerita Singkat."
                    value={draft.secondaryImage}
                    uploading={uploadingSlot === 'secondary'}
                    onUploadFile={(file) => void handleUploadSingleSlot('secondary', file)}
                    onChangeUrl={(url) => handleChangeSingleSlotUrl('secondary', url)}
                    onRemove={() => {
                      handleChangeSingleSlotUrl('secondary', '');
                      onNotify('Foto cerita dikosongkan. Klik Simpan untuk menerapkan.');
                    }}
                  />
                </div>

                {/* Galeri Foto Section */}
                <div className="border-t border-[#E3DCD2] pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#1C1917]">Galeri Foto</p>
                      <p className="text-xs text-[#6B645C] mt-0.5">
                        Ganti foto template, tambah foto baru, atau kosongkan galeri jika tidak diperlukan.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {currentGallery.length > 0 && (
                        <button
                          type="button"
                          onClick={clearAllGalleryImages}
                          className="text-[11px] text-[#991B1B]/85 hover:underline whitespace-nowrap"
                        >
                          Kosongkan
                        </button>
                      )}
                      <span className="font-mono text-xs tabular-nums text-[#6B645C]">
                        {currentGallery.length}/{SCHEMA_LIMITS.GALLERY_IMAGES_MAX}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                        Judul Galeri
                      </label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.GALLERY_TITLE_MAX}
                        value={draft.galleryTitle ?? 'Galeri Momen'}
                        onChange={(e) => patch('galleryTitle', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                        Subjudul Atas
                      </label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.GALLERY_SUBTITLE_MAX}
                        value={draft.gallerySubtitle ?? 'Potret & Kenangan'}
                        onChange={(e) => patch('gallerySubtitle', e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                      />
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#44403C] mb-2">Gaya Tata Letak</p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'editorial', label: 'Editorial' },
                          { id: 'grid', label: 'Grid' },
                          { id: 'carousel', label: 'Slide' },
                        ] as { id: GalleryLayout; label: string }[]
                      ).map((opt) => {
                        const active = (draft.galleryLayout || 'editorial') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => patch('galleryLayout', opt.id)}
                            className={`min-h-[40px] px-3 py-2 text-xs font-medium border transition-colors ${
                              active
                                ? 'border-[#1B3B2B] bg-[#EEF2EF] text-[#1B3B2B]'
                                : 'border-[#D9D0C3] bg-white text-[#57534E] hover:bg-[#FBF9F5]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Upload & Add Controls */}
                  <div className="space-y-3 border-t border-[#EFEAE2] pt-4">
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handleGalleryFilesSelected(e.target.files)}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          uploadingGallery ||
                          currentGallery.length >= SCHEMA_LIMITS.GALLERY_IMAGES_MAX
                        }
                        onClick={() => galleryInputRef.current?.click()}
                        className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors disabled:opacity-55 whitespace-nowrap"
                      >
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span>{uploadingGallery ? galleryUploadStatus || 'Mengunggah...' : 'Unggah Foto'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowGalleryPresets((v) => !v)}
                        className="min-h-[44px] px-3.5 py-2 text-xs font-medium border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8] transition-colors whitespace-nowrap"
                      >
                        {showGalleryPresets ? 'Tutup Preset' : '+ Preset'}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#6B645C]">
                      Foto dikompres otomatis agar ringan saat dibuka tamu di ponsel.
                    </p>

                    {showGalleryPresets && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 border border-[#E3DCD2] bg-[#FBF9F5]">
                        {IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => addGalleryPreset(preset.url, preset.label)}
                            className="group text-left border border-[#E3DCD2] bg-white hover:border-[#1B3B2B] transition-colors overflow-hidden"
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              className="w-full h-16 object-cover"
                            />
                            <p className="px-2 py-1.5 text-[11px] text-[#44403C] truncate">
                              + {preset.label}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={galleryUrlInput}
                        onChange={(e) => setGalleryUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addGalleryUrl();
                          }
                        }}
                        placeholder="Atau tempel tautan foto (https://...)"
                        className="flex-1 min-w-0 min-h-[40px] px-3 py-2 text-xs font-mono border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                      />
                      <button
                        type="button"
                        onClick={addGalleryUrl}
                        className="min-h-[40px] px-3.5 text-xs font-medium border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8] shrink-0 whitespace-nowrap"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>

                  {/* Hidden input for replacing an individual gallery photo */}
                  <input
                    ref={replaceGalleryInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && replacingGalleryIdx !== null) {
                        void handleReplaceGalleryFile(replacingGalleryIdx, file);
                      }
                    }}
                    className="hidden"
                  />

                  {/* Gallery Photo List */}
                  {currentGallery.length === 0 ? (
                    <p className="text-xs text-[#6B645C] py-5 text-center border border-dashed border-[#D9D0C3] bg-[#FBF9F5]">
                      Tanpa foto galeri. Bagian galeri akan disembunyikan otomatis sampai Anda menambahkan foto.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EFEAE2] border-t border-b border-[#E3DCD2]">
                      {currentGallery.map((item, idx) => (
                        <div key={`${item.url}-${idx}`} className="py-3 flex items-start gap-3">
                          <GalleryThumb src={item.url} alt={item.caption || `Foto ${idx + 1}`} />
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] tabular-nums text-[#6B645C]">
                                {String(idx + 1).padStart(2, '0')}
                                {isCloudPhotoUrl(item.url) ? ' · Cloud' : ''}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={uploadingSlot === idx}
                                  onClick={() => {
                                    setReplacingGalleryIdx(idx);
                                    replaceGalleryInputRef.current?.click();
                                  }}
                                  className="min-h-[34px] inline-flex items-center gap-1 px-2 text-[11px] font-medium border border-[#D9D0C3] bg-white text-[#1B3B2B] hover:bg-[#EEF2EF] disabled:opacity-45 whitespace-nowrap"
                                >
                                  <Upload className="w-3 h-3 shrink-0" />
                                  {uploadingSlot === idx ? '...' : 'Ganti'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveGalleryItem(idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="Geser foto ke atas"
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveGalleryItem(idx, 1)}
                                  disabled={idx === currentGallery.length - 1}
                                  aria-label="Geser foto ke bawah"
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeGalleryItem(idx)}
                                  aria-label="Hapus foto"
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#E3DCD2] bg-white text-[#991B1B]/85 hover:bg-red-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.GALLERY_CAPTION_MAX}
                              value={item.caption}
                              onChange={(e) => updateGalleryCaption(idx, e.target.value)}
                              placeholder="Keterangan singkat foto (opsional)"
                              className="w-full min-h-[36px] px-2.5 py-1.5 text-xs border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Susunan Halaman / Sections Builder */}
                <div className="border-t border-[#E3DCD2] pt-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#1C1917]">Susunan Halaman</p>
                      <p className="text-xs text-[#6B645C] mt-0.5">
                        Aktifkan, ubah judul, dan atur urutan bagian di dalam undangan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetSectionsOrder}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 text-[11px] font-medium border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] shrink-0 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Atur Ulang
                    </button>
                  </div>

                  <div className="divide-y divide-[#EFEAE2] border-t border-b border-[#E3DCD2]">
                    {currentSections.map((section, idx) => (
                      <div key={section.key} className="py-3 flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={section.enabled}
                          onChange={(e) => toggleSectionEnabled(section.key, e.target.checked)}
                          aria-label={`Tampilkan bagian ${section.label}`}
                          className="w-4 h-4 accent-[#1B3B2B] shrink-0 cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            maxLength={SCHEMA_LIMITS.SECTION_LABEL_MAX}
                            value={section.label}
                            onChange={(e) => updateSectionLabel(section.key, e.target.value)}
                            disabled={!section.enabled}
                            className={`w-full min-h-[38px] px-2.5 py-1.5 text-xs sm:text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917] ${
                              section.enabled ? 'text-[#1C1917]' : 'text-[#6B645C]/65 opacity-70'
                            }`}
                          />
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Pindahkan ${section.label} ke atas`}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === currentSections.length - 1}
                            aria-label={`Pindahkan ${section.label} ke bawah`}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#44403C] hover:bg-[#F4F0E8] disabled:opacity-35"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'tema' && (
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-medium text-[#44403C] mb-3">Pilihan Tema Editorial</p>
                  <div className="space-y-3">
                    {THEME_CATALOG.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          patch('themeId', theme.id as ThemeId);
                          if (draft.musicTrack !== 'custom') {
                            patch('musicTrack', defaultTrackForTheme(theme.id as ThemeId));
                          }
                        }}
                        className={`w-full text-left flex items-center gap-4 p-3 border transition-colors ${
                          draft.themeId === theme.id
                            ? 'border-[#1B3B2B] bg-[#EEF2EF]/60'
                            : 'border-[#E3DCD2] bg-[#FBF9F5] hover:bg-[#F1EDE6]'
                        }`}
                      >
                        <img
                          src={theme.previewImage}
                          alt={theme.name}
                          className="w-20 h-14 object-cover shrink-0 border border-[#E3DCD2]"
                        />
                        <div className="min-w-0">
                          <p className="font-serif text-xl leading-tight text-[#1C1917]">
                            {theme.name}
                          </p>
                          <p className="text-xs text-[#6B645C] mt-0.5">{theme.categoryLabel}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#44403C] mb-3">Warna Aksen</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(ACCENT_TOKENS) as AccentColor[]).map((key) => {
                      const token = ACCENT_TOKENS[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => patch('accentColor', key)}
                          className={`p-3 border text-left transition-colors ${
                            draft.accentColor === key
                              ? 'border-[#1C1917] bg-[#F5F2EC]'
                              : 'border-[#E3DCD2] bg-white hover:bg-[#FBF9F5]'
                          }`}
                        >
                          <span
                            className="block w-full h-5 mb-2"
                            style={{ backgroundColor: token.hex }}
                          />
                          <span className="text-xs font-medium text-[#1C1917] block truncate">
                            {token.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <SingleImageControl
                    label="Foto Sampul"
                    hint="Ganti dari perangkat, preset, URL, atau kosongkan."
                    value={draft.coverImage}
                    uploading={uploadingSlot === 'cover'}
                    onUploadFile={(file) => void handleUploadSingleSlot('cover', file)}
                    onChangeUrl={(url) => handleChangeSingleSlotUrl('cover', url)}
                    onRemove={() => {
                      handleChangeSingleSlotUrl('cover', '');
                      onNotify('Foto sampul dikosongkan. Klik Simpan untuk menerapkan.');
                    }}
                  />
                  <SingleImageControl
                    label="Foto Cerita Pendamping"
                    hint="Tampil di samping bagian Cerita Singkat."
                    value={draft.secondaryImage}
                    uploading={uploadingSlot === 'secondary'}
                    onUploadFile={(file) => void handleUploadSingleSlot('secondary', file)}
                    onChangeUrl={(url) => handleChangeSingleSlotUrl('secondary', url)}
                    onRemove={() => {
                      handleChangeSingleSlotUrl('secondary', '');
                      onNotify('Foto cerita dikosongkan. Klik Simpan untuk menerapkan.');
                    }}
                  />
                </div>

                {/* Musik Latar */}
                <div className="border-t border-[#E3DCD2] pt-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#44403C]">Musik Latar</p>
                      <p className="text-xs text-[#6B645C] mt-0.5">
                        Diputar otomatis saat tamu membuka undangan.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.musicEnabled ?? true}
                      onChange={(e) => patch('musicEnabled', e.target.checked)}
                      className="w-4 h-4 accent-[#1B3B2B]"
                    />
                  </div>

                  {(draft.musicEnabled ?? true) && (
                    <div className="space-y-2.5">
                      {BUILTIN_TRACKS.map((track) => {
                        const selected = (draft.musicTrack || defaultTrackForTheme(draft.themeId)) === track.id;
                        const playing = previewingTrack === track.id;
                        return (
                          <div
                            key={track.id}
                            className={`flex items-center justify-between gap-3 p-3 border transition-colors ${
                              selected
                                ? 'border-[#1B3B2B] bg-[#EEF2EF]/60'
                                : 'border-[#E3DCD2] bg-[#FBF9F5]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => patch('musicTrack', track.id)}
                              className="text-left flex-1 min-w-0"
                            >
                              <p className="text-sm font-medium text-[#1C1917] truncate">
                                {track.title}
                              </p>
                              <p className="text-xs text-[#6B645C] truncate">{track.subtitle}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleTrackPreview(track.id)}
                              aria-label={playing ? `Hentikan ${track.title}` : `Dengarkan ${track.title}`}
                              className="p-2 border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8] shrink-0"
                            >
                              {playing ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}

                      <div
                        className={`p-3.5 border space-y-3 transition-colors ${
                          draft.musicTrack === 'custom'
                            ? 'border-[#1B3B2B] bg-[#EEF2EF]/60'
                            : 'border-[#E3DCD2] bg-[#FBF9F5]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => patch('musicTrack', 'custom')}
                          className="text-left w-full"
                        >
                          <p className="text-sm font-medium text-[#1C1917]">
                            Unggah Lagu Sendiri
                          </p>
                          <p className="text-xs text-[#6B645C] mt-0.5">
                            Pilih file MP3, M4A, WAV, OGG, atau AAC (maks. 6 MB).
                          </p>
                        </button>

                        {draft.musicTrack === 'custom' && (
                          <div className="space-y-3 pt-1">
                            <input
                              ref={audioInputRef}
                              type="file"
                              accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                void handleAudioFileSelected(file);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />

                            {/* Current uploaded or local preview card */}
                            {(draft.musicUrl?.trim() || localAudioUrl) && (
                              <div className="p-3 border border-[#D9D0C3] bg-white space-y-2.5">
                                <div className="flex items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 flex items-center justify-center bg-[#F4F0E8] border border-[#E3DCD2] text-[#1B3B2B] shrink-0">
                                      <Music className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium text-[#1C1917] truncate">
                                        {localAudioMeta?.name ||
                                          formatTrackDisplayName(draft.musicFileName) ||
                                          'Lagu Kustom'}
                                      </p>
                                      <p className="text-[11px] text-[#6B645C] truncate">
                                        {uploadingAudio
                                          ? `Mengunggah ${uploadProgress}%...`
                                          : localAudioMeta
                                            ? `Pratinjau lokal (${formatFileSize(localAudioMeta.size)}) · belum tersimpan ke cloud`
                                            : isUploadedAudioUrl(draft.musicUrl)
                                              ? 'Tersimpan di cloud'
                                              : 'Tautan audio eksternal'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => toggleTrackPreview('custom')}
                                      aria-label={
                                        previewingTrack === 'custom'
                                          ? 'Hentikan lagu pilihan'
                                          : 'Putar lagu pilihan'
                                      }
                                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8]"
                                    >
                                      {previewingTrack === 'custom' ? (
                                        <Pause className="w-3.5 h-3.5" />
                                      ) : (
                                        <Play className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleRemoveCustomAudio}
                                      disabled={uploadingAudio}
                                      aria-label="Hapus lagu kustom"
                                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center border border-[#E3DCD2] bg-white text-[#991B1B]/85 hover:bg-red-50 disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {uploadingAudio && (
                                  <div className="w-full h-1.5 bg-[#EAE3D8] overflow-hidden">
                                    <div
                                      className="h-full bg-[#1B3B2B] transition-all duration-150"
                                      style={{ width: `${uploadProgress}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Upload dropzone button */}
                            <div
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDragActive(true);
                              }}
                              onDragLeave={() => setDragActive(false)}
                              onDrop={(e) => {
                                e.preventDefault();
                                setDragActive(false);
                                const file = e.dataTransfer.files?.[0];
                                void handleAudioFileSelected(file);
                              }}
                              className={`border border-dashed p-3.5 text-center transition-colors ${
                                dragActive
                                  ? 'border-[#1B3B2B] bg-[#EEF2EF]'
                                  : 'border-[#C9BFAF] bg-white'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={uploadingAudio}
                                onClick={() => audioInputRef.current?.click()}
                                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors disabled:opacity-60"
                              >
                                <Upload className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {uploadingAudio
                                    ? `Mengunggah ${uploadProgress}%...`
                                    : draft.musicUrl?.trim()
                                      ? 'Ganti File Audio'
                                      : 'Pilih & Unggah File Audio'}
                                </span>
                              </button>
                              <p className="text-[11px] text-[#6B645C] mt-2">
                                Atau seret file audio ke area ini (maksimal 6 MB)
                              </p>
                            </div>

                            {uploadError && (
                              <p className="text-xs text-[#991B1B] leading-relaxed bg-red-50 border border-red-200 px-3 py-2">
                                {uploadError}
                              </p>
                            )}

                            {/* Secondary URL fallback */}
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => setShowUrlInput((v) => !v)}
                                className="text-[11px] text-[#57534E] underline underline-offset-4 hover:text-[#1C1917]"
                              >
                                {showUrlInput
                                  ? 'Sembunyikan input tautan MP3'
                                  : 'Atau tempel tautan audio langsung (MP3)'}
                              </button>
                              {showUrlInput && (
                                <div className="flex items-center gap-2 mt-2">
                                  <input
                                    type="url"
                                    maxLength={SCHEMA_LIMITS.URL_MAX}
                                    value={draft.musicUrl || ''}
                                    onChange={(e) => {
                                      revokeLocalAudio();
                                      setUploadError(null);
                                      setDraft((prev) => ({
                                        ...prev,
                                        musicUrl: e.target.value,
                                        musicFileName: '',
                                      }));
                                      setDirty(true);
                                    }}
                                    placeholder="https://contoh.com/lagu.mp3"
                                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono border border-[#D9D0C3] bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => toggleTrackPreview('custom')}
                                    aria-label={
                                      previewingTrack === 'custom'
                                        ? 'Hentikan audio kustom'
                                        : 'Dengarkan audio kustom'
                                    }
                                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F4F0E8] shrink-0"
                                  >
                                    {previewingTrack === 'custom' ? (
                                      <Pause className="w-3.5 h-3.5" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'cerita' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Kutipan Pembuka
                  </label>
                  <textarea
                    rows={3}
                    maxLength={SCHEMA_LIMITS.QUOTE_MAX}
                    value={draft.quote}
                    onChange={(e) => patch('quote', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Sumber Kutipan
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.QUOTE_SOURCE_MAX}
                    value={draft.quoteSource}
                    onChange={(e) => patch('quoteSource', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Cerita Singkat
                  </label>
                  <textarea
                    rows={4}
                    maxLength={SCHEMA_LIMITS.STORY_MAX}
                    value={draft.story}
                    onChange={(e) => patch('story', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] resize-none"
                  />
                </div>

                <div className="border-t border-[#E3DCD2] pt-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-[#44403C]">Amplop Digital</p>
                    <button
                      type="button"
                      onClick={addGift}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1B3B2B] border border-[#1B3B2B]/30 hover:bg-[#EEF2EF] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Rekening
                    </button>
                  </div>

                  {draft.giftAccounts.length === 0 && (
                    <p className="text-xs text-[#6B645C]">
                      Opsional. Tambahkan rekening jika ingin menampilkan bagian Tanda Kasih.
                    </p>
                  )}

                  {draft.giftAccounts.map((acc, idx) => (
                    <div key={idx} className="space-y-2 border-t border-[#EFEAE2] pt-4">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-[#6B645C] font-mono">0{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeGift(idx)}
                          className="text-xs text-[#991B1B] hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Nama Bank / E-Wallet"
                        value={acc.bankName}
                        onChange={(e) => updateGift(idx, 'bankName', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                      />
                      <input
                        type="text"
                        placeholder="Nomor Rekening"
                        value={acc.accountNumber}
                        onChange={(e) => updateGift(idx, 'accountNumber', e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#D9D0C3] bg-[#FBF9F5]"
                      />
                      <input
                        type="text"
                        placeholder="Atas Nama Pemilik Rekening"
                        value={acc.accountHolder}
                        onChange={(e) => updateGift(idx, 'accountHolder', e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'pengaturan' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Alamat Tautan Unik (Slug)
                  </label>
                  <div className="flex items-center border border-[#D9D0C3] bg-[#FBF9F5]">
                    <span className="px-3 py-2 text-xs font-mono text-[#6B645C] border-r border-[#D9D0C3]">
                      /?u=
                    </span>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.SLUG_MAX}
                      value={draft.slug}
                      onChange={(e) => patch('slug', slugify(e.target.value))}
                      className="flex-1 px-3 py-2 text-sm font-mono bg-transparent focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#6B645C]">
                    Hanya huruf kecil, angka, dan tanda hubung. Disimpan unik di cloud.
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#44403C] mb-1.5">Tautan Siap Dibagikan</p>
                  <ShareLinkBar
                    slug={invitation.slug}
                    status={invitation.status}
                    title={invitation.title}
                    primaryNames={invitation.primaryNames}
                    whatsappTemplate={invitation.whatsappTemplate}
                    compact
                    onOpenPublic={onOpenPublic}
                    onPublish={() => void handleSave('published')}
                    onNotify={onNotify}
                  />
                </div>

                <div className="border-t border-[#E3DCD2] pt-5 space-y-3">
                  <label className="flex items-center justify-between gap-4 cursor-pointer">
                    <span className="text-sm text-[#1C1917]">Aktifkan Formulir RSVP</span>
                    <input
                      type="checkbox"
                      checked={draft.allowRsvp}
                      onChange={(e) => toggleSectionEnabled('rsvp', e.target.checked)}
                      className="w-4 h-4 accent-[#1B3B2B]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-4 cursor-pointer">
                    <span className="text-sm text-[#1C1917]">Tampilkan Buku Tamu Publik</span>
                    <input
                      type="checkbox"
                      checked={draft.allowGuestbook}
                      onChange={(e) => toggleSectionEnabled('guestbook', e.target.checked)}
                      className="w-4 h-4 accent-[#1B3B2B]"
                    />
                  </label>
                </div>

                <div className="border-t border-[#E3DCD2] pt-5">
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Draf Pesan WhatsApp
                  </label>
                  <textarea
                    rows={6}
                    maxLength={SCHEMA_LIMITS.WHATSAPP_TEMPLATE_MAX}
                    value={draft.whatsappTemplate}
                    onChange={(e) => patch('whatsappTemplate', e.target.value)}
                    className="w-full px-3 py-2 text-xs leading-relaxed border border-[#D9D0C3] bg-[#FBF9F5] resize-none"
                  />
                  <p className="mt-1.5 text-xs text-[#6B645C]">
                    Gunakan variabel <code className="font-mono">{'{nama}'}</code>,{' '}
                    <code className="font-mono">{'{judul}'}</code>,{' '}
                    <code className="font-mono">{'{acara}'}</code>, dan{' '}
                    <code className="font-mono">{'{tautan}'}</code>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Preview Pane */}
        <div
          className={`xl:col-span-7 bg-[#EDE8DF] flex-col xl:min-h-[600px] ${
            mobilePane === 'preview' ? 'flex' : 'hidden xl:flex'
          }`}
        >
          <div className="px-4 sm:px-6 py-2.5 border-b border-[#DDD5C9] flex items-center justify-between bg-[#F4F0E8]">
            <span className="text-xs text-[#6B645C]">Pratinjau Langsung</span>
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#E6DFD3]">
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium transition-colors whitespace-nowrap ${
                  previewDevice === 'mobile' ? 'bg-white text-[#1C1917]' : 'text-[#6B645C]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Ponsel
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium transition-colors whitespace-nowrap ${
                  previewDevice === 'desktop' ? 'bg-white text-[#1C1917]' : 'text-[#6B645C]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-6 flex justify-center items-start">
            <div
              className={`border border-[#D9D0C3] bg-[#FBF9F5] shadow-sm overflow-hidden transition-all duration-200 ${
                previewDevice === 'mobile' ? 'w-full max-w-[390px]' : 'w-full max-w-[900px]'
              }`}
            >
              <InvitationPreview
                invitation={draft}
                guestName="Budi Santoso"
                rsvps={rsvps.filter((r) => r.approved)}
                mode="preview"
                compact={previewDevice === 'mobile'}
                startOpened
                onNotify={onNotify}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
