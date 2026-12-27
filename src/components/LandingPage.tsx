import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Menu, X } from 'lucide-react';
import {
  DEMO_BY_THEME,
  DEMO_INVITATIONS,
  DEMO_RSVPS,
  EDITORIAL_IMAGES,
  EVENT_TYPE_LABELS,
  THEME_CATALOG,
  WORKFLOW_STEPS,
} from '../data/presets';
import { type EventType, type Invitation, type ThemeId } from '../types';
import { InvitationPreview } from './InvitationPreview';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  isAuthenticated: boolean;
  onGetStarted: (preferredEvent?: EventType, preferredTheme?: ThemeId) => void;
  onOpenDashboard: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

export function LandingPage({
  isAuthenticated,
  onGetStarted,
  onOpenDashboard,
  onNotify,
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | EventType>('all');
  const [demoInvitation, setDemoInvitation] = useState<Invitation | null>(null);
  const [demoRsvps, setDemoRsvps] = useState(DEMO_RSVPS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredThemes =
    selectedCategory === 'all'
      ? THEME_CATALOG
      : THEME_CATALOG.filter((t) => t.eventFocus === selectedCategory);

  if (demoInvitation) {
    return (
      <InvitationPreview
        invitation={demoInvitation}
        guestName="Bapak & Ibu Tamu Kehormatan"
        rsvps={demoRsvps}
        mode="demo"
        onNotify={onNotify}
        onCloseDemo={() => setDemoInvitation(null)}
        onSubmitRsvp={(entry) => {
          setDemoRsvps((prev) => [
            {
              ...entry,
              id: `demo-${Date.now()}`,
              approved: true,
              createdAt: new Date(),
            },
            ...prev,
          ]);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[#FBF9F5] text-[#1C1917] overflow-x-hidden">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E3DCD2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#beranda"
            className="inline-flex items-center gap-2 font-serif text-lg sm:text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap min-w-0"
          >
            <img
              src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
              alt="Logo Lim Lumina Studio"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain mix-blend-multiply shrink-0"
            />
            <span className="truncate">Lim Lumina Studio</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#57534E]">
            <a href="#tema" className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0">
              Tema
            </a>
            <a href="#alur-kerja" className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0">
              Alur Kerja
            </a>
            <a href="#fitur" className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0">
              Fitur
            </a>
            <a href="#contoh" className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0">
              Contoh
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={isAuthenticated ? onOpenDashboard : () => onGetStarted('wedding')}
              className="hidden sm:inline-flex items-center justify-center px-4 min-h-[40px] text-xs font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Buka Dasbor' : 'Mulai Buat'}
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 border border-[#D9D0C3] bg-white text-[#1C1917] hover:bg-[#F2EDE5] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Collapsible mobile navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3DCD2] bg-[#FBF9F5] px-4 py-3 space-y-1">
            {[
              { href: '#tema', label: 'Tema (8 Pilihan)' },
              { href: '#alur-kerja', label: 'Alur Kerja' },
              { href: '#fitur', label: 'Fitur' },
              { href: '#contoh', label: 'Contoh Interaktif' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 text-sm text-[#44403C] hover:bg-[#F2EDE5] transition-colors"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (isAuthenticated) {
                  onOpenDashboard();
                } else {
                  onGetStarted('wedding');
                }
              }}
              className="w-full mt-2 min-h-[44px] px-4 py-2.5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors"
            >
              {isAuthenticated ? 'Buka Dasbor' : 'Mulai Buat Undangan'}
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="beranda" className="border-b border-[#E3DCD2]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between py-1 sm:py-2">
            <div>
              <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#6B645C] mb-4 sm:mb-5">
                Platform SaaS Undangan Digital
              </p>
              <h1 className="font-serif text-[clamp(2.25rem,8vw,4rem)] leading-[1.06] tracking-tight text-[#1C1917] max-w-xl">
                Alur rapi untuk bisnis undangan editorial.
              </h1>
              <p className="mt-5 sm:mt-6 text-sm sm:text-base text-[#57534E] leading-relaxed max-w-lg">
                Rancang undangan pernikahan, ulang tahun, hingga acara umum dalam satu ruang kerja multi-pengguna. Kelola tema modular, musik latar otomatis, tautan personal WhatsApp, serta sinkronisasi RSVP cloud secara langsung.
              </p>
            </div>

            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={isAuthenticated ? onOpenDashboard : () => onGetStarted('wedding')}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] py-3 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors whitespace-nowrap"
              >
                {isAuthenticated ? 'Masuk ke Studio' : 'Buat Undangan Pertama'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDemoInvitation(DEMO_INVITATIONS.wedding)}
                className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] py-3 text-sm font-medium text-[#1C1917] border border-[#D9D0C3] bg-white hover:bg-[#F2EDE5] transition-colors whitespace-nowrap"
              >
                Lihat Contoh Langsung
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <PWAInstallButton />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] sm:min-h-[380px] aspect-[4/5] sm:aspect-[3/4] lg:aspect-auto overflow-hidden border border-[#E3DCD2] bg-[#EAE3D8]">
              <img
                src={EDITORIAL_IMAGES.heroWedding}
                alt="Undangan kertas katun editorial Lim Lumina Studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width Operational Strip */}
        <div className="border-t border-[#E3DCD2] bg-[#F4F0E8]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 text-left">
            <div>
              <p className="font-mono text-base sm:text-lg tabular-nums text-[#1C1917]">8 Tema</p>
              <p className="text-xs text-[#6B645C]">6 pernikahan editorial siap pakai</p>
            </div>
            <div>
              <p className="font-mono text-base sm:text-lg tabular-nums text-[#1C1917]">Multi-Acara</p>
              <p className="text-xs text-[#6B645C]">Pernikahan, ultah, & umum</p>
            </div>
            <div>
              <p className="font-mono text-base sm:text-lg tabular-nums text-[#1C1917]">Cloud RSVP</p>
              <p className="text-xs text-[#6B645C]">Sinkronisasi tamu real-time</p>
            </div>
            <div>
              <p className="font-mono text-base sm:text-lg tabular-nums text-[#1C1917]">Ekspor CSV</p>
              <p className="text-xs text-[#6B645C]">Rekap siap untuk registrasi</p>
            </div>
          </div>
        </div>
      </section>

      {/* Theme Catalog */}
      <section id="tema" className="border-b border-[#E3DCD2] py-14 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-10 sm:mb-12">
            <div>
              <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#6B645C] mb-3">
                Katalog Tema Modular
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#1C1917]">
                Satu data, beragam karakter.
              </h2>
            </div>

            <div className="max-w-full overflow-x-auto self-start">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F1EDE6] border border-[#E3DCD2]">
                {(
                  [
                    { id: 'all', label: `Semua (${THEME_CATALOG.length})` },
                    {
                      id: 'wedding',
                      label: `Pernikahan (${THEME_CATALOG.filter((t) => t.eventFocus === 'wedding').length})`,
                    },
                    { id: 'birthday', label: 'Ulang Tahun' },
                    { id: 'general', label: 'Acara Umum' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedCategory(item.id)}
                    className={`px-3 sm:px-3.5 min-h-[36px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedCategory === item.id
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#6B645C] hover:text-[#1C1917]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {filteredThemes.map((theme) => (
              <article key={theme.id} className="group flex flex-col">
                <div className="aspect-[3/4] sm:aspect-[4/5] overflow-hidden border border-[#E3DCD2] bg-[#EAE3D8] mb-4">
                  <img
                    src={theme.previewImage}
                    alt={theme.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="text-xs text-[#6B645C] mb-1">
                  {theme.categoryLabel} · Editorial
                </p>
                <h3 className="font-serif text-2xl text-[#1C1917] mb-1.5">{theme.name}</h3>
                <p className="text-sm text-[#57534E] leading-relaxed flex-1">
                  {theme.description}
                </p>
                <div className="mt-4 pt-3.5 border-t border-[#E3DCD2] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDemoInvitation(DEMO_BY_THEME[theme.id])}
                    className="min-h-[36px] text-xs font-medium text-[#1C1917] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    Pratinjau Tema
                  </button>
                  <button
                    type="button"
                    onClick={() => onGetStarted(theme.eventFocus, theme.id)}
                    className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-[#1B3B2B] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    Gunakan
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6-Step Workflow Blueprint */}
      <section id="alur-kerja" className="border-b border-[#E3DCD2] bg-white py-14 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10 sm:mb-14">
            <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#6B645C] mb-3">
              Alur Kerja End-to-End
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#1C1917] mb-4">
              Enam tahap membangun aplikasi undangan online yang tepat.
            </h2>
            <p className="text-sm md:text-base text-[#57534E] leading-relaxed">
              Setiap tahap dirancang agar operasional bisnis undangan berjalan efisien: mulai dari keamanan data per klien, fleksibilitas tema, hingga distribusi WhatsApp dan rekap kehadiran.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E3DCD2]">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="p-6 sm:p-8 border-r border-b border-[#E3DCD2] bg-[#FBF9F5]/60"
              >
                <p className="font-mono text-xs tabular-nums text-[#1B3B2B] mb-3 sm:mb-4">
                  Tahap {step.num}
                </p>
                <h3 className="font-serif text-2xl text-[#1C1917] mb-2.5 sm:mb-3">{step.title}</h3>
                <p className="text-sm text-[#57534E] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mechanism to Outcome Feature Section */}
      <section id="fitur" className="border-b border-[#E3DCD2] py-14 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#6B645C] mb-3">
              Dirancang Untuk Operasional Nyata
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1917] mb-4">
              Fokus pada kualitas acara, bukan kerumitan teknis.
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Seluruh fungsi inti yang dibutuhkan vendor maupun tuan rumah langsung tersedia tanpa perlu menggabungkan spreadsheet terpisah.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#E3DCD2] border-t border-b border-[#E3DCD2]">
            {[
              {
                title: 'Isolasi ruang kerja per akun',
                detail:
                  'Setiap pemilik akun mengelola banyak undangan dan daftar tamu privat melalui autentikasi Google dengan aturan akses database ketat.',
              },
              {
                title: 'Tautan personal & draf WhatsApp otomatis',
                detail:
                  'Setiap nama tamu menghasilkan tautan unik dengan sapaan otomatis di sampul undangan serta tombol salin pesan WhatsApp siap kirim.',
              },
              {
                title: 'Buku tamu hidup dengan moderasi penuh',
                detail:
                  'Ucapan tamu tersinkronisasi instan ke dasbor pemilik acara sehingga dapat disembunyikan atau dihapus sebelum tampil di publik.',
              },
              {
                title: 'Rekap kehadiran & ekspor CSV',
                detail:
                  'Bandingkan tamu yang sudah diundang, telah dikonfirmasi hadir, atau berhalangan dalam satu tabel terurut yang siap diunduh ke Excel.',
              },
            ].map((item) => (
              <div key={item.title} className="py-6 flex gap-4">
                <Check className="w-4 h-4 text-[#1B3B2B] mt-1 shrink-0" />
                <div>
                  <h3 className="text-base font-semibold text-[#1C1917] mb-1">{item.title}</h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Showcase Callout */}
      <section id="contoh" className="bg-[#1B3B2B] text-[#FBF9F5] py-14 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-8 sm:gap-10">
          <div className="max-w-xl">
            <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#C9D5CE] mb-3">
              Coba Tanpa Login
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl leading-[1.08] mb-4">
              Rasakan pengalaman tamu membuka undangan langsung.
            </h2>
            <p className="text-sm text-[#DCE3DF] leading-relaxed">
              Buka salah satu contoh interaktif di samping untuk mencoba sampul, musik latar, hitung mundur, jadwal acara, salin rekening, dan formulir RSVP.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
            {(Object.keys(DEMO_INVITATIONS) as EventType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setDemoInvitation(DEMO_INVITATIONS[type])}
                className="min-h-[44px] px-5 py-3 text-sm font-medium bg-[#FBF9F5] text-[#1C1917] hover:bg-[#EAE3D8] transition-colors inline-flex items-center justify-between gap-6 whitespace-nowrap"
              >
                <span>Contoh {EVENT_TYPE_LABELS[type]}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="bg-[#FBF9F5] border-t border-[#E3DCD2] py-8 sm:py-10 pb-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B645C]">
          <div className="inline-flex items-center gap-2.5">
            <img
              src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
              alt="Logo Lim Lumina Studio"
              className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
            />
            <span className="font-serif text-lg font-semibold text-[#1C1917]">Lim Lumina Studio</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
            <span>Made By Lim Cineline</span>
            <PWAInstallButton compact alwaysShow />
          </div>
        </div>
      </footer>
    </div>
  );
}
