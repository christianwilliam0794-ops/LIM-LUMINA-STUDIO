import { useEffect, useState } from 'react';
import { type User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  PenLine,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { buildDefaultDraft, EVENT_TYPE_LABELS, THEME_CATALOG } from '../data/presets';
import {
  createInvitationWithSlug,
  deleteInvitation,
  listUserInvitations,
  subscribeGuests,
  subscribeRsvps,
} from '../lib/firestore';
import {
  type EventType,
  type Guest,
  type Invitation,
  type RsvpEntry,
  slugify,
  type ThemeId,
} from '../types';
import { GuestbookManager } from './GuestbookManager';
import { GuestManager } from './GuestManager';
import { InvitationEditor } from './InvitationEditor';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareLinkBar } from './ShareLinkBar';
import { isCloudPhotoUrl, resolvePhotoUrl } from '../lib/photoStorage';

function DashboardCoverThumb({ src, alt }: { src: string; alt: string }) {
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

  if (!src?.trim() || failed) {
    return (
      <div className="w-20 h-24 sm:w-24 sm:h-28 border border-dashed border-[#D9D0C3] bg-[#FBF9F5] shrink-0 flex items-center justify-center text-[11px] text-[#6B645C] text-center px-2">
        Tanpa foto
      </div>
    );
  }
  if (!resolved) {
    return <div className="w-20 h-24 sm:w-24 sm:h-28 border border-[#E3DCD2] bg-[#EAE3D8]/60 shrink-0" />;
  }
  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-20 h-24 sm:w-24 sm:h-28 object-cover border border-[#E3DCD2] shrink-0"
    />
  );
}

