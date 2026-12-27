import {
  type AccentColor,
  type EventType,
  type GalleryItem,
  type Invitation,
  type InvitationDraft,
  type MusicTrackId,
  type RsvpEntry,
  type SectionConfig,
  type ThemeId,
} from '../types';

export const EDITORIAL_IMAGES = {
  heroWedding: '/src/assets/images/hero_editorial_wedding_1798390339169.jpg',
  monographCover: '/src/assets/images/theme_monograph_cover_1798390337459.jpg',
  galleryBirthday: '/src/assets/images/theme_gallery_birthday_1798390337768.jpg',
  botanicalGeneral: '/src/assets/images/theme_botanical_general_1798390338100.jpg',
  couplePortrait: '/src/assets/images/couple_editorial_portrait_1798390339615.jpg',
  atelierIvory: '/src/assets/images/wedding_atelier_ivory_1798393322705.jpg',
  nocturneVelvet: '/src/assets/images/wedding_nocturne_velvet_1798393323310.jpg',
  paviliunArchway: '/src/assets/images/wedding_paviliun_archway_1798393324746.jpg',
  suryaSenja: '/src/assets/images/wedding_surya_senja_1798393323698.jpg',
  velinMinimal: '/src/assets/images/wedding_velin_minimal_1798393325752.jpg',
} as const;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  wedding: 'Pernikahan',
  birthday: 'Ulang Tahun',
  general: 'Acara Umum',
};

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  eventFocus: EventType;
  categoryLabel: string;
  description: string;
  previewImage: string;
  defaultAccent: AccentColor;
  defaultMusicTrack: Exclude<MusicTrackId, 'custom'>;
}

export const THEME_CATALOG: ThemeMeta[] = [
  {
    id: 'monograph',
    name: 'Monograf Klasik',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Komposisi editorial berbingkai garis tipis dengan tipografi serif lapang untuk akad dan resepsi intim.',
    previewImage: EDITORIAL_IMAGES.monographCover,
    defaultAccent: 'forest',
    defaultMusicTrack: 'senandung_pagi',
  },
  {
    id: 'atelier',
    name: 'Atelier Ivory',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Tata letak majalah asimetris bernuansa sutra gading dengan monogram inisial dan ritme ruang tenang.',
    previewImage: EDITORIAL_IMAGES.atelierIvory,
    defaultAccent: 'forest',
    defaultMusicTrack: 'irama_janji',
  },
  {
    id: 'nocturne',
    name: 'Nocturne Velvet',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Tema gelap mewah bernuansa jamuan lilin malam dengan teks sampanye hangat dan kontras dramatis.',
    previewImage: EDITORIAL_IMAGES.nocturneVelvet,
    defaultAccent: 'bronze',
    defaultMusicTrack: 'senja_abadi',
  },
  {
    id: 'archway',
    name: 'Paviliun Lengkung',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Bingkai lengkung arsitektural bernuansa batu pasir dan melati putih untuk akad maupun resepsi klasik.',
    previewImage: EDITORIAL_IMAGES.paviliunArchway,
    defaultAccent: 'bronze',
    defaultMusicTrack: 'irama_janji',
  },
  {
    id: 'solstice',
    name: 'Surya Senja',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Sampul sinematik layar penuh dengan lapis kontras lembut untuk pernikahan taman atau tepi laut.',
    previewImage: EDITORIAL_IMAGES.suryaSenja,
    defaultAccent: 'bronze',
    defaultMusicTrack: 'senja_abadi',
  },
  {
    id: 'velin',
    name: 'Velin Minimal',
    eventFocus: 'wedding',
    categoryLabel: 'Pernikahan',
    description: 'Estetika monokrom galeri seni dengan angka tanggal tegas dan tabel agenda rapi nan kontemporer.',
    previewImage: EDITORIAL_IMAGES.velinMinimal,
    defaultAccent: 'lapis',
    defaultMusicTrack: 'irama_janji',
  },
  {
    id: 'gallery',
    name: 'Galeri Modern',
    eventFocus: 'birthday',
    categoryLabel: 'Ulang Tahun',
    description: 'Tata letak simetris hangat bernuansa jamuan makan malam dengan aksen perunggu dan kontras tegas.',
    previewImage: EDITORIAL_IMAGES.galleryBirthday,
    defaultAccent: 'bronze',
    defaultMusicTrack: 'malam_hangat',
  },
  {
    id: 'botanical',
    name: 'Botani Tenang',
    eventFocus: 'general',
    categoryLabel: 'Acara Umum',
    description: 'Nuansa ruang konservatori terang untuk syukuran, pameran, seminar privat, maupun gathering komunitas.',
    previewImage: EDITORIAL_IMAGES.botanicalGeneral,
    defaultAccent: 'lapis',
    defaultMusicTrack: 'ruang_teduh',
  },
];