interface Props {
  user: FirebaseUser;
  initialEventType?: EventType;
  initialThemeId?: ThemeId;
  onGoHome: () => void;
  onSignOut: () => void;
  onOpenPublic: (slug: string) => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

type StudioSection = 'overview' | 'editor' | 'guests' | 'guestbook';

export function Dashboard({
  user,
  initialEventType,
  initialThemeId,
  onGoHome,
  onSignOut,
  onOpenPublic,
  onNotify,
}: Props) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [section, setSection] = useState<StudioSection>('overview');
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rsvps, setRsvps] = useState<RsvpEntry[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newEventType, setNewEventType] = useState<EventType>(initialEventType || 'wedding');
  const [newThemeId, setNewThemeId] = useState<ThemeId>(initialThemeId || 'monograph');
  const [newPrimaryNames, setNewPrimaryNames] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [creating, setCreating] = useState(false);

  const selected = invitations.find((i) => i.id === selectedId) || null;

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await listUserInvitations(user.uid);
      const sorted = list.sort((a, b) => {
        const tA = (a.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
        const tB = (b.updatedAt as { toMillis?: () => number } | null)?.toMillis?.() ?? 0;
        return tB - tA;
      });
      setInvitations(sorted);
      if (sorted.length > 0 && !selectedId) {
        setSelectedId(sorted[0].id);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat daftar undangan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, [user.uid]);

  useEffect(() => {
    if (!selected?.id) {
      setGuests([]);
      setRsvps([]);
      return;
    }
    const unsubGuests = subscribeGuests(selected.id, setGuests);
    const unsubRsvps = subscribeRsvps(selected.id, false, setRsvps);
    return () => {
      unsubGuests();
      unsubRsvps();
    };
  }, [selected?.id]);

  const handleOpenCreate = (eventType: EventType = initialEventType || 'wedding') => {
    setNewEventType(eventType);
    if (initialThemeId && eventType === (initialEventType || 'wedding')) {
      setNewThemeId(initialThemeId);
    } else {
      setNewThemeId(
        eventType === 'wedding' ? 'monograph' : eventType === 'birthday' ? 'gallery' : 'botanical',
      );
    }
    setNewPrimaryNames('');
    setNewSlug('');
    setShowCreate(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const base = buildDefaultDraft(newEventType, newThemeId);
    const cleanNames = newPrimaryNames.trim() || base.primaryNames;
    const cleanSlug = slugify(newSlug || cleanNames);
    if (cleanSlug.length < 3) {
      onNotify('Alamat tautan minimal 3 karakter.', 'error');
      return;
    }
    setCreating(true);
    try {
      const created = await createInvitationWithSlug(user.uid, {
        ...base,
        primaryNames: cleanNames,
        slug: cleanSlug,
      });
      setInvitations((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setSection('editor');
      setShowCreate(false);
      onNotify('Undangan baru berhasil dibuat.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat undangan.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteInvitation = async (inv: Invitation) => {
    try {
      await deleteInvitation(inv);
      setInvitations((prev) => prev.filter((item) => item.id !== inv.id));
      if (selectedId === inv.id) {
        const remaining = invitations.filter((item) => item.id !== inv.id);
        setSelectedId(remaining[0]?.id || null);
        setSection('overview');
      }
      onNotify(`Undangan "${inv.primaryNames}" telah dihapus.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus undangan.', 'error');
    }
  };

  const publishedCount = invitations.filter((i) => i.status === 'published').length;
  const confirmedGuestsCount = rsvps
    .filter((r) => r.attendance === 'hadir')
    .reduce((sum, r) => sum + r.guestCount, 0);

  return (
    <div className="min-h-dvh bg-[#FBF9F5] text-[#1C1917] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Sidebar (collapsible drawer on mobile/tablet) */}
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#E3DCD2] flex flex-col justify-between">
        <div>
          <div className="h-16 px-4 border-b border-[#E3DCD2] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2 font-serif text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap min-w-0"
            >
              <img
                src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
                alt="Logo Lim Lumina Studio"
                className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
              />
              <span className="truncate">Lim Lumina Studio</span>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onGoHome}
                title="Kembali ke beranda"
                className="hidden lg:inline-flex items-center justify-center p-1.5 text-[#6B645C] hover:text-[#1C1917] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={mobileNavOpen ? 'Tutup navigasi studio' : 'Buka navigasi studio'}
                onClick={() => setMobileNavOpen((v) => !v)}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F5F2EC]"
              >
                {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block p-4 space-y-1`}>
            <button
              type="button"
              onClick={() => {
                setSection('overview');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 min-h-[40px] text-sm transition-colors whitespace-nowrap ${
                section === 'overview'
                  ? 'bg-[#EEF2EF] text-[#1B3B2B] font-medium'
                  : 'text-[#57534E] hover:bg-[#F5F2EC] hover:text-[#1C1917]'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              Semua Undangan
            </button>

            <div className="pt-4 pb-1 px-3 text-xs text-[#8A8278]">Acara Aktif</div>
            {invitations.length > 0 && (
              <select
                value={selected?.id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 min-h-[40px] text-xs font-medium border border-[#D9D0C3] bg-[#FBF9F5] text-[#1C1917] mb-2 focus:outline-none focus:border-[#1B3B2B]"
              >
                {invitations.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.primaryNames}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                setSection('editor');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 min-h-[40px] text-sm transition-colors disabled:opacity-40 whitespace-nowrap ${
                section === 'editor'
                  ? 'bg-[#EEF2EF] text-[#1B3B2B] font-medium'
                  : 'text-[#57534E] hover:bg-[#F5F2EC] hover:text-[#1C1917]'
              }`}
            >
              <PenLine className="w-4 h-4 shrink-0" />
              Editor Visual
            </button>

            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                setSection('guests');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 min-h-[40px] text-sm transition-colors disabled:opacity-40 whitespace-nowrap ${
                section === 'guests'
                  ? 'bg-[#EEF2EF] text-[#1B3B2B] font-medium'
                  : 'text-[#57534E] hover:bg-[#F5F2EC] hover:text-[#1C1917]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              Tamu & RSVP
            </button>

            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                setSection('guestbook');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 min-h-[40px] text-sm transition-colors disabled:opacity-40 whitespace-nowrap ${
                section === 'guestbook'
                  ? 'bg-[#EEF2EF] text-[#1B3B2B] font-medium'
                  : 'text-[#57534E] hover:bg-[#F5F2EC] hover:text-[#1C1917]'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              Buku Tamu
            </button>

            <div className="pt-4">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={onGoHome}
              className="lg:hidden w-full flex items-center gap-2.5 px-3 min-h-[40px] text-xs text-[#6B645C] hover:bg-[#F5F2EC] transition-colors mt-2"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              Kembali ke Beranda
            </button>
          </div>
        </div>

        <div
          className={`${mobileNavOpen ? 'flex' : 'hidden'} lg:flex p-4 border-t border-[#E3DCD2] items-center justify-between gap-3`}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#1C1917] truncate">
              {user.displayName || 'Pemilik Akun'}
            </p>
            <p className="text-xs text-[#6B645C] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Keluar"
            className="p-2 text-[#6B645C] hover:text-[#1C1917] hover:bg-[#F5F2EC] transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="h-14 sm:h-16 bg-white border-b border-[#E3DCD2] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#6B645C] truncate min-w-0">
            <span className="hidden sm:inline">Studio</span>
            <span className="hidden sm:inline mx-2">/</span>
            <span className="text-[#1C1917] font-medium">
              {section === 'overview'
                ? 'Semua Undangan'
                : `${selected?.primaryNames || 'Undangan'} · ${
                    section === 'editor'
                      ? 'Editor Visual'
                      : section === 'guests'
                        ? 'Tamu & RSVP'
                        : 'Buku Tamu'
                  }`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreate()}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 min-h-[38px] text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Buat<span className="hidden sm:inline"> Undangan</span></span>
          </button>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto">
          {section === 'overview' && (
            <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-8">
              <div>
                <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">Ruang Kerja Undangan</h1>
                <p className="text-sm text-[#6B645C] mt-1">
                  Kelola proyek undangan klien maupun acara pribadi dalam satu dasbor terhubung cloud.
                </p>
              </div>

              {/* KPI Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E3DCD2] bg-white divide-x divide-y lg:divide-y-0 divide-[#E3DCD2]">
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-[#6B645C] mb-1">Total Undangan</p>
                  <p className="font-mono text-2xl tabular-nums text-[#1C1917]">
                    {invitations.length}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-[#6B645C] mb-1">Status Terbit</p>
                  <p className="font-mono text-2xl tabular-nums text-[#166534]">
                    {publishedCount}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-[#6B645C] mb-1">Tamu Acara Aktif</p>
                  <p className="font-mono text-2xl tabular-nums text-[#1C1917]">{guests.length}</p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-[#6B645C] mb-1">Hadir (Acara Aktif)</p>
                  <p className="font-mono text-2xl tabular-nums text-[#1B3B2B]">
                    {confirmedGuestsCount}
                  </p>
                </div>
              </div>

              {/* List */}
              {loading ? (
                <div className="space-y-3">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-24 bg-[#EFEAE2] animate-pulse border border-[#E3DCD2]" />
                  ))}
                </div>
              ) : invitations.length === 0 ? (
                <div className="border border-[#E3DCD2] bg-white py-16 px-6 text-center">
                  <h2 className="font-serif text-3xl text-[#1C1917] mb-2">
                    Belum ada undangan dibuat
                  </h2>
                  <p className="text-sm text-[#6B645C] max-w-md mx-auto mb-6">
                    Mulai dari memilih jenis acara pernikahan, ulang tahun, atau acara umum dengan tema editorial pilihan Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenCreate('wedding')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Buat Undangan Pertama
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {invitations.map((inv) => {
                    const isActive = inv.id === selected?.id;
                    return (
                      <article
                        key={inv.id}
                        className={`bg-white border ${
                          isActive ? 'border-[#1B3B2B]' : 'border-[#E3DCD2]'
                        } flex flex-col justify-between`}
                      >
                        <div className="p-4 sm:p-5 space-y-4">
                          <div className="flex gap-4 sm:gap-5">
                            <DashboardCoverThumb src={inv.coverImage} alt={inv.primaryNames} />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-[#6B645C] mb-1">
                                {EVENT_TYPE_LABELS[inv.eventType]} ·{' '}
                                <span
                                  className={
                                    inv.status === 'published'
                                      ? 'text-[#166534] font-medium'
                                      : 'text-[#92400E] font-medium'
                                  }
                                >
                                  {inv.status === 'published' ? 'Terbit' : 'Draf'}
                                </span>
                              </p>
                              <h3 className="font-serif text-xl sm:text-2xl text-[#1C1917] leading-tight truncate">
                                {inv.primaryNames}
                              </h3>
                              <p className="text-xs text-[#57534E] mt-1 truncate">{inv.title}</p>
                              <p className="text-xs font-mono text-[#6B645C] mt-2 truncate">
                                /?u={inv.slug}
                              </p>
                            </div>
                          </div>

                          <ShareLinkBar
                            slug={inv.slug}
                            status={inv.status}
                            title={inv.title}
                            primaryNames={inv.primaryNames}
                            whatsappTemplate={inv.whatsappTemplate}
                            compact
                            onOpenPublic={onOpenPublic}
                            onNotify={onNotify}
                          />
                        </div>

                        <div className="px-4 sm:px-6 py-3 border-t border-[#E3DCD2] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-4 text-xs font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(inv.id);
                                setSection('editor');
                              }}
                              className="text-[#1B3B2B] hover:underline whitespace-nowrap"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(inv.id);
                                setSection('guests');
                              }}
                              className="text-[#44403C] hover:text-[#1C1917] hover:underline whitespace-nowrap"
                            >
                              Tamu & RSVP
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPublic(inv.slug)}
                              className="inline-flex items-center gap-1 text-[#44403C] hover:text-[#1C1917] hover:underline whitespace-nowrap"
                            >
                              Buka <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteInvitation(inv)}
                            aria-label={`Hapus ${inv.primaryNames}`}
                            className="p-1.5 text-[#991B1B]/75 hover:text-[#991B1B] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {section === 'editor' && selected && (
            <InvitationEditor
              invitation={selected}
              rsvps={rsvps}
              onSaved={(updated) => {
                setInvitations((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
              }}
              onNotify={onNotify}
              onOpenPublic={onOpenPublic}
            />
          )}

          {section === 'guests' && selected && (
            <GuestManager
              invitation={selected}
              guests={guests}
              rsvps={rsvps}
              onNotify={onNotify}
            />
          )}

          {section === 'guestbook' && selected && (
            <GuestbookManager
              invitation={selected}
              rsvps={rsvps}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>

      {/* Create Invitation Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white border border-[#E3DCD2] p-5 sm:p-8">
            <div className="flex items-start justify-between mb-5 sm:mb-6">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">Buat Undangan Baru</h2>
                <p className="text-xs text-[#6B645C] mt-1">
                  Pilih jenis acara dan tema dasar. Seluruh isi dapat disunting kapan saja.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 text-[#6B645C] hover:text-[#1C1917]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-2">
                  Jenis Acara
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setNewEventType(type);
                        setNewThemeId(
                          type === 'wedding'
                            ? 'monograph'
                            : type === 'birthday'
                              ? 'gallery'
                              : 'botanical',
                        );
                      }}
                      className={`min-h-[40px] px-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                        newEventType === type
                          ? 'border-[#1B3B2B] bg-[#EEF2EF] text-[#1B3B2B]'
                          : 'border-[#D9D0C3] bg-white text-[#57534E]'
                      }`}
                    >
                      {EVENT_TYPE_LABELS[type]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-2">
                  Tema Awal ({THEME_CATALOG.length} Pilihan)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {THEME_CATALOG.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNewThemeId(t.id)}
                      className={`p-2 border text-left transition-colors ${
                        newThemeId === t.id
                          ? 'border-[#1B3B2B] bg-[#EEF2EF]/60'
                          : 'border-[#E3DCD2] bg-white hover:bg-[#FBF9F5]'
                      }`}
                    >
                      <img
                        src={t.previewImage}
                        alt={t.name}
                        className="w-full h-16 sm:h-20 object-cover mb-1.5"
                      />
                      <span className="text-xs font-medium text-[#1C1917] block truncate">
                        {t.name}
                      </span>
                      <span className="text-[11px] text-[#6B645C] block truncate">
                        {t.categoryLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Nama Utama / Mempelai / Acara
                </label>
                <input
                  type="text"
                  required
                  value={newPrimaryNames}
                  onChange={(e) => {
                    setNewPrimaryNames(e.target.value);
                    if (!newSlug) setNewSlug(slugify(e.target.value));
                  }}
                  placeholder={
                    newEventType === 'wedding'
                      ? 'Contoh: Nadia & Raka'
                      : newEventType === 'birthday'
                        ? 'Contoh: Alya Prameswari'
                        : 'Contoh: Pameran Ruang 2027'
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D9D0C3] bg-[#FBF9F5] focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Alamat Tautan Publik (Slug)
                </label>
                <div className="flex items-center border border-[#D9D0C3] bg-[#FBF9F5]">
                  <span className="px-3 py-2 text-xs font-mono text-[#6B645C] border-r border-[#D9D0C3]">
                    /?u=
                  </span>
                  <input
                    type="text"
                    required
                    value={newSlug}
                    onChange={(e) => setNewSlug(slugify(e.target.value))}
                    placeholder="nadia-raka"
                    className="flex-1 px-3 py-2 text-sm font-mono bg-transparent focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-xs font-medium text-[#57534E] border border-[#D9D0C3] bg-white hover:bg-[#F5F2EC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] disabled:opacity-60"
                >
                  {creating ? 'Membuat...' : 'Buat Undangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