export function defaultTrackForTheme(themeId: ThemeId): Exclude<MusicTrackId, 'custom'> {
  return THEME_CATALOG.find((t) => t.id === themeId)?.defaultMusicTrack || 'senandung_pagi';
}

export function getThemeMeta(themeId: ThemeId): ThemeMeta {
  return THEME_CATALOG.find((t) => t.id === themeId) || THEME_CATALOG[0];
}

export const ACCENT_TOKENS: Record<
  AccentColor,
  { name: string; hex: string; softBg: string; border: string; text: string; button: string }
> = {
  forest: {
    name: 'Tinta Hutan',
    hex: '#1B3B2B',
    softBg: 'bg-[#EEF2EF]',
    border: 'border-[#1B3B2B]/25',
    text: 'text-[#1B3B2B]',
    button: 'bg-[#1B3B2B] hover:bg-[#142D20] text-[#FBF9F5]',
  },
  bronze: {
    name: 'Perunggu Tua',
    hex: '#6E4B2A',
    softBg: 'bg-[#F5EFE8]',
    border: 'border-[#6E4B2A]/25',
    text: 'text-[#6E4B2A]',
    button: 'bg-[#6E4B2A] hover:bg-[#573B20] text-[#FBF9F5]',
  },
  lapis: {
    name: 'Biru Lapis',
    hex: '#1E3A5F',
    softBg: 'bg-[#EDF1F6]',
    border: 'border-[#1E3A5F]/25',
    text: 'text-[#1E3A5F]',
    button: 'bg-[#1E3A5F] hover:bg-[#162B47] text-[#FBF9F5]',
  },
};

export const DEFAULT_SECTIONS_CONFIG: SectionConfig[] = [
  { key: 'quote', enabled: true, label: 'Kutipan Pembuka' },
  { key: 'story', enabled: true, label: 'Cerita Singkat' },
  { key: 'gallery', enabled: true, label: 'Galeri Momen' },
  { key: 'sessions', enabled: true, label: 'Waktu & Lokasi' },
  { key: 'gift', enabled: true, label: 'Amplop Digital' },
  { key: 'rsvp', enabled: true, label: 'RSVP & Ucapan' },
  { key: 'guestbook', enabled: true, label: 'Buku Tamu' },
];

export function resolveSectionsConfig(saved?: SectionConfig[]): SectionConfig[] {
  if (!saved || saved.length === 0) {
    return DEFAULT_SECTIONS_CONFIG.map((s) => ({ ...s }));
  }
  const seen = new Set(saved.map((s) => s.key));
  const merged = saved
    .filter((s) => DEFAULT_SECTIONS_CONFIG.some((d) => d.key === s.key))
    .map((s) => ({
      key: s.key,
      enabled: Boolean(s.enabled),
      label:
        s.label?.trim() ||
        DEFAULT_SECTIONS_CONFIG.find((d) => d.key === s.key)?.label ||
        s.key,
    }));
  for (const def of DEFAULT_SECTIONS_CONFIG) {
    if (!seen.has(def.key)) {
      merged.push({ ...def });
    }
  }
  return merged;
}

export function defaultGalleryForTheme(themeId: ThemeId, eventType: EventType): GalleryItem[] {
  if (eventType === 'birthday') {
    return [
      { url: EDITORIAL_IMAGES.galleryBirthday, caption: 'Suasana jamuan makan malam' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Detail meja dan undangan cetak' },
      { url: EDITORIAL_IMAGES.botanicalGeneral, caption: 'Sudut ruang hangat bersama sahabat' },
      { url: EDITORIAL_IMAGES.suryaSenja, caption: 'Momen senja yang tak terlupakan' },
    ];
  }
  if (eventType === 'general') {
    return [
      { url: EDITORIAL_IMAGES.botanicalGeneral, caption: 'Ruang konservatori utama' },
      { url: EDITORIAL_IMAGES.velinMinimal, caption: 'Kurasi visual dan arsip bentuk' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Material undangan dan katalog' },
      { url: EDITORIAL_IMAGES.atelierIvory, caption: 'Atmosfer diskusi intim' },
    ];
  }
  const byTheme: Partial<Record<ThemeId, GalleryItem[]>> = {
    atelier: [
      { url: EDITORIAL_IMAGES.atelierIvory, caption: 'Potret awal perjalanan kami' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Berbagi tenang di pagi hari' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Detail kertas undangan katun' },
      { url: EDITORIAL_IMAGES.monographCover, caption: 'Menanti hari bahagia bersama' },
    ],
    nocturne: [
      { url: EDITORIAL_IMAGES.nocturneVelvet, caption: 'Nuansa hangat malam jamuan' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Momen teduh di antara cahaya lilin' },
      { url: EDITORIAL_IMAGES.suryaSenja, caption: 'Senja sebelum janji terucap' },
      { url: EDITORIAL_IMAGES.galleryBirthday, caption: 'Perjamuan intim keluarga tercinta' },
    ],
    archway: [
      { url: EDITORIAL_IMAGES.paviliunArchway, caption: 'Gerbang lengkung tempat akad' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Langkah pertama menuju pelaminan' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Rangkaian melati dan linen putih' },
      { url: EDITORIAL_IMAGES.monographCover, caption: 'Keteduhan ruang klasik' },
    ],
    solstice: [
      { url: EDITORIAL_IMAGES.suryaSenja, caption: 'Cahaya keemasan tepi tebing' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Senyum ringan menjelang sore' },
      { url: EDITORIAL_IMAGES.atelierIvory, caption: 'Busana sutra di bawah angin laut' },
      { url: EDITORIAL_IMAGES.paviliunArchway, caption: 'Pelataran terbuka menyambut tamu' },
    ],
    velin: [
      { url: EDITORIAL_IMAGES.velinMinimal, caption: 'Monokrom galeri cinta kami' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Komposisi tenang dua jiwa' },
      { url: EDITORIAL_IMAGES.atelierIvory, caption: 'Garis sederhana tanpa berlebihan' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Arsip cetak untuk hari istimewa' },
    ],
  };
  return (
    byTheme[themeId] || [
      { url: EDITORIAL_IMAGES.monographCover, caption: 'Halaman awal kisah kami' },
      { url: EDITORIAL_IMAGES.couplePortrait, caption: 'Potret sederhana penuh syukur' },
      { url: EDITORIAL_IMAGES.heroWedding, caption: 'Detail undangan edisi katun' },
      { url: EDITORIAL_IMAGES.paviliunArchway, caption: 'Ruang temu bersama keluarga' },
    ]
  );
}

export function buildDefaultDraft(eventType: EventType, themeId?: ThemeId): InvitationDraft {
  const chosenTheme =
    themeId || (eventType === 'wedding' ? 'monograph' : eventType === 'birthday' ? 'gallery' : 'botanical');
  const meta = getThemeMeta(chosenTheme);
  const defaultAccent = meta.defaultAccent;

  if (eventType === 'birthday') {
    return {
      slug: `jamuan-ulang-tahun-${Math.floor(100 + Math.random() * 900)}`,
      eventType: 'birthday',
      themeId: chosenTheme,
      accentColor: defaultAccent,
      status: 'draft',
      title: 'Jamuan Makan Malam Ulang Tahun',
      subtitle: 'Merayakan tiga puluh tahun perjalanan dan persahabatan',
      primaryNames: 'Alya Prameswari',
      secondaryNames: 'Diselenggarakan bersama keluarga & sahabat dekat',
      eventDateIso: '2027-03-14T18:30',
      city: 'Jakarta Selatan',
      quote: 'Usia bukan sekadar hitungan musim, melainkan kumpulan cerita baik yang dirayakan bersama orang tersayang.',
      quoteSource: 'Catatan Pembuka',
      story:
        'Tahun ini terasa istimewa untuk berkumpul dalam suasana tenang tanpa tergesa. Kami mengundang Anda hadir dalam jamuan makan malam hangat untuk berbagi tawa, cerita, dan doa di babak baru.',
      coverImage: meta.previewImage,
      secondaryImage: EDITORIAL_IMAGES.heroWedding,
      sessions: [
        {
          title: 'Penyambutan & Teh Sore',
          dateLabel: 'Minggu, 14 Maret 2027',
          timeLabel: '18.00 – 19.00 WIB',
          venue: 'Rumah Kemang Timur',
          address: 'Jl. Kemang Timur Raya No. 42, Jakarta Selatan',
          mapUrl: 'https://maps.google.com/?q=Kemang+Jakarta+Selatan',
        },
        {
          title: 'Jamuan Malam Utama',
          dateLabel: 'Minggu, 14 Maret 2027',
          timeLabel: '19.00 – 21.30 WIB',
          venue: 'Paviliun Kaca Utama',
          address: 'Jl. Kemang Timur Raya No. 42, Jakarta Selatan',
          mapUrl: 'https://maps.google.com/?q=Kemang+Jakarta+Selatan',
        },
      ],
      giftAccounts: [],
      whatsappTemplate:
        'Halo {nama},\n\nDengan hangat saya mengundang Anda hadir dalam acara {judul} ({acara}). Informasi lengkap jadwal dan konfirmasi kehadiran dapat dibuka melalui tautan berikut:\n{tautan}\n\nKehadiran Anda akan menjadi kebahagiaan tersendiri.',
      allowRsvp: true,
      allowGuestbook: true,
      musicEnabled: true,
      musicTrack: meta.defaultMusicTrack,
      musicUrl: '',
      galleryTitle: 'Galeri Momen',
      gallerySubtitle: 'Potret Perayaan',
      galleryLayout: 'editorial',
      galleryImages: defaultGalleryForTheme(chosenTheme, 'birthday'),
      sectionsConfig: DEFAULT_SECTIONS_CONFIG.map((s) => ({ ...s })),
    };
  }

  if (eventType === 'general') {
    return {
      slug: `pertemuan-editorial-${Math.floor(100 + Math.random() * 900)}`,
      eventType: 'general',
      themeId: chosenTheme,
      accentColor: defaultAccent,
      status: 'draft',
      title: 'Undangan Resmi Acara',
      subtitle: 'Pameran kecil dan diskusi publik musim semi',
      primaryNames: 'Arsip Ruang & Bentuk',
      secondaryNames: 'Diselenggarakan oleh Kolektif Taman Menteng',
      eventDateIso: '2027-04-22T15:00',
      city: 'Bandung',
      quote: 'Setiap ruang menyimpan percakapan; kami membuka pintu agar gagasan dapat saling bertemu dan bertumbuh.',
      quoteSource: 'Kuratorial Acara',
      story:
        'Melalui pertemuan intim ini, kami mengajak rekan, mitra, dan tamu undangan meninjau karya terbaru serta berdiskusi langsung mengenai proses di balik perancangan ruang yang berpihak pada keseharian.',
      coverImage: meta.previewImage,
      secondaryImage: EDITORIAL_IMAGES.heroWedding,
      sessions: [
        {
          title: 'Registrasi & Pembukaan',
          dateLabel: 'Kamis, 22 April 2027',
          timeLabel: '15.00 – 16.00 WIB',
          venue: 'Galeri Timur Dago',
          address: 'Jl. Ir. H. Juanda No. 118, Bandung',
          mapUrl: 'https://maps.google.com/?q=Dago+Bandung',
        },
        {
          title: 'Sesi Diskusi & Ramah Tamah',
          dateLabel: 'Kamis, 22 April 2027',
          timeLabel: '16.00 – 18.00 WIB',
          venue: 'Ruang Konservatori',
          address: 'Jl. Ir. H. Juanda No. 118, Bandung',
          mapUrl: 'https://maps.google.com/?q=Dago+Bandung',
        },
      ],
      giftAccounts: [],
      whatsappTemplate:
        'Yth. {nama},\n\nKami mengundang Anda untuk menghadiri {judul}: {acara}. Detail agenda dan konfirmasi kehadiran tersedia pada tautan berikut:\n{tautan}\n\nTerima kasih atas perhatian dan kehadirannya.',
      allowRsvp: true,
      allowGuestbook: true,
      musicEnabled: true,
      musicTrack: meta.defaultMusicTrack,
      musicUrl: '',
      galleryTitle: 'Dokumentasi & Ruang',
      gallerySubtitle: 'Galeri Acara',
      galleryLayout: 'grid',
      galleryImages: defaultGalleryForTheme(chosenTheme, 'general'),
      sectionsConfig: DEFAULT_SECTIONS_CONFIG.map((s) => ({ ...s })),
    };
  }

  return {
    slug: `undangan-pernikahan-${Math.floor(100 + Math.random() * 900)}`,
    eventType: 'wedding',
    themeId: chosenTheme,
    accentColor: defaultAccent,
    status: 'draft',
    title: 'Undangan Pernikahan',
    subtitle: 'Dengan penuh rasa syukur kami bermaksud menyelenggarakan pernikahan',
    primaryNames: 'Nadia & Raka',
    secondaryNames: 'Putri dari Bpk. Hendra Wijaya & Ibu Ratna Sari · Putra dari Bpk. Surya Darma & Ibu Maya Kusuma',
    eventDateIso: '2027-06-19T09:00',
    city: 'Yogyakarta',
    quote: 'Di antara ketenangan dan kesederhanaan, kami memilih berjalan beriringan membangun rumah yang hangat dan penuh syukur.',
    quoteSource: 'Nadia & Raka',
    story:
      'Pertemuan pertama di sudut perpustakaan kota lima tahun lalu membawa kami pada percakapan panjang yang tak pernah usai. Kini dengan restu keluarga, kami mengundang Anda menjadi bagian dari awal perjalanan baru kami.',
    coverImage: meta.previewImage,
    secondaryImage: EDITORIAL_IMAGES.couplePortrait,
    sessions: [
      {
        title: 'Akad Nikah',
        dateLabel: 'Sabtu, 19 Juni 2027',
        timeLabel: '09.00 – 10.30 WIB',
        venue: 'Pendopo Rumah Sawah',
        address: 'Jl. Palagan Tentara Pelajar Km. 9, Sleman, Yogyakarta',
        mapUrl: 'https://maps.google.com/?q=Sleman+Yogyakarta',
      },
      {
        title: 'Resepsi Intim',
        dateLabel: 'Sabtu, 19 Juni 2027',
        timeLabel: '11.30 – 14.30 WIB',
        venue: 'Pelataran Batu Utara',
        address: 'Jl. Palagan Tentara Pelajar Km. 9, Sleman, Yogyakarta',
        mapUrl: 'https://maps.google.com/?q=Sleman+Yogyakarta',
      },
    ],
    giftAccounts: [
      {
        bankName: 'BCA',
        accountNumber: '7420 9183 44',
        accountHolder: 'Nadia Wijaya',
      },
      {
        bankName: 'Mandiri',
        accountNumber: '1370 0192 8834',
        accountHolder: 'Raka Darma',
      },
    ],
    whatsappTemplate:
      'Kepada Yth. {nama},\n\nTanpa mengurangi rasa hormat, kami mengundang Anda untuk hadir dalam acara {judul} {acara}. Silakan buka tautan undangan berikut untuk melihat detail waktu, lokasi, dan konfirmasi kehadiran:\n{tautan}\n\nMerupakan suatu kehormatan apabila Anda berkenan hadir dan memberikan doa restu.',
    allowRsvp: true,
    allowGuestbook: true,
    musicEnabled: true,
    musicTrack: meta.defaultMusicTrack,
    musicUrl: '',
    galleryTitle: 'Galeri Momen',
    gallerySubtitle: 'Potret Perjalanan Kami',
    galleryLayout:
      chosenTheme === 'solstice'
        ? 'carousel'
        : chosenTheme === 'velin'
          ? 'grid'
          : 'editorial',
    galleryImages: defaultGalleryForTheme(chosenTheme, 'wedding'),
    sectionsConfig: DEFAULT_SECTIONS_CONFIG.map((s) => ({ ...s })),
  };
}

export const DEMO_BY_THEME: Record<ThemeId, Invitation> = {
  monograph: {
    id: 'demo-monograph',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'monograph'),
    slug: 'nadia-raka',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  atelier: {
    id: 'demo-atelier',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'atelier'),
    primaryNames: 'Kirana & Damar',
    quoteSource: 'Kirana & Damar',
    city: 'Jakarta Pusat',
    slug: 'kirana-damar',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  nocturne: {
    id: 'demo-nocturne',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'nocturne'),
    primaryNames: 'Serena & Aditya',
    quoteSource: 'Serena & Aditya',
    subtitle: 'Mengundang Anda dalam upacara senja dan jamuan malam intim',
    city: 'Ubud, Bali',
    slug: 'serena-aditya',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  archway: {
    id: 'demo-archway',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'archway'),
    primaryNames: 'Laras & Bagas',
    quoteSource: 'Laras & Bagas',
    city: 'Solo',
    slug: 'laras-bagas',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  solstice: {
    id: 'demo-solstice',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'solstice'),
    primaryNames: 'Tari & Reza',
    quoteSource: 'Tari & Reza',
    subtitle: 'Di bawah cahaya senja kami mengikat janji suci',
    city: 'Uluwatu, Bali',
    slug: 'tari-reza',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  velin: {
    id: 'demo-velin',
    ownerId: 'demo',
    ...buildDefaultDraft('wedding', 'velin'),
    primaryNames: 'Hana & Kevin',
    quoteSource: 'Hana & Kevin',
    city: 'Bandung',
    slug: 'hana-kevin',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  gallery: {
    id: 'demo-birthday',
    ownerId: 'demo',
    ...buildDefaultDraft('birthday', 'gallery'),
    slug: 'alya-30',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
  botanical: {
    id: 'demo-general',
    ownerId: 'demo',
    ...buildDefaultDraft('general', 'botanical'),
    slug: 'arsip-ruang-bentuk',
    status: 'published',
    createdAt: null,
    updatedAt: null,
  },
};

export const DEMO_INVITATIONS: Record<EventType, Invitation> = {
  wedding: DEMO_BY_THEME.monograph,
  birthday: DEMO_BY_THEME.gallery,
  general: DEMO_BY_THEME.botanical,
};

export const DEMO_RSVPS: RsvpEntry[] = [
  {
    id: 'demo-r1',
    guestName: 'Budi Santoso',
    attendance: 'hadir',
    guestCount: 2,
    message: 'Selamat berbahagia. Semoga selalu diberi ketenangan, kehangatan, dan keberkahan dalam setiap langkah.',
    approved: true,
    createdAt: null,
  },
  {
    id: 'demo-r2',
    guestName: 'Clara Lestari',
    attendance: 'hadir',
    guestCount: 1,
    message: 'Tampilannya sangat tenang dan berkelas. InsyaAllah hadir tepat waktu di sesi akad.',
    approved: true,
    createdAt: null,
  },
  {
    id: 'demo-r3',
    guestName: 'Dimas Pratama',
    attendance: 'tidak_hadir',
    guestCount: 1,
    message: 'Mohon maaf belum bisa hadir langsung karena tugas luar kota. Doa terbaik menyertai kalian berdua.',
    approved: true,
    createdAt: null,
  },
];

export const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Fondasi Akun & Slug Unik',
    desc: 'Setiap pemilik bisnis atau tuan rumah memiliki ruang kerja terisolasi dengan reservasi tautan publik yang tidak saling bertabrakan.',
  },
  {
    num: '02',
    title: 'Pemisahan Konten & Tema',
    desc: 'Satu struktur data acara dapat berganti antara 8 tema editorial pernikahan, ulang tahun, maupun acara umum tanpa mengisi ulang teks.',
  },
  {
    num: '03',
    title: 'Editor & Pratinjau Langsung',
    desc: 'Pengisian identitas, jadwal, lokasi, cerita, musik latar, hingga amplop digital tampil berdampingan dengan simulasi ponsel dan desktop.',
  },
  {
    num: '04',
    title: 'Daftar Tamu & Tautan Personal',
    desc: 'Tambahkan daftar tamu privat dan salin tautan unik lengkap dengan sapaan nama serta draf pesan WhatsApp siap kirim.',
  },
  {
    num: '05',
    title: 'RSVP & Buku Tamu Cloud',
    desc: 'Tamu membuka undangan tanpa login untuk mengonfirmasi kehadiran dan mengirim ucapan yang langsung tersinkronisasi ke database.',
  },
  {
    num: '06',
    title: 'Moderasi & Rekap Ekspor CSV',
    desc: 'Kelola visibilitas ucapan buku tamu, pantau total tamu hadir secara real-time, lalu unduh daftar tamu ke CSV untuk meja registrasi.',
  },
];
